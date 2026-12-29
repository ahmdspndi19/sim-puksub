import { createClient } from "@/lib/supabase/server";
import { cache } from "react";
import type {
  AnggotaRingkas,
  Musim,
  Pengaturan,
  TransaksiDetail,
  KasItem,
  StokMasukItem,
} from "@/lib/types";

export const getMusimList = cache(async (): Promise<Musim[]> => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("musim")
    .select("tahun, aktif, terkunci")
    .order("tahun", { ascending: false });

  if (!data || data.length === 0) {
    return [{ tahun: 2026, aktif: true, terkunci: false }];
  }
  return data as Musim[];
});

export async function resolveTahun(
  searchParamTahun: string | string[] | undefined,
  musimList: Musim[]
): Promise<number> {
  const raw = Array.isArray(searchParamTahun) ? searchParamTahun[0] : searchParamTahun;
  const parsed = raw ? Number(raw) : NaN;
  if (Number.isInteger(parsed) && musimList.some((m) => m.tahun === parsed)) {
    return parsed;
  }
  const aktif = musimList.find((m) => m.aktif);
  return aktif ? aktif.tahun : musimList[0]?.tahun ?? 2026;
}

export async function getPengaturan(tahun: number): Promise<Pengaturan> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("pengaturan")
    .select("*")
    .eq("tahun", tahun)
    .single();

  if (data) return data as Pengaturan;
  return {
    tahun,
    kg_per_karung: 50,
    het_urea: 90000,
    het_npk: 92000,
    tambahan: 20000,
    min_karung: 1,
    maks_karung_per_hari: 5,
  };
}

export async function getJatahKelompok(tahun: number): Promise<{ urea_karung: number; npk_karung: number } | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("jatah_kelompok")
    .select("urea_karung, npk_karung")
    .eq("tahun", tahun)
    .single();
  return data ?? null;
}

export async function getTransaksiList(tahun: number): Promise<TransaksiDetail[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("v_transaksi_detail")
    .select("*")
    .eq("tahun", tahun)
    .order("created_at", { ascending: false });
  return (data ?? []) as TransaksiDetail[];
}

export async function getAnggotaRingkasList(tahun: number): Promise<AnggotaRingkas[]> {
  const supabase = await createClient();
  const [pengaturan, rdkkRes, anggotaRes, jatahRes, trxRes] = await Promise.all([
    getPengaturan(tahun),
    supabase.from("rdkk").select("*").eq("tahun", tahun).order("no_anggota", { ascending: true }),
    supabase.from("v_anggota_safe").select("*"),
    supabase.from("jatah_anggota").select("*").eq("tahun", tahun),
    supabase
      .from("transaksi")
      .select("anggota_id, jenis, karung, dibatalkan_pada")
      .eq("tahun", tahun)
      .is("dibatalkan_pada", null),
  ]);

  const anggotaMap = new Map((anggotaRes.data ?? []).map((a) => [a.id, a]));
  const jatahMap = new Map((jatahRes.data ?? []).map((j) => [j.anggota_id, j]));

  const pakaiMap = new Map<string, { UREA: number; NPK: number }>();
  for (const t of trxRes.data ?? []) {
    const cur = pakaiMap.get(t.anggota_id) ?? { UREA: 0, NPK: 0 };
    if (t.jenis === "UREA") cur.UREA += t.karung;
    else cur.NPK += t.karung;
    pakaiMap.set(t.anggota_id, cur);
  }

  return (rdkkRes.data ?? []).map((r) => {
    const a = anggotaMap.get(r.anggota_id);
    const j = jatahMap.get(r.anggota_id);
    const p = pakaiMap.get(r.anggota_id) ?? { UREA: 0, NPK: 0 };
    const totalUreaKg = (r.urea_mt1_kg ?? 0) + (r.urea_mt2_kg ?? 0) + (r.urea_mt3_kg ?? 0);
    const totalNpkKg = (r.npk_mt1_kg ?? 0) + (r.npk_mt2_kg ?? 0) + (r.npk_mt3_kg ?? 0);
    const ureaJatah = j ? j.urea_karung : Math.floor(totalUreaKg / (pengaturan.kg_per_karung || 50));
    const npkJatah = j ? j.npk_karung : Math.floor(totalNpkKg / (pengaturan.kg_per_karung || 50));

    return {
      id: r.anggota_id,
      no_anggota: r.no_anggota,
      nik_tampil: a?.nik_tampil ?? "****",
      nama: a?.nama ?? "(Tanpa nama)",
      no_hp: a?.no_hp ?? null,
      alamat: a?.alamat ?? null,
      aktif: a?.aktif ?? true,
      perlu_cek_jatah: a?.perlu_cek_jatah ?? false,
      catatan_cek: a?.catatan_cek ?? null,
      luas_ha: Number(r.luas_ha ?? 0),
      urea_jatah: ureaJatah,
      urea_ditebus: p.UREA,
      urea_sisa: ureaJatah - p.UREA,
      npk_jatah: npkJatah,
      npk_ditebus: p.NPK,
      npk_sisa: npkJatah - p.NPK,
      urea_mt1_kg: r.urea_mt1_kg ?? 0,
      urea_mt2_kg: r.urea_mt2_kg ?? 0,
      urea_mt3_kg: r.urea_mt3_kg ?? 0,
      npk_mt1_kg: r.npk_mt1_kg ?? 0,
      npk_mt2_kg: r.npk_mt2_kg ?? 0,
      npk_mt3_kg: r.npk_mt3_kg ?? 0,
    };
  });
}

export async function getBukuKas(tahun: number): Promise<{
  items: KasItem[];
  ringkasan: {
    Pupuk: { masuk: number; keluar: number; saldo: number };
    Tambahan: { masuk: number; keluar: number; saldo: number };
  };
}> {
  const supabase = await createClient();
  const [trxRes, kasRes] = await Promise.all([
    supabase
      .from("v_transaksi_detail")
      .select("id, no_kuitansi, tahun, tanggal, tgl_bayar, anggota_nama, jenis, karung, harga_pupuk, tambahan")
      .eq("tahun", tahun)
      .eq("status_bayar", "Sudah")
      .is("dibatalkan_pada", null),
    supabase
      .from("kas")
      .select("*")
      .eq("tahun", tahun)
      .is("dibatalkan_pada", null)
      .is("transaksi_id", null),
  ]);

  const items: KasItem[] = [];
  const ringkasan = {
    Pupuk: { masuk: 0, keluar: 0, saldo: 0 },
    Tambahan: { masuk: 0, keluar: 0, saldo: 0 },
  };

  for (const t of trxRes.data ?? []) {
    const tgl = t.tgl_bayar || t.tanggal;
    if (Number(t.harga_pupuk) > 0) {
      items.push({
        id: `trx-p-${t.id}`,
        tahun,
        tanggal: tgl,
        pos: "Pupuk",
        tipe: "masuk",
        jumlah: Number(t.harga_pupuk),
        keterangan: `Pembayaran ${t.no_kuitansi} - ${t.anggota_nama} (${t.karung} karung ${t.jenis})`,
        sumber: "transaksi",
        no_kuitansi: t.no_kuitansi,
      });
      ringkasan.Pupuk.masuk += Number(t.harga_pupuk);
    }
    if (Number(t.tambahan) > 0) {
      items.push({
        id: `trx-t-${t.id}`,
        tahun,
        tanggal: tgl,
        pos: "Tambahan",
        tipe: "masuk",
        jumlah: Number(t.tambahan),
        keterangan: `Tambahan kelompok ${t.no_kuitansi} - ${t.anggota_nama}`,
        sumber: "transaksi",
        no_kuitansi: t.no_kuitansi,
      });
      ringkasan.Tambahan.masuk += Number(t.tambahan);
    }
  }

  for (const k of kasRes.data ?? []) {
    const pos = k.pos as "Pupuk" | "Tambahan";
    const tipe = k.tipe as "masuk" | "keluar" | "saldo_awal";
    const jumlah = Number(k.jumlah);
    items.push({
      id: k.id,
      tahun,
      tanggal: k.tanggal,
      pos,
      tipe,
      jumlah,
      keterangan: k.keterangan,
      sumber: "manual",
    });
    if (tipe === "keluar") ringkasan[pos].keluar += jumlah;
    else ringkasan[pos].masuk += jumlah;
  }

  ringkasan.Pupuk.saldo = ringkasan.Pupuk.masuk - ringkasan.Pupuk.keluar;
  ringkasan.Tambahan.saldo = ringkasan.Tambahan.masuk - ringkasan.Tambahan.keluar;

  items.sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.id.localeCompare(b.id));

  return { items, ringkasan };
}

export async function getStokSummary(tahun: number): Promise<{
  masukList: StokMasukItem[];
  ringkasan: {
    UREA: { masuk: number; diserahkan: number; tersedia: number };
    NPK: { masuk: number; diserahkan: number; tersedia: number };
  };
}> {
  const supabase = await createClient();
  const [masukRes, trxRes] = await Promise.all([
    supabase
      .from("stok_masuk")
      .select("*")
      .eq("tahun", tahun)
      .order("tanggal", { ascending: false }),
    supabase
      .from("transaksi")
      .select("jenis, karung")
      .eq("tahun", tahun)
      .eq("status_terima", "Sudah")
      .is("dibatalkan_pada", null),
  ]);

  const masukList = (masukRes.data ?? []) as StokMasukItem[];
  const ringkasan = {
    UREA: { masuk: 0, diserahkan: 0, tersedia: 0 },
    NPK: { masuk: 0, diserahkan: 0, tersedia: 0 },
  };

  for (const m of masukList) {
    ringkasan[m.jenis].masuk += m.karung;
  }
  for (const t of trxRes.data ?? []) {
    const j = t.jenis as "UREA" | "NPK";
    ringkasan[j].diserahkan += t.karung;
  }
  ringkasan.UREA.tersedia = ringkasan.UREA.masuk - ringkasan.UREA.diserahkan;
  ringkasan.NPK.tersedia = ringkasan.NPK.masuk - ringkasan.NPK.diserahkan;

  return { masukList, ringkasan };
}
