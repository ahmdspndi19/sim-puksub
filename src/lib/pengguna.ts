import { createAdminClient } from "@/lib/supabase/admin";
import type { Profile } from "@/lib/types";

/** Pengguna pada kelompok yang sedang dibuka. Akun super admin hanya terlihat oleh super admin. */
export async function listPengguna(viewer: Profile) {
  let query = createAdminClient()
    .from("profiles")
    .select("id, username, nama, peran, aktif, wajib_ganti_password, created_at, kelompok_id, super_admin")
    .eq("kelompok_id", viewer.kelompok_id);
  if (!viewer.super_admin) query = query.eq("super_admin", false);
  return query.order("username", { ascending: true });
}
