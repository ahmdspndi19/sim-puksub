import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { penggunaSchema, passwordSchema } from "@/lib/validation";
import { usernameToEmail } from "@/lib/utils";

export async function GET() {
  const current = await getCurrentUser();
  if (!current || current.profile.peran !== "admin") {
    return NextResponse.json({ error: "Hanya admin." }, { status: 403 });
  }
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("profiles")
    .select("id, username, nama, peran, aktif, wajib_ganti_password, created_at")
    .order("username", { ascending: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ data });
}

export async function POST(request: Request) {
  try {
    const current = await getCurrentUser();
    if (!current || current.profile.peran !== "admin") {
      return NextResponse.json({ error: "Hanya admin yang dapat mengelola pengguna." }, { status: 403 });
    }

    const body = await request.json();
    const parsed = penggunaSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data pengguna tidak valid." },
        { status: 400 }
      );
    }

    const { id, username, nama, peran, aktif, password } = parsed.data;
    const admin = createAdminClient();

    if (id) {
      // Cegah admin menonaktifkan atau menurunkan peran diri sendiri
      if (id === current.userId) {
        if (!aktif) {
          return NextResponse.json(
            { error: "Admin tidak dapat menonaktifkan akunnya sendiri." },
            { status: 400 }
          );
        }
        if (peran !== "admin") {
          return NextResponse.json(
            { error: "Admin tidak dapat menurunkan perannya sendiri." },
            { status: 400 }
          );
        }
      }

      const { error: profErr } = await admin
        .from("profiles")
        .update({ nama, peran, aktif })
        .eq("id", id);
      if (profErr) {
        return NextResponse.json({ error: "Gagal memperbarui profil pengguna." }, { status: 500 });
      }

      if (password && password.length > 0) {
        const pwdCheck = passwordSchema.safeParse(password);
        if (!pwdCheck.success) {
          return NextResponse.json({ error: pwdCheck.error.issues[0]?.message }, { status: 400 });
        }
        const { error: pwdErr } = await admin.auth.admin.updateUserById(id, { password });
        if (pwdErr) {
          return NextResponse.json({ error: "Gagal mereset password." }, { status: 500 });
        }
        await admin.from("profiles").update({ wajib_ganti_password: true }).eq("id", id);
        await admin.from("login_attempts").delete().eq("username", username);
      }

      return NextResponse.json({ ok: true });
    }

    // Pengguna baru
    if (!password) {
      return NextResponse.json(
        { error: "Password wajib diisi untuk pengguna baru." },
        { status: 400 }
      );
    }
    const pwdCheck = passwordSchema.safeParse(password);
    if (!pwdCheck.success) {
      return NextResponse.json({ error: pwdCheck.error.issues[0]?.message }, { status: 400 });
    }

    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email: usernameToEmail(username),
      password,
      email_confirm: true,
    });
    if (createErr || !created.user) {
      return NextResponse.json(
        { error: createErr?.message || "Username sudah digunakan atau gagal dibuat." },
        { status: 400 }
      );
    }

    const { error: insertErr } = await admin.from("profiles").insert({
      id: created.user.id,
      username,
      nama,
      peran,
      aktif,
      wajib_ganti_password: true,
    });
    if (insertErr) {
      await admin.auth.admin.deleteUser(created.user.id);
      return NextResponse.json({ error: "Gagal menyimpan profil pengguna." }, { status: 500 });
    }

    return NextResponse.json({ ok: true, id: created.user.id });
  } catch {
    return NextResponse.json({ error: "Terjadi kesalahan server." }, { status: 500 });
  }
}
