export type UserRole = "admin" | "ketua" | "sekretaris" | "bendahara" | "petugas" | "viewer";

export type JenisPupuk = "UREA" | "NPK";
export type MusimTanam = "MT 1" | "MT 2" | "MT 3";
export type StatusBayar = "Belum" | "Sudah";
export type StatusTerima = "Belum" | "Sudah";
export type PosKas = "Pupuk" | "Tambahan";
export type TipeKas = "masuk" | "keluar" | "saldo_awal";

export interface Kelompok {
  id: string;
  nama: string;
  desa: string | null;
  aktif?: boolean;
}

export interface Profile {
  id: string;
  username: string;
  nama: string;
  peran: UserRole;
  aktif: boolean;
  wajib_ganti_password: boolean;
  created_at?: string;
  /** Kelompok milik pengguna (untuk super admin: kelompok yang sedang dibuka) */
  kelompok_id: string;
  super_admin: boolean;
  kelompok?: Kelompok | null;
}

export interface Musim {
  tahun: number;
  aktif: boolean;
  terkunci: boolean;
}

export interface Pengaturan {
  tahun: number;
  kg_per_karung: number;
  het_urea: number;
  het_npk: number;
  tambahan: number;
  min_karung: number;
}

export interface AnggotaRingkas {
  id: string;
  no_anggota: number;
  nik_tampil: string;
  nama: string;
  no_hp: string | null;
  alamat: string | null;
  aktif: boolean;
  perlu_cek_jatah: boolean;
  catatan_cek: string | null;
  luas_ha: number;
  urea_jatah: number;
  urea_ditebus: number;
  urea_sisa: number;
  npk_jatah: number;
  npk_ditebus: number;
  npk_sisa: number;
  urea_mt1_kg: number;
  urea_mt2_kg: number;
  urea_mt3_kg: number;
  npk_mt1_kg: number;
  npk_mt2_kg: number;
  npk_mt3_kg: number;
}

export interface TransaksiDetail {
  id: string;
  no_kuitansi: string;
  tahun: number;
  tanggal: string;
  anggota_id: string;
  anggota_nama: string;
  anggota_nik: string;
  anggota_no_hp: string | null;
  no_anggota: number | null;
  mt: MusimTanam;
  jenis: JenisPupuk;
  karung: number;
  kg: number;
  harga_pupuk: number;
  tambahan: number;
  total: number;
  status_bayar: StatusBayar;
  tgl_bayar: string | null;
  status_terima: StatusTerima;
  tgl_terima: string | null;
  keterangan: string | null;
  foto_path: string | null;
  dibatalkan_pada: string | null;
  dibatalkan_oleh: string | null;
  dibatalkan_oleh_nama: string | null;
  alasan_batal: string | null;
  pengembalian_uang_dikonfirmasi: boolean;
  barang_kembali_dikonfirmasi: boolean;
  dibuat_oleh: string | null;
  dibuat_oleh_nama: string | null;
  created_at: string;
}

export interface KasItem {
  id: string;
  tahun: number;
  tanggal: string;
  pos: PosKas;
  tipe: TipeKas;
  jumlah: number;
  keterangan: string;
  sumber: "transaksi" | "manual";
  no_kuitansi?: string;
}

export interface StokMasukItem {
  id: string;
  tahun: number;
  tanggal: string;
  jenis: JenisPupuk;
  karung: number;
  pemasok: string;
  no_dokumen: string | null;
  keterangan: string | null;
  created_at: string;
}

export interface AuditLogItem {
  id: number;
  waktu: string;
  user_id: string | null;
  aksi: string;
  tabel: string;
  record_id: string | null;
  data_lama: Record<string, unknown> | null;
  data_baru: Record<string, unknown> | null;
}

export interface BackupLogItem {
  id: string;
  nama: string;
  tipe: "manual" | "mingguan" | "sebelum_reset";
  path_json: string;
  path_xlsx: string | null;
  ukuran_bytes: number;
  created_at: string;
}

export interface RdkkImportRow {
  no_anggota: number;
  nik: string;
  nama: string;
  no_hp?: string;
  alamat?: string;
  luas_ha: number;
  urea_mt1_kg: number;
  urea_mt2_kg: number;
  urea_mt3_kg: number;
  npk_mt1_kg: number;
  npk_mt2_kg: number;
  npk_mt3_kg: number;
  jatah_urea?: number;
  jatah_npk?: number;
}

export const PERMISSIONS: Record<string, UserRole[]> = {
  lihat: ["admin", "ketua", "sekretaris", "bendahara", "petugas", "viewer"],
  // Menu Penebusan, Anggota, Stok, Kas. Viewer hanya Beranda dan Laporan.
  operasional: ["admin", "ketua", "sekretaris", "bendahara", "petugas"],
  penebusan: ["admin", "ketua", "sekretaris", "bendahara", "petugas"],
  kas: ["admin", "ketua", "sekretaris", "bendahara"],
  stok: ["admin", "ketua", "sekretaris", "petugas"],
  anggota: ["admin"],
  pengguna: ["admin"],
  batalkan: ["admin", "bendahara"],
  batalkan_sudah_terima: ["admin"],
};

export function canPerform(role: UserRole | undefined, action: keyof typeof PERMISSIONS): boolean {
  if (!role) return false;
  return PERMISSIONS[action].includes(role);
}
