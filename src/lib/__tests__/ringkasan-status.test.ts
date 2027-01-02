import { describe, expect, it } from "vitest";
import { buatRingkasanStatus, hitungProgresAnggota } from "../ringkasan-status";
import type { AnggotaRingkas, TransaksiDetail } from "../types";

const a = (id: string, aktif = true) =>
  ({ id, nama: id, no_anggota: 1, aktif, urea_jatah: 2, npk_jatah: 2 }) as AnggotaRingkas;
const t = (anggota_id: string, bayar: string, terima: string, batal: string | null = null) =>
  ({
    anggota_id,
    status_bayar: bayar,
    status_terima: terima,
    dibatalkan_pada: batal,
    jenis: "UREA",
    karung: 1,
    total: 110000,
    no_kuitansi: "KW",
  }) as TransaksiDetail;
const nama = (rows: { nama: string }[]) => rows.map((r) => r.nama);

describe("buatRingkasanStatus", () => {
  it("mengelompokkan anggota sesuai status", () => {
    const r = buatRingkasanStatus(
      [a("bayar"), a("utang"), a("kosong"), a("tercatat"), a("batal"), a("campur"), a("nonaktif", false)],
      [
        t("bayar", "Sudah", "Belum"),
        t("utang", "Belum", "Sudah"),
        t("tercatat", "Belum", "Belum"),
        t("batal", "Sudah", "Belum", "2026-01-01"),
        t("campur", "Sudah", "Sudah"),
        t("campur", "Belum", "Belum"),
      ]
    );
    expect(nama(r.menungguSerah)).toEqual(["bayar"]);
    expect(nama(r.belumBayar)).toEqual(["utang"]);
    expect(nama(r.belumPernah)).toEqual(["batal", "kosong", "tercatat"]);
    expect(nama(r.tebusanTertunda)).toEqual(["campur"]);
  });
});

describe("hitungProgresAnggota", () => {
  it("menghitung tiap anggota tepat sekali", () => {
    const r = hitungProgresAnggota(
      [a("lunas"), a("bayar"), a("utang"), a("kosong"), a("nonaktif", false)],
      [t("lunas", "Sudah", "Sudah"), t("bayar", "Sudah", "Belum"), t("utang", "Belum", "Sudah"), t("utang", "Sudah", "Belum")]
    );
    expect(r).toEqual({ selesai: 1, menungguAmbil: 1, kasbon: 1, belumDibayar: 0, belumMenebus: 1, total: 4 });
  });
});
