import { requireUser } from "@/lib/auth";
import {
  getAnggotaRingkasList,
  getJatahKelompok,
  getMusimList,
  getStokSummary,
  getTransaksiList,
  resolveTahun,
} from "@/lib/data";
import { BerandaClient } from "@/components/beranda-client";

export default async function BerandaPage({
  searchParams,
}: {
  searchParams: Promise<{ tahun?: string }>;
}) {
  await requireUser();
  const params = await searchParams;
  const musimList = await getMusimList();
  const tahun = await resolveTahun(params.tahun, musimList);

  const [anggota, transaksi, jatahKelompok, stok] = await Promise.all([
    getAnggotaRingkasList(tahun),
    getTransaksiList(tahun),
    getJatahKelompok(tahun),
    getStokSummary(tahun),
  ]);

  return (
    <BerandaClient
      tahun={tahun}
      anggota={anggota}
      transaksi={transaksi}
      jatahKelompok={jatahKelompok}
      stok={stok.ringkasan}
    />
  );
}
