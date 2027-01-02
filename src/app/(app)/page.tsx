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
import { canPerform } from "@/lib/types";

export default async function BerandaPage({
  searchParams,
}: {
  searchParams: Promise<{ tahun?: string }>;
}) {
  const { profile } = await requireUser();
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
      peran={profile.peran}
      bolehOperasional={canPerform(profile.peran, "operasional")}
      anggota={anggota}
      transaksi={transaksi}
      jatahKelompok={jatahKelompok}
      stok={stok.ringkasan}
    />
  );
}
