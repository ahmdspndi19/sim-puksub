import { requireUser } from "@/lib/auth";
import {
  getAnggotaRingkasList,
  getBukuKas,
  getMusimList,
  getStokSummary,
  getTransaksiList,
  resolveTahun,
} from "@/lib/data";
import { LaporanClient } from "@/components/laporan-client";

export default async function LaporanPage({
  searchParams,
}: {
  searchParams: Promise<{ tahun?: string; tab?: string }>;
}) {
  await requireUser();
  const params = await searchParams;
  const musimList = await getMusimList();
  const tahun = await resolveTahun(params.tahun, musimList);

  const [anggota, transaksi, kas, stok] = await Promise.all([
    getAnggotaRingkasList(tahun),
    getTransaksiList(tahun),
    getBukuKas(tahun),
    getStokSummary(tahun),
  ]);

  return (
    <LaporanClient
      tahun={tahun}
      tabAwal={params.tab === "status" ? "status" : undefined}
      anggota={anggota}
      transaksi={transaksi}
      kasItems={kas.items}
      stokMasuk={stok.masukList}
      stokRingkasan={stok.ringkasan}
    />
  );
}
