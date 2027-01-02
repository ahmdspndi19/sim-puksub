import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createFullBackup } from "@/lib/backup";
import { resetSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const current = await getCurrentUser();
  if (!current || current.profile.peran !== "admin") {
    return NextResponse.json({ error: "Hanya admin yang dapat mereset data." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = resetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Input reset tidak valid." },
        { status: 400 }
      );
    }

    // WAJIB: Backup dibuat dulu; jika gagal, reset dibatalkan!
    const backup = await createFullBackup(
      current.profile.kelompok_id,
      "sebelum_reset",
      current.userId
    );

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("rpc_reset_tahun", {
      p_tahun: parsed.data.tahun,
      p_mode: parsed.data.mode,
      p_konfirmasi: parsed.data.konfirmasi,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      backup: backup.nama,
      result: data,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Backup gagal, reset dibatalkan: ${err.message}`
            : "Backup gagal, reset dibatalkan.",
      },
      { status: 500 }
    );
  }
}
