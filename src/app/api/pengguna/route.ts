import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { kelompokTujuan, listPengguna, punyaRiwayat } from "@/lib/pengguna";
import { penggunaSchema, passwordSchema } from "@/lib/validation";
import { usernameToEmail } from "@/lib/utils";

export async function GET(request: Request) {
  const current = await getCurrentUser();
  if (!current || current.profile.peran !== "admin") {
    return NextResponse.json({ error: "Hanya admin." }, { status: 403 });
  }
  const { data, error } = await listPengguna(
    current.profile,
    new URL(request.url).searchParams.get("kelompok")
  );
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
    const kelompokId = kelompokTujuan(current.profile, parsed.data.kelompok_id);
    // Jangan diam-diam menyimpan ke kelompok lain bila permintaan ditolak
    if (parsed.data.kelompok_id && parsed.data.kelompok_id !== kelompokId) {
      return NextResponse.json({ error: "Anda hanya dapat mengelola kelompok sendiri." }, { status: 403 });
    }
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

      // Hanya akun di kelompok ini; akun super admin hanya bisa diubah pemiliknya
      const { data: target } = await admin
        .from("profiles")
        .select("username, kelompok_id, super_admin")
        .eq("id", id)
        .maybeSingle();
      if (
        !target ||
        target.kelompok_id !== kelompokId ||
        (target.super_admin && id !== current.userId)
      ) {
        return NextResponse.json({ error: "Pengguna tidak ditemukan." }, { status: 404 });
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
        await admin.from("login_attempts").delete().eq("username", target.username);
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
      kelompok_id: kelompokId,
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

export async function DELETE(request: Request) {
  try {
    const current = await getCurrentUser();
    if (!current || current.profile.peran !== "admin") {
      return NextResponse.json({ error: "Hanya admin yang dapat menghapus pengguna." }, { status: 403 });
    }

    const id = new URL(request.url).searchParams.get("id") ?? "";
    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json({ error: "Pengguna tidak valid." }, { status: 400 });
    }
    if (id === current.userId) {
      return NextResponse.json({ error: "Admin tidak dapat menghapus akunnya sendiri." }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: target } = await admin
      .from("profiles")
      .select("username, nama, peran, kelompok_id, super_admin")
      .eq("id", id)
      .maybeSingle();
    if (
      !target ||
      target.super_admin ||
      (!current.profile.super_admin && target.kelompok_id !== current.profile.kelompok_id)
    ) {
      return NextResponse.json({ error: "Pengguna tidak ditemukan." }, { status: 404 });
    }

    if (await punyaRiwayat(id)) {
      return NextResponse.json(
        {
          error:
            "Pengguna ini sudah pernah mencatat data, jadi tidak bisa dihapus. Ubah statusnya menjadi Nonaktif agar tidak bisa masuk.",
        },
        { status: 409 }
      );
    }

    // Profil ikut terhapus (on delete cascade)
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) {
      return NextResponse.json({ error: "Gagal menghapus pengguna." }, { status: 500 });
    }

    await admin.from("login_attempts").delete().eq("username", target.username);
    // Trigger audit tidak tahu pelaku pada operasi server, jadi dicatat di sini
    await admin.from("audit_log").insert({
      kelompok_id: target.kelompok_id,
      user_id: current.userId,
      aksi: "DELETE",
      tabel: "profiles",
      record_id: id,
      data_lama: { username: target.username, nama: target.nama, peran: target.peran },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Terjadi kesalahan server." }, { status: 500 });
  }
}
