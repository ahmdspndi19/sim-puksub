/**
 * Skrip untuk membuat akun admin pertama dari environment variables.
 * Jalankan: npx tsx scripts/seed-admin.ts
 *
 * Wajib diset di .env.local atau environment:
 *   NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 *   SEED_ADMIN_USERNAME (default: admin)
 *   SEED_ADMIN_NAME (default: Admin Kelompok Tani)
 *   SEED_ADMIN_PASSWORD (min 8 karakter, WAJIB)
 *
 * Akun ini menjadi super admin: bisa menambah dan berpindah antar kelompok tani.
 */
import { createClient } from "@supabase/supabase-js";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const username = (process.env.SEED_ADMIN_USERNAME || "admin").trim().toLowerCase();
  const nama = (process.env.SEED_ADMIN_NAME || "Admin Kelompok Tani").trim();
  const password = process.env.SEED_ADMIN_PASSWORD;

  if (!url || !serviceKey) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diset.");
  }
  if (!password || password.length < 8) {
    throw new Error("SEED_ADMIN_PASSWORD wajib diset dan minimal 8 karakter.");
  }
  if (password.toLowerCase() === "admin") {
    throw new Error("Dilarang memakai password 'admin'. Gunakan password yang kuat.");
  }

  const supabase = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const email = `${username}@pupuktani.local`;
  const { data: list } = await supabase.auth.admin.listUsers();
  const existing = list?.users?.find((u) => u.email === email);

  let userId: string;
  if (existing) {
    userId = existing.id;
    console.log(`User auth ${username} sudah ada (id: ${userId}). Memastikan profil admin aktif...`);
  } else {
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error || !data.user) {
      throw new Error(`Gagal membuat user auth: ${error?.message}`);
    }
    userId = data.user.id;
    console.log(`User auth ${username} berhasil dibuat.`);
  }

  const { error: profErr } = await supabase.from("profiles").upsert({
    id: userId,
    kelompok_id: "00000000-0000-4000-8000-000000000001", // Kelompok Tani 1 (dari migrasi)
    super_admin: true,
    username,
    nama,
    peran: "admin",
    aktif: true,
    wajib_ganti_password: true,
  });

  if (profErr) {
    throw new Error(`Gagal membuat profil admin: ${profErr.message}`);
  }

  console.log(`Selesai. Silakan login dengan username '${username}' dan segera ganti password saat login pertama.`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
