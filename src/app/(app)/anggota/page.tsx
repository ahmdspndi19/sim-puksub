import { requireOperasional } from "@/lib/auth";
import {
  getAnggotaRingkasList,
  getJatahKelompok,
  getMusimList,
  resolveTahun,
} from "@/lib/data";
import { AnggotaClient } from "@/components/anggota-client";

export default async function AnggotaPage({
  searchParams,
}: {
  searchParams: Promise<{ tahun?: string }>;
}) {
  const { profile } = await requireOperasional();
  const params = await searchParams;
  const musimList = await getMusimList();
  const tahun = await resolveTahun(params.tahun, musimList);
  const musim = musimList.find((m) => m.tahun === tahun);

  const [anggota, jatahKelompok] = await Promise.all([
    getAnggotaRingkasList(tahun),
    getJatahKelompok(tahun),
  ]);

  return (
    <AnggotaClient
      tahun={tahun}
      role={profile.peran}
      terkunci={musim?.terkunci ?? false}
      anggota={anggota}
      jatahKelompok={jatahKelompok}
    />
  );
}
