import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { gantiPasswordSchema } from "@/lib/validation";
import { usernameToEmail } from "@/lib/utils";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Sesi berakhir. Silakan masuk lagi." }, { status: 401 });
    }

    const body = await request.json();
    const parsed = gantiPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Input tidak valid." },
        { status: 400 }
      );
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", user.id)
      .single();

    if (!profile) {
      return NextResponse.json({ error: "Profil tidak ditemukan." }, { status: 404 });
    }

    // Verifikasi password lama
    const { error: verifyErr } = await supabase.auth.signInWithPassword({
      email: usernameToEmail(profile.username),
      password: parsed.data.passwordLama,
    });
    if (verifyErr) {
      return NextResponse.json({ error: "Password lama salah." }, { status: 400 });
    }

    const { error: updateErr } = await supabase.auth.updateUser({
      password: parsed.data.passwordBaru,
    });
    if (updateErr) {
      return NextResponse.json({ error: "Gagal memperbarui password." }, { status: 500 });
    }

    const admin = createAdminClient();
    await admin
      .from("profiles")
      .update({ wajib_ganti_password: false })
      .eq("id", user.id);

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Terjadi kesalahan server." }, { status: 500 });
  }
}
