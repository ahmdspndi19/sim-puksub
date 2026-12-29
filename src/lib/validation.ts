import { z } from "zod";

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z][a-z0-9._]{2,29}$/, "Username harus 3-30 karakter, diawali huruf, hanya a-z, 0-9, titik, dan garis bawah.");

export const passwordSchema = z
  .string()
  .min(8, "Password minimal 8 karakter.")
  .max(128, "Password maksimal 128 karakter.");

export const loginSchema = z.object({
  username: usernameSchema,
  password: z.string().min(1, "Password wajib diisi."),
});

export const gantiPasswordSchema = z.object({
  passwordLama: z.string().min(1, "Password lama wajib diisi."),
  passwordBaru: passwordSchema,
  konfirmasi: z.string(),
}).refine((d) => d.passwordBaru === d.konfirmasi, {
  message: "Konfirmasi password tidak cocok.",
  path: ["konfirmasi"],
});

export const nikSchema = z
  .string()
  .trim()
  .regex(/^[0-9]{16}$/, "NIK harus tepat 16 digit angka.");

export const penebusanSchema = z.object({
  tahun: z.coerce.number().int().min(2020).max(2100),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal tidak valid."),
  anggota_id: z.string().uuid("Pilih anggota yang valid."),
  mt: z.enum(["MT 1", "MT 2", "MT 3"]),
  jenis: z.enum(["UREA", "NPK"]),
  karung: z.coerce.number().int().min(1, "Minimal 1 karung."),
  keterangan: z.string().max(300).optional(),
}).refine((d) => Number(d.tanggal.slice(0, 4)) === d.tahun, {
  message: "Tanggal penebusan harus berada di tahun musim yang dipilih.",
  path: ["tanggal"],
});

export const batalTransaksiSchema = z.object({
  transaksi_id: z.string().uuid(),
  alasan: z.string().trim().min(3, "Alasan pembatalan minimal 3 karakter.").max(300),
  konfirmasi_pengembalian_uang: z.boolean().default(false),
  konfirmasi_barang_kembali: z.boolean().default(false),
});

export const kasSchema = z.object({
  tahun: z.coerce.number().int().min(2020).max(2100),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal tidak valid."),
  pos: z.enum(["Pupuk", "Tambahan"]),
  tipe: z.enum(["masuk", "keluar", "saldo_awal"]),
  jumlah: z.coerce.number().int().positive("Jumlah harus lebih dari 0."),
  keterangan: z.string().trim().min(1, "Keterangan wajib diisi.").max(300),
});

export const stokMasukSchema = z.object({
  tahun: z.coerce.number().int().min(2020).max(2100),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal tidak valid."),
  jenis: z.enum(["UREA", "NPK"]),
  karung: z.coerce.number().int().positive("Jumlah karung harus lebih dari 0."),
  pemasok: z.string().trim().min(1, "Nama pemasok/kios wajib diisi.").max(150),
  no_dokumen: z.string().max(100).optional(),
  keterangan: z.string().max(300).optional(),
});

export const anggotaSchema = z.object({
  id: z.string().uuid().optional(),
  tahun: z.coerce.number().int().min(2020).max(2100),
  no_anggota: z.coerce.number().int().min(1, "No anggota minimal 1."),
  nik: nikSchema.optional().or(z.literal("")),
  nama: z.string().trim().min(1, "Nama wajib diisi.").max(150),
  no_hp: z.string().max(30).optional(),
  alamat: z.string().max(300).optional(),
  urea_karung: z.coerce.number().int().min(0, "Jatah Urea tidak boleh negatif."),
  npk_karung: z.coerce.number().int().min(0, "Jatah NPK tidak boleh negatif."),
  luas_ha: z.coerce.number().min(0).default(0),
});

export const jatahKelompokSchema = z.object({
  tahun: z.coerce.number().int().min(2020).max(2100),
  urea_karung: z.coerce.number().int().min(0),
  npk_karung: z.coerce.number().int().min(0),
});

export const pengaturanSchema = z.object({
  tahun: z.coerce.number().int().min(2020).max(2100),
  kg_per_karung: z.coerce.number().int().min(1, "Minimal 1 kg."),
  het_urea: z.coerce.number().int().min(0),
  het_npk: z.coerce.number().int().min(0),
  tambahan: z.coerce.number().int().min(0),
  min_karung: z.coerce.number().int().min(1),
  maks_karung_per_hari: z.coerce.number().int().min(1),
}).refine((d) => d.min_karung <= d.maks_karung_per_hari, {
  message: "Minimal karung tidak boleh melebihi batas harian.",
  path: ["min_karung"],
});

export const penggunaSchema = z.object({
  id: z.string().uuid().optional(),
  username: usernameSchema,
  nama: z.string().trim().min(1, "Nama wajib diisi.").max(120),
  peran: z.enum(["admin", "bendahara", "petugas", "viewer"]),
  aktif: z.boolean().default(true),
  password: z.string().optional(),
});

export const resetSchema = z.object({
  tahun: z.coerce.number().int().min(2020).max(2100),
  mode: z.enum(["transaksi", "semua"]),
  konfirmasi: z.literal("HAPUS", { message: "Ketik HAPUS (huruf besar) untuk melanjutkan." }),
});

export const rdkkImportRowSchema = z.object({
  no_anggota: z.coerce.number().int().min(1, "No anggota minimal 1"),
  nik: nikSchema,
  nama: z.string().trim().min(1, "Nama wajib diisi"),
  no_hp: z.string().optional(),
  alamat: z.string().optional(),
  luas_ha: z.coerce.number().min(0).default(0),
  urea_mt1_kg: z.coerce.number().int().min(0).default(0),
  urea_mt2_kg: z.coerce.number().int().min(0).default(0),
  urea_mt3_kg: z.coerce.number().int().min(0).default(0),
  npk_mt1_kg: z.coerce.number().int().min(0).default(0),
  npk_mt2_kg: z.coerce.number().int().min(0).default(0),
  npk_mt3_kg: z.coerce.number().int().min(0).default(0),
  jatah_urea: z.coerce.number().int().min(0).optional(),
  jatah_npk: z.coerce.number().int().min(0).optional(),
});
