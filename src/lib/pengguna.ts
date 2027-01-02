import { createAdminClient } from "@/lib/supabase/admin";
import type { Profile } from "@/lib/types";

/** Super admin boleh memilih kelompok; pengguna lain selalu kelompoknya sendiri. */
export function kelompokTujuan(viewer: Profile, diminta?: string | null): string {
  return viewer.super_admin && diminta ? diminta : viewer.kelompok_id;
}

/** Pengguna pada satu kelompok. Akun super admin hanya terlihat oleh super admin. */
export async function listPengguna(viewer: Profile, kelompokId?: string | null) {
  let query = createAdminClient()
    .from("profiles")
    .select("id, username, nama, peran, aktif, wajib_ganti_password, created_at, kelompok_id, super_admin")
    .eq("kelompok_id", kelompokTujuan(viewer, kelompokId));
  if (!viewer.super_admin) query = query.eq("super_admin", false);
  return query.order("username", { ascending: true });
}

// Kolom yang mencatat siapa pelaku suatu data
const JEJAK: [tabel: string, kolom: string[]][] = [
  ["transaksi", ["dibuat_oleh", "dibatalkan_oleh"]],
  ["kas", ["dibuat_oleh", "dibatalkan_oleh"]],
  ["stok_masuk", ["dibuat_oleh"]],
  ["backup_log", ["dibuat_oleh"]],
  ["audit_log", ["user_id"]],
];

/** Akun yang sudah mencatat data tidak boleh dihapus agar nama pelakunya tidak hilang. */
export async function punyaRiwayat(userId: string): Promise<boolean> {
  const admin = createAdminClient();
  const hasil = await Promise.all(
    JEJAK.map(([tabel, kolom]) =>
      admin
        .from(tabel)
        .select("*", { count: "exact", head: true })
        .or(kolom.map((k) => `${k}.eq.${userId}`).join(","))
    )
  );
  return hasil.some(({ count, error }) => {
    // Gagal memeriksa = jangan hapus
    if (error || count === null) throw new Error("Gagal memeriksa riwayat pengguna.");
    return count > 0;
  });
}
