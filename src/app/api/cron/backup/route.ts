import { NextResponse } from "next/server";
import { createFullBackup } from "@/lib/backup";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (!secret || authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const log = await createFullBackup("mingguan", null);
    return NextResponse.json({ ok: true, backup: log.nama });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal backup otomatis." },
      { status: 500 }
    );
  }
}
