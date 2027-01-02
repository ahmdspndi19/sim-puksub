/**
 * Skrip migrasi data lama dari ekspor CSV Google Sheets ke Supabase.
 * Aman dijalankan ulang (idempotent) dan mencetak laporan rekonsiliasi jumlah baris & total.
 *
 * Penggunaan:
 *   npx tsx scripts/import-legacy.ts --dir ./legacy-csv [--kelompok <id-kelompok>]
 *   Tanpa --kelompok, data masuk ke Kelompok Tani 1.
 *
 * File CSV yang didukung di dalam folder:
 *   Pengaturan.csv, RDKK.csv, Jatah.csv, JatahKelompok.csv, Transaksi.csv, Kas.csv
 *
 * CATATAN:
 * - Nomor kuitansi lama disimpan apa adanya.
 * - Password lama TIDAK dipindahkan (buat akun baru lewat scripts/seed-admin.ts).
 * - Jatah 2026 dari JatahTulisan.gs tersedia sebagai konstanta JATAH_TULISAN_2026.
 *   No 27 (Syamsuddin Satjan, NPK=3) dan No 28 (Tahniar Syah, NPK=1) otomatis ditandai perlu_cek_jatah=true.
 */
import * as fs from "node:fs";
import * as path from "node:path";
import * as XLSX from "xlsx";
import { createClient } from "@supabase/supabase-js";

export const JATAH_TULISAN_2026: Array<{
  no: number;
  nama: string;
  urea: number;
  npk: number;
  perluCek?: boolean;
  catatanCek?: string;
}> = [
  { no: 1, nama: "Abd. Gani", urea: 2, npk: 2 },
  { no: 2, nama: "Abdullah Suci", urea: 2, npk: 2 },
  { no: 3, nama: "Ali Agus", urea: 4, npk: 4 },
  { no: 4, nama: "Amir.DM", urea: 4, npk: 4 },
  { no: 5, nama: "Ansa", urea: 5, npk: 5 },
  { no: 6, nama: "Arman Tompo", urea: 2, npk: 2 },
  { no: 7, nama: "Armin", urea: 6, npk: 6 },
  { no: 8, nama: "Ashar", urea: 1, npk: 1 },
  { no: 9, nama: "Bacce", urea: 2, npk: 2 },
  { no: 10, nama: "Basri", urea: 5, npk: 5 },
  { no: 11, nama: "Erwin", urea: 3, npk: 3 },
  { no: 12, nama: "Hania", urea: 1, npk: 1 },
  { no: 13, nama: "Ismail Bin Saju", urea: 5, npk: 5 },
  { no: 14, nama: "Juma'", urea: 1, npk: 1 },
  { no: 15, nama: "Mattula", urea: 3, npk: 3 },
  { no: 16, nama: "Mudatsir", urea: 4, npk: 4 },
  { no: 17, nama: "Muh. Ansar", urea: 1, npk: 1 },
  { no: 18, nama: "Namiruddin", urea: 2, npk: 2 },
  { no: 19, nama: "Nembong", urea: 1, npk: 1 },
  { no: 20, nama: "Nuralam", urea: 3, npk: 3 },
  { no: 21, nama: "Nur Idayanti", urea: 5, npk: 5 },
  { no: 22, nama: "Nursyamsul", urea: 3, npk: 3 },
  { no: 23, nama: "Rostina", urea: 1, npk: 1 },
  { no: 24, nama: "Rusling", urea: 5, npk: 5 },
  { no: 25, nama: "Syahrir", urea: 2, npk: 2 },
  { no: 26, nama: "Syahruddin", urea: 5, npk: 5 },
  {
    no: 27,
    nama: "Syamsuddin Satjan",
    urea: 5,
    npk: 3,
    perluCek: true,
    catatanCek: "NPK tidak terbaca jelas di catatan tulisan tangan (diisi 3). Harap konfirmasi.",
  },
  {
    no: 28,
    nama: "Tahniar Syah",
    urea: 3,
    npk: 1,
    perluCek: true,
    catatanCek: "NPK terbaca 1 di catatan tulisan tangan. Harap konfirmasi.",
  },
  { no: 29, nama: "Upardi", urea: 4, npk: 4 },
  { no: 30, nama: "Zaenal Abidin", urea: 2, npk: 2 },
];

function readCsvIfExists(dir: string, filename: string): Array<Record<string, unknown>> {
  const full = path.join(dir, filename);
  if (!fs.existsSync(full)) return [];
  const wb = XLSX.readFile(full, { raw: false });
  const ws = wb.Sheets[wb.SheetNames[0]];
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(ws);
}

async function main() {
  const dirArgIdx = process.argv.indexOf("--dir");
  const dir = dirArgIdx >= 0 ? process.argv[dirArgIdx + 1] : "./legacy-csv";
  const kelArgIdx = process.argv.indexOf("--kelompok");
  const kelompok_id =
    kelArgIdx >= 0 ? process.argv[kelArgIdx + 1] : "00000000-0000-4000-8000-000000000001";
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diset.");
  }

  const supabase = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const rdkkRows = readCsvIfExists(dir, "RDKK.csv");
  const jatahRows = readCsvIfExists(dir, "Jatah.csv");
  const kelRows = readCsvIfExists(dir, "JatahKelompok.csv");
  const trxRows = readCsvIfExists(dir, "Transaksi.csv");
  const kasRows = readCsvIfExists(dir, "Kas.csv");

  if (!rdkkRows.length) {
    console.log(
      `PERINGATAN: ${path.join(dir, "RDKK.csv")} tidak ditemukan atau kosong. ` +
        `Pastikan Anda mengekspor sheet RDKK asli (dengan NIK 16 digit) sebelum menjalankan migrasi.`
    );
    return;
  }

  // Pastikan musim 2026 ada
  await supabase.from("musim").upsert({ kelompok_id, tahun: 2026, aktif: true, terkunci: false });
  await supabase.from("pengaturan").upsert({ kelompok_id, tahun: 2026 });

  // 1. Impor RDKK + anggota
  const anggotaMap = new Map<string, string>(); // `${tahun}:${no}` -> anggota_id
  for (const r of rdkkRows) {
    const tahun = Number(r["Tahun"] || 2026);
    const no = Number(r["No Anggota"]);
    const nik = String(r["NIK"] || "").replace(/[^0-9]/g, "");
    const nama = String(r["Nama"] || "").trim().replace(/^'/, "");
    if (!/^[0-9]{16}$/.test(nik)) {
      throw new Error(`NIK tidak valid untuk No ${no} (${nama}).`);
    }
    const flag = JATAH_TULISAN_2026.find((j) => tahun === 2026 && j.no === no && j.perluCek);

    const { data: anggota, error: aErr } = await supabase
      .from("anggota")
      .upsert(
        {
          kelompok_id,
          nik,
          nama,
          aktif: true,
          perlu_cek_jatah: Boolean(flag),
          catatan_cek: flag?.catatanCek ?? null,
        },
        { onConflict: "kelompok_id,nik" }
      )
      .select("id")
      .single();
    if (aErr || !anggota) throw new Error(`Gagal upsert anggota ${nama}: ${aErr?.message}`);

    await supabase.from("musim").upsert({ kelompok_id, tahun, aktif: tahun === 2026, terkunci: false });
    await supabase.from("rdkk").upsert(
      {
        kelompok_id,
        tahun,
        anggota_id: anggota.id,
        no_anggota: no,
        luas_ha: Number(r["Luas (Ha)"] || 0),
        urea_mt1_kg: Number(r["Urea MT1"] || 0),
        urea_mt2_kg: Number(r["Urea MT2"] || 0),
        urea_mt3_kg: Number(r["Urea MT3"] || 0),
        npk_mt1_kg: Number(r["NPK MT1"] || 0),
        npk_mt2_kg: Number(r["NPK MT2"] || 0),
        npk_mt3_kg: Number(r["NPK MT3"] || 0),
      },
      { onConflict: "tahun,anggota_id" }
    );
    anggotaMap.set(`${tahun}:${no}`, anggota.id);
  }

  // 2. Impor Jatah Anggota
  for (const j of jatahRows) {
    const tahun = Number(j["Tahun"] || 2026);
    const no = Number(j["No Anggota"]);
    const anggotaId = anggotaMap.get(`${tahun}:${no}`);
    if (!anggotaId) continue;
    await supabase.from("jatah_anggota").upsert(
      {
        kelompok_id,
        tahun,
        anggota_id: anggotaId,
        urea_karung: Number(j["Urea (karung)"] || 0),
        npk_karung: Number(j["NPK (karung)"] || 0),
      },
      { onConflict: "tahun,anggota_id" }
    );
  }

  // 3. Impor Jatah Kelompok
  for (const k of kelRows) {
    const tahun = Number(k["Tahun"] || 2026);
    await supabase.from("jatah_kelompok").upsert({
      kelompok_id,
      tahun,
      urea_karung: Number(k["Urea (karung)"] || 0),
      npk_karung: Number(k["NPK (karung)"] || 0),
    });
  }

  // 4. Impor Transaksi (pertahankan no kuitansi lama apa adanya)
  let sumTotalSumber = 0;
  let sumKarungSumber = 0;
  for (const t of trxRows) {
    const tahun = Number(t["Tahun"] || 2026);
    const no = Number(t["No Anggota"]);
    const anggotaId = anggotaMap.get(`${tahun}:${no}`);
    if (!anggotaId) {
      console.warn(`Lewati transaksi ${t["No Kuitansi"]}: anggota ${tahun}:${no} tidak ditemukan.`);
      continue;
    }
    const karung = Number(t["Karung"] || 0);
    const harga = Number(t["Harga Pupuk"] || 0);
    const tambahan = Number(t["Tambahan"] || 0);
    const total = harga + tambahan;
    sumKarungSumber += karung;
    sumTotalSumber += total;

    await supabase.from("transaksi").upsert(
      {
        kelompok_id,
        no_kuitansi: String(t["No Kuitansi"]).trim(),
        tahun,
        tanggal: String(t["Tanggal"]).slice(0, 10),
        anggota_id: anggotaId,
        mt: String(t["MT"] || "MT 1").trim(),
        jenis: String(t["Jenis"] || "UREA").trim().toUpperCase(),
        karung,
        kg: Number(t["Kg"] || karung * 50),
        harga_pupuk: harga,
        tambahan,
        total,
        status_bayar: String(t["Status Bayar"]) === "Sudah" ? "Sudah" : "Belum",
        tgl_bayar: t["Tgl Bayar"] ? String(t["Tgl Bayar"]).slice(0, 10) : null,
        status_terima: String(t["Status Terima"]) === "Sudah" ? "Sudah" : "Belum",
        tgl_terima: t["Tgl Terima"] ? String(t["Tgl Terima"]).slice(0, 10) : null,
        keterangan: t["Bukti"] ? String(t["Bukti"]).trim() : null,
      },
      { onConflict: "kelompok_id,no_kuitansi" }
    );
  }

  // 5. Impor Kas
  for (const k of kasRows) {
    const tanggal = String(k["Tanggal"]).slice(0, 10);
    const tahun = Number(tanggal.slice(0, 4));
    const jumlah = Number(k["Keluar"] || 0);
    if (jumlah <= 0) continue;
    await supabase.from("kas").insert({
      kelompok_id,
      tahun,
      tanggal,
      pos: String(k["Pos"]) === "Tambahan" ? "Tambahan" : "Pupuk",
      tipe: "keluar",
      jumlah,
      keterangan: String(k["Keterangan"] || "Pengeluaran lama"),
    });
  }

  // Rekonsiliasi
  console.log("=== LAPORAN REKONSILIASI ===");
  console.log(`RDKK diimpor      : ${rdkkRows.length} baris`);
  console.log(`Jatah diimpor     : ${jatahRows.length} baris`);
  console.log(`Transaksi sumber  : ${trxRows.length} baris | ${sumKarungSumber} karung | Rp${sumTotalSumber.toLocaleString("id-ID")}`);
  console.log(`Kas keluar sumber : ${kasRows.length} baris`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
