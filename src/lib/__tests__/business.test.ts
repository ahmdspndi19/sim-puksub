import { describe, it, expect } from "vitest";
import {
  hitungHargaPenebusan,
  hitungJatahDariRdkk,
  hitungStokTersedia,
  validasiAturanPenebusan,
  formatNomorKuitansi,
} from "../business";
import {
  sanitizeSpreadsheetCell,
  maskNik,
  buildWhatsAppUrl,
  usernameToEmail,
  sanitizeErrorMessage,
} from "../utils";
import { canPerform } from "../types";
import { usernameSchema, passwordSchema, nikSchema, resetSchema } from "../validation";

const defaultPengaturan = {
  kg_per_karung: 50,
  het_urea: 90000,
  het_npk: 92000,
  tambahan: 20000,
};

describe("Aturan bisnis PupukTani", () => {
  it("menghitung harga Urea dengan benar", () => {
    const res = hitungHargaPenebusan("UREA", 2, defaultPengaturan);
    expect(res).toEqual({
      kg: 100,
      harga_pupuk: 180000,
      tambahan: 40000,
      total: 220000,
    });
  });

  it("menghitung harga NPK dengan benar", () => {
    const res = hitungHargaPenebusan("NPK", 3, defaultPengaturan);
    expect(res).toEqual({
      kg: 150,
      harga_pupuk: 276000,
      tambahan: 60000,
      total: 336000,
    });
  });

  it("menghitung jatah fallback dari RDKK dengan floor", () => {
    expect(hitungJatahDariRdkk(149, 50)).toBe(2);
    expect(hitungJatahDariRdkk(150, 50)).toBe(3);
    expect(hitungJatahDariRdkk(0, 50)).toBe(0);
  });

  it("menghitung stok tersedia", () => {
    expect(hitungStokTersedia(92, 40)).toBe(52);
  });

  it("memformat nomor kuitansi per tahun", () => {
    expect(formatNomorKuitansi(2026, 1)).toBe("KW-2026-0001");
    expect(formatNomorKuitansi(2026, 123)).toBe("KW-2026-0123");
  });

  it("menolak penebusan di luar tahun musim", () => {
    const errs = validasiAturanPenebusan({
      tahun: 2026,
      tanggal: "2027-01-02",
      jenis: "UREA",
      mt: "MT 1",
      karung: 1,
      minKarung: 1,
      maksKarungPerHari: 5,
      sudahTebusHariIni: 0,
      sisaJatahAnggota: 5,
      sisaJatahKelompok: 50,
    });
    expect(errs.length).toBeGreaterThan(0);
  });

  it("menolak penebusan melebihi batas harian", () => {
    const errs = validasiAturanPenebusan({
      tahun: 2026,
      tanggal: "2026-05-01",
      jenis: "UREA",
      mt: "MT 1",
      karung: 3,
      minKarung: 1,
      maksKarungPerHari: 5,
      sudahTebusHariIni: 3,
      sisaJatahAnggota: 10,
      sisaJatahKelompok: 50,
    });
    expect(errs.some((e) => e.includes("Maksimal 5 karung"))).toBe(true);
  });

  it("menolak penebusan melebihi sisa jatah anggota", () => {
    const errs = validasiAturanPenebusan({
      tahun: 2026,
      tanggal: "2026-05-01",
      jenis: "NPK",
      mt: "MT 2",
      karung: 4,
      minKarung: 1,
      maksKarungPerHari: 5,
      sudahTebusHariIni: 0,
      sisaJatahAnggota: 2,
      sisaJatahKelompok: 50,
    });
    expect(errs.some((e) => e.includes("jatah anggota"))).toBe(true);
  });

  it("menolak penebusan melebihi sisa jatah kelompok", () => {
    const errs = validasiAturanPenebusan({
      tahun: 2026,
      tanggal: "2026-05-01",
      jenis: "NPK",
      mt: "MT 2",
      karung: 3,
      minKarung: 1,
      maksKarungPerHari: 5,
      sudahTebusHariIni: 0,
      sisaJatahAnggota: 10,
      sisaJatahKelompok: 2,
    });
    expect(errs.some((e) => e.includes("jatah kelompok"))).toBe(true);
  });
});

describe("Keamanan & utilitas", () => {
  it("mencegah formula injection di Excel/CSV", () => {
    expect(sanitizeSpreadsheetCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(sanitizeSpreadsheetCell("+123")).toBe("'+123");
    expect(sanitizeSpreadsheetCell("-5")).toBe("'-5");
    expect(sanitizeSpreadsheetCell("@cmd")).toBe("'@cmd");
    expect(sanitizeSpreadsheetCell("Aman")).toBe("Aman");
    expect(sanitizeSpreadsheetCell(100)).toBe(100);
  });

  it("menyamarkan NIK dengan benar", () => {
    expect(maskNik("7301010101900001")).toBe("************0001");
    expect(maskNik("12")).toBe("****");
  });

  it("menghapus NIK 16 digit dari pesan error", () => {
    expect(sanitizeErrorMessage("Duplicate key 7301010101900001")).toBe(
      "Duplicate key ************XXXX"
    );
  });

  it("memformat tautan WhatsApp", () => {
    expect(buildWhatsAppUrl("0812-3456-7890", "Halo")).toBe(
      "https://wa.me/6281234567890?text=Halo"
    );
  });

  it("memetakan username ke email internal", () => {
    expect(usernameToEmail(" Admin.Satu ")).toBe("admin.satu@pupuktani.local");
  });

  it("memeriksa matriks hak akses peran", () => {
    expect(canPerform("admin", "pengguna")).toBe(true);
    expect(canPerform("bendahara", "kas")).toBe(true);
    expect(canPerform("bendahara", "stok")).toBe(false);
    expect(canPerform("petugas", "stok")).toBe(true);
    expect(canPerform("petugas", "kas")).toBe(false);
    expect(canPerform("viewer", "penebusan")).toBe(false);
    expect(canPerform("viewer", "lihat")).toBe(true);
  });

  it("memvalidasi username, password, NIK, dan konfirmasi reset", () => {
    expect(usernameSchema.safeParse("admin_1").success).toBe(true);
    expect(usernameSchema.safeParse("1admin").success).toBe(false);
    expect(passwordSchema.safeParse("1234567").success).toBe(false);
    expect(passwordSchema.safeParse("12345678").success).toBe(true);
    expect(nikSchema.safeParse("7301010101900001").success).toBe(true);
    expect(nikSchema.safeParse("7301").success).toBe(false);
    expect(resetSchema.safeParse({ tahun: 2026, mode: "transaksi", konfirmasi: "hapus" }).success).toBe(false);
    expect(resetSchema.safeParse({ tahun: 2026, mode: "transaksi", konfirmasi: "HAPUS" }).success).toBe(true);
  });
});
