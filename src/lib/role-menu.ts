import type { UserRole } from "@/lib/types";

// Urutan tugas utama per peran. Hanya tampilan: hak akses tetap diatur PERMISSIONS, server, dan RLS.
export const TUGAS_PERAN: Record<UserRole, { href: string; label: string }[]> = {
  admin: [
    { href: "/penebusan", label: "Penebusan dan pembayaran" },
    { href: "/anggota", label: "Data anggota" },
    { href: "/laporan", label: "Lihat laporan" },
    { href: "/pengaturan", label: "Pengaturan" },
  ],
  ketua: [
    { href: "/laporan", label: "Lihat laporan" },
    { href: "/penebusan", label: "Penebusan dan pembayaran" },
    { href: "/stok", label: "Cek stok pupuk" },
    { href: "/kas", label: "Cek kas" },
  ],
  sekretaris: [
    { href: "/anggota", label: "Data anggota" },
    { href: "/penebusan", label: "Penebusan dan pembayaran" },
    { href: "/stok", label: "Stok pupuk" },
    { href: "/laporan", label: "Lihat laporan" },
  ],
  bendahara: [
    { href: "/penebusan", label: "Terima pembayaran" },
    { href: "/kas", label: "Catat kas" },
    { href: "/laporan", label: "Lihat laporan" },
  ],
  petugas: [
    { href: "/penebusan", label: "Penebusan dan serah terima" },
    { href: "/stok", label: "Stok pupuk" },
    { href: "/anggota", label: "Data anggota" },
  ],
  viewer: [{ href: "/laporan", label: "Lihat laporan" }],
};
