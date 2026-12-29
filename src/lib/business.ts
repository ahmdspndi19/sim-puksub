import type { JenisPupuk, Pengaturan } from "@/lib/types";

export interface HitungHargaResult {
  kg: number;
  harga_pupuk: number;
  tambahan: number;
  total: number;
}

export function hitungHargaPenebusan(
  jenis: JenisPupuk,
  karung: number,
  pengaturan: Pick<Pengaturan, "kg_per_karung" | "het_urea" | "het_npk" | "tambahan">
): HitungHargaResult {
  const n = Math.max(0, Math.floor(Number(karung) || 0));
  const het = jenis === "UREA" ? pengaturan.het_urea : pengaturan.het_npk;
  const harga_pupuk = n * het;
  const tambahan = n * pengaturan.tambahan;
  return {
    kg: n * pengaturan.kg_per_karung,
    harga_pupuk,
    tambahan,
    total: harga_pupuk + tambahan,
  };
}

export function hitungJatahDariRdkk(totalKg: number, kgPerKarung: number): number {
  if (kgPerKarung <= 0) return 0;
  return Math.floor(Math.max(0, totalKg) / kgPerKarung);
}

export function hitungStokTersedia(stokMasuk: number, sudahDiserahkan: number): number {
  return stokMasuk - sudahDiserahkan;
}

export interface ValidationInputPenebusan {
  tahun: number;
  tanggal: string;
  jenis: string;
  mt: string;
  karung: number;
  minKarung: number;
  maksKarungPerHari: number;
  sudahTebusHariIni: number;
  sisaJatahAnggota: number;
  sisaJatahKelompok: number | null;
}

export function validasiAturanPenebusan(input: ValidationInputPenebusan): string[] {
  const errors: string[] = [];

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.tanggal) || Number(input.tanggal.slice(0, 4)) !== input.tahun) {
    errors.push(`Tanggal penebusan harus berada di tahun ${input.tahun}.`);
  }
  if (!["UREA", "NPK"].includes(input.jenis)) {
    errors.push("Jenis pupuk harus UREA atau NPK.");
  }
  if (!["MT 1", "MT 2", "MT 3"].includes(input.mt)) {
    errors.push("Musim tanam harus MT 1, MT 2, atau MT 3.");
  }
  if (!Number.isInteger(input.karung) || input.karung < input.minKarung) {
    errors.push(`Jumlah karung harus bilangan bulat minimal ${input.minKarung}.`);
  }
  if (input.sudahTebusHariIni + input.karung > input.maksKarungPerHari) {
    errors.push(
      `Maksimal ${input.maksKarungPerHari} karung per anggota per hari. Sudah tercatat ${input.sudahTebusHariIni}.`
    );
  }
  if (input.karung > input.sisaJatahAnggota) {
    errors.push(`Melebihi sisa jatah anggota (${input.sisaJatahAnggota} karung).`);
  }
  if (input.sisaJatahKelompok !== null && input.karung > input.sisaJatahKelompok) {
    errors.push(`Melebihi sisa jatah kelompok (${input.sisaJatahKelompok} karung).`);
  }

  return errors;
}

export function formatNomorKuitansi(tahun: number, urut: number): string {
  return `KW-${tahun}-${String(urut).padStart(4, "0")}`;
}
