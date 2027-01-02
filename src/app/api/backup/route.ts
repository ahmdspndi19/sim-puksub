import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { conflictKey, createFullBackup, RESTORE_ORDER } from "@/lib/backup";

export async function GET(request: Request) {
  const current = await getCurrentUser();
  if (!current || current.profile.peran !== "admin") {
    return NextResponse.json({ error: "Hanya admin." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const downloadPath = searchParams.get("download");
  const admin = createAdminClient();
  const kelompokId = current.profile.kelompok_id;

  if (downloadPath) {
    // Hanya file yang tercatat di riwayat backup kelompok ini
    const milik = (column: "path_json" | "path_xlsx") =>
      admin.from("backup_log").select("id").eq("kelompok_id", kelompokId).eq(column, downloadPath).limit(1);
    const [json, xlsx] = await Promise.all([milik("path_json"), milik("path_xlsx")]);
    if (!json.data?.length && !xlsx.data?.length) {
      return NextResponse.json({ error: "File backup tidak ditemukan." }, { status: 404 });
    }
    const { data, error } = await admin.storage
      .from("backups")
      .createSignedUrl(downloadPath, 300, { download: true });
    if (error || !data?.signedUrl) {
      return NextResponse.json({ error: "File backup tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json({ url: data.signedUrl });
  }

  const { data, error } = await admin
    .from("backup_log")
    .select("*")
    .eq("kelompok_id", kelompokId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ data });
}

export async function POST(request: Request) {
  const current = await getCurrentUser();
  if (!current || current.profile.peran !== "admin") {
    return NextResponse.json({ error: "Hanya admin." }, { status: 403 });
  }

  try {
    const contentType = request.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      const body = await request.json().catch(() => ({}));

      // Mode restore dari file backup JSON
      if (body.action === "restore" && body.tables) {
        const admin = createAdminClient();
        const kelompokId = current.profile.kelompok_id;
        // Semua baris dipaksa masuk ke kelompok yang sedang dibuka
        const rowsByTable = new Map(
          RESTORE_ORDER.map((table) => {
            const rows: unknown = body.tables[table];
            return [
              table,
              Array.isArray(rows)
                ? rows.map((r: Record<string, unknown>) => ({ ...r, kelompok_id: kelompokId }))
                : [],
            ] as const;
          })
        );

        // Tolak sebelum menulis apa pun bila ID sudah dipakai kelompok lain,
        // karena upsert berdasarkan ID akan mengambil alih data tersebut.
        for (const [table, rows] of rowsByTable) {
          if (conflictKey(table) !== "id") continue;
          const ids = rows.map((r) => (r as Record<string, unknown>).id).filter(Boolean) as string[];
          for (let i = 0; i < ids.length; i += 100) {
            const { data, error } = await admin
              .from(table)
              .select("id")
              .in("id", ids.slice(i, i + 100))
              .neq("kelompok_id", kelompokId)
              .limit(1);
            if (error) {
              return NextResponse.json({ error: `Gagal memeriksa tabel ${table}.` }, { status: 500 });
            }
            if (data.length > 0) {
              return NextResponse.json(
                { error: "File backup ini milik kelompok lain. Pemulihan dibatalkan." },
                { status: 400 }
              );
            }
          }
        }

        const restored: Record<string, number> = {};
        for (const [table, rows] of rowsByTable) {
          if (rows.length === 0) {
            restored[table] = 0;
            continue;
          }
          const { error } = await admin.from(table).upsert(rows, { onConflict: conflictKey(table) });
          if (error) {
            return NextResponse.json(
              { error: `Gagal memulihkan tabel ${table}: ${error.message}` },
              { status: 500 }
            );
          }
          restored[table] = rows.length;
        }
        return NextResponse.json({ ok: true, restored });
      }
    }

    const log = await createFullBackup(current.profile.kelompok_id, "manual", current.userId);
    return NextResponse.json({ ok: true, backup: log });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal membuat backup." },
      { status: 500 }
    );
  }
}
