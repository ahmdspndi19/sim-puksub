import type { AnggotaRingkas, TransaksiDetail } from "@/lib/types";

// Ringkasan status bayar dan serah terima per anggota. Hanya membaca data, tidak mengubah apa pun.

export interface BarisStatus {
  anggota_id: string;
  no_anggota: number | null;
  nama: string;
  urea: number;
  npk: number;
  total: number;
  kuitansi: string[];
  /** true bila anggota belum punya transaksi aktif sama sekali */
  belumMenebus: boolean;
  jatahUrea: number;
  jatahNpk: number;
}

export interface RingkasanStatus {
  /** Sudah bayar, pupuk belum diserahkan */
  menungguSerah: BarisStatus[];
  /** Pupuk sudah diserahkan, belum bayar */
  belumBayar: BarisStatus[];
  /** Belum pernah bayar dan belum pernah serah terima */
  belumPernah: BarisStatus[];
  /** Pernah bayar/terima, tetapi ada tebusan lain yang belum dibayar dan belum diserahkan */
  tebusanTertunda: BarisStatus[];
}

export function buatRingkasanStatus(
  anggota: AnggotaRingkas[],
  transaksi: TransaksiDetail[]
): RingkasanStatus {
  const anggotaMap = new Map(anggota.map((a) => [a.id, a]));
  const trxMap = new Map<string, TransaksiDetail[]>();
  for (const t of transaksi) {
    if (t.dibatalkan_pada) continue;
    const list = trxMap.get(t.anggota_id);
    if (list) list.push(t);
    else trxMap.set(t.anggota_id, [t]);
  }

  const hasil: RingkasanStatus = {
    menungguSerah: [],
    belumBayar: [],
    belumPernah: [],
    tebusanTertunda: [],
  };

  // Anggota nonaktif tanpa transaksi tidak ikut; yang punya transaksi tetap dihitung.
  const ids = new Set([...anggota.filter((a) => a.aktif).map((a) => a.id), ...trxMap.keys()]);

  for (const id of ids) {
    const a = anggotaMap.get(id);
    const semua = trxMap.get(id) ?? [];
    const baris = (rows: TransaksiDetail[]): BarisStatus => {
      const karung = (jenis: "UREA" | "NPK") =>
        rows.filter((t) => t.jenis === jenis).reduce((s, t) => s + t.karung, 0);
      return {
        anggota_id: id,
        no_anggota: a?.no_anggota ?? rows[0]?.no_anggota ?? null,
        nama: a?.nama ?? rows[0]?.anggota_nama ?? "(Tanpa nama)",
        urea: karung("UREA"),
        npk: karung("NPK"),
        total: rows.reduce((s, t) => s + Number(t.total), 0),
        kuitansi: rows.map((t) => t.no_kuitansi).sort(),
        belumMenebus: semua.length === 0,
        jatahUrea: a?.urea_jatah ?? 0,
        jatahNpk: a?.npk_jatah ?? 0,
      };
    };

    const menungguSerah = semua.filter((t) => t.status_bayar === "Sudah" && t.status_terima !== "Sudah");
    const belumBayar = semua.filter((t) => t.status_bayar !== "Sudah" && t.status_terima === "Sudah");
    const belumKeduanya = semua.filter((t) => t.status_bayar !== "Sudah" && t.status_terima !== "Sudah");
    const pernah = semua.some((t) => t.status_bayar === "Sudah" || t.status_terima === "Sudah");

    if (menungguSerah.length) hasil.menungguSerah.push(baris(menungguSerah));
    if (belumBayar.length) hasil.belumBayar.push(baris(belumBayar));
    if (!pernah) hasil.belumPernah.push(baris(belumKeduanya));
    else if (belumKeduanya.length) hasil.tebusanTertunda.push(baris(belumKeduanya));
  }

  for (const list of Object.values(hasil) as BarisStatus[][]) {
    list.sort((x, y) => x.nama.localeCompare(y.nama, "id"));
  }
  return hasil;
}

export const KELOMPOK_STATUS: Array<{
  key: keyof RingkasanStatus;
  judul: string;
  keterangan: string;
}> = [
  {
    key: "belumBayar",
    judul: "Sudah serah terima, belum bayar",
    keterangan: "Kasbon: pupuk sudah diambil, uangnya belum diterima.",
  },
  {
    key: "menungguSerah",
    judul: "Sudah bayar, belum serah terima",
    keterangan: "Pupuk sudah dibayar dan menunggu diambil.",
  },
  {
    key: "belumPernah",
    judul: "Belum pernah bayar dan serah terima",
    keterangan: "Termasuk anggota yang belum menebus sama sekali.",
  },
  {
    key: "tebusanTertunda",
    judul: "Tebusan lain yang belum dibayar",
    keterangan: "Anggota sudah pernah bayar, tetapi ada tebusan lain yang belum dibayar dan belum diserahkan.",
  },
];

export type StatusAnggota = "selesai" | "menungguAmbil" | "kasbon" | "belumDibayar" | "belumMenebus";

/** Tiap anggota masuk tepat satu status, sehingga jumlahnya sama dengan total anggota. */
export function hitungProgresAnggota(
  anggota: AnggotaRingkas[],
  transaksi: TransaksiDetail[]
): Record<StatusAnggota, number> & { total: number } {
  const aktif = transaksi.filter((t) => !t.dibatalkan_pada);
  const ids = new Set([...anggota.filter((a) => a.aktif).map((a) => a.id), ...aktif.map((t) => t.anggota_id)]);
  const hasil = { selesai: 0, menungguAmbil: 0, kasbon: 0, belumDibayar: 0, belumMenebus: 0, total: ids.size };

  for (const id of ids) {
    const milik = aktif.filter((t) => t.anggota_id === id);
    const ada = (bayar: boolean, ambil: boolean) =>
      milik.some((t) => (t.status_bayar === "Sudah") === bayar && (t.status_terima === "Sudah") === ambil);
    // Urutan menentukan prioritas bila satu anggota punya beberapa tebusan
    if (!milik.length) hasil.belumMenebus++;
    else if (ada(false, true)) hasil.kasbon++;
    else if (ada(true, false)) hasil.menungguAmbil++;
    else if (ada(false, false)) hasil.belumDibayar++;
    else hasil.selesai++;
  }
  return hasil;
}
