import { requireOperasional } from "@/lib/auth";
import {
  getAnggotaRingkasList,
  getMusimList,
  getPengaturan,
  getTransaksiList,
  resolveTahun,
} from "@/lib/data";
import { PenebusanClient } from "@/components/penebusan-client";

export default async function PenebusanPage({
  searchParams,
}: {
  searchParams: Promise<{ tahun?: string }>;
}) {
  const { profile } = await requireOperasional();
  const params = await searchParams;
  const musimList = await getMusimList();
  const tahun = await resolveTahun(params.tahun, musimList);
  const musim = musimList.find((m) => m.tahun === tahun);

  const [pengaturan, anggota, transaksi] = await Promise.all([
    getPengaturan(tahun),
    getAnggotaRingkasList(tahun),
    getTransaksiList(tahun),
  ]);

  return (
    <PenebusanClient
      tahun={tahun}
      role={profile.peran}
      terkunci={musim?.terkunci ?? false}
      pengaturan={pengaturan}
      anggota={anggota}
      transaksi={transaksi}
    />
  );
}
