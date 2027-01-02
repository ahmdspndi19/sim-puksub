import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { loginSchema } from "@/lib/validation";
import { usernameToEmail } from "@/lib/utils";

const MAX_FAILED = 5;
const LOCK_MINUTES = 15;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Username atau password tidak valid." },
        { status: 400 }
      );
    }

    const { username, password } = parsed.data;
    const admin = createAdminClient();

    // Cek rate limit login (5x gagal = kunci 15 menit)
    const { data: attempt } = await admin
      .from("login_attempts")
      .select("failed_count, locked_until")
      .eq("username", username)
      .maybeSingle();

    if (attempt?.locked_until && new Date(attempt.locked_until) > new Date()) {
      const sisaMenit = Math.ceil(
        (new Date(attempt.locked_until).getTime() - Date.now()) / 60000
      );
      return NextResponse.json(
        { error: `Terlalu banyak percobaan gagal. Coba lagi dalam ${sisaMenit} menit.` },
        { status: 429 }
      );
    }

    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: usernameToEmail(username),
      password,
    });

    if (error || !data.user) {
      const nextCount = (attempt?.failed_count ?? 0) + 1;
      const lockedUntil =
        nextCount >= MAX_FAILED
          ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000).toISOString()
          : null;

      await admin.from("login_attempts").upsert({
        username,
        failed_count: nextCount >= MAX_FAILED ? 0 : nextCount,
        locked_until: lockedUntil,
        updated_at: new Date().toISOString(),
      });

      return NextResponse.json(
        {
          error:
            nextCount >= MAX_FAILED
              ? "Terlalu banyak percobaan gagal. Akun dikunci sementara selama 15 menit."
              : "Username atau password salah.",
        },
        { status: 401 }
      );
    }

    // Pastikan profil aktif
    const { data: profile } = await admin
      .from("profiles")
      .select("id, aktif, wajib_ganti_password, super_admin, kelompok:kelompok(aktif)")
      .eq("id", data.user.id)
      .single();

    if (!profile || !profile.aktif) {
      await supabase.auth.signOut();
      return NextResponse.json(
        { error: "Akun Anda sudah dinonaktifkan. Hubungi admin." },
        { status: 403 }
      );
    }

    const kelompok = profile.kelompok as unknown as { aktif: boolean } | null;
    if (!profile.super_admin && !kelompok?.aktif) {
      await supabase.auth.signOut();
      return NextResponse.json(
        { error: "Kelompok tani Anda belum aktif. Hubungi admin." },
        { status: 403 }
      );
    }

    // Reset counter gagal login
    await admin.from("login_attempts").delete().eq("username", username);

    return NextResponse.json({
      ok: true,
      wajib_ganti_password: profile.wajib_ganti_password,
    });
  } catch {
    return NextResponse.json({ error: "Terjadi kesalahan saat masuk." }, { status: 500 });
  }
}
