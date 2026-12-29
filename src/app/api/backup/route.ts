import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createFullBackup } from "@/lib/backup";

export async function GET(request: Request) {
  const current = await getCurrentUser();
  if (!current || current.profile.peran !== "admin") {
    return NextResponse.json({ error: "Hanya admin." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const downloadPath = searchParams.get("download");
  const admin = createAdminClient();

  if (downloadPath) {
    if (downloadPath.includes("..")) {
      return NextResponse.json({ error: "Path tidak valid." }, { status: 400 });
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
        const order = [
          "musim",
          "pengaturan",
          "anggota",
          "rdkk",
          "jatah_anggota",
          "jatah_kelompok",
          "kuitansi_counter",
          "transaksi",
          "kas",
          "stok_masuk",
        ] as const;

        const restored: Record<string, number> = {};
        for (const table of order) {
          const rows = body.tables[table];
          if (!Array.isArray(rows) || rows.length === 0) {
            restored[table] = 0;
            continue;
          }
          const conflictKey =
            table === "musim" || table === "pengaturan" || table === "jatah_kelompok" || table === "kuitansi_counter"
              ? "tahun"
              : table === "jatah_anggota"
              ? "tahun,anggota_id"
              : "id";

          const { error } = await admin
            .from(table)
            .upsert(rows, { onConflict: conflictKey });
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

    const log = await createFullBackup("manual", current.userId);
    return NextResponse.json({ ok: true, backup: log });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal membuat backup." },
      { status: 500 }
    );
  }
}
