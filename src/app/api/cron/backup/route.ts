import { NextResponse } from "next/server";
import { createFullBackup } from "@/lib/backup";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (!secret || authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: daftar, error } = await createAdminClient().from("kelompok").select("id, nama");
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Satu backup per kelompok; kegagalan satu kelompok tidak menghentikan yang lain
  const backups: string[] = [];
  const gagal: string[] = [];
  for (const k of daftar) {
    try {
      const log = await createFullBackup(k.id, "mingguan", null);
      backups.push(log.nama);
    } catch (err) {
      gagal.push(`${k.nama}: ${err instanceof Error ? err.message : "Gagal backup."}`);
    }
  }

  return NextResponse.json(
    { ok: gagal.length === 0, backups, gagal },
    { status: gagal.length ? 500 : 200 }
  );
}
