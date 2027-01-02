import { requireOperasional } from "@/lib/auth";
import { getMusimList, getStokSummary, resolveTahun } from "@/lib/data";
import { StokClient } from "@/components/stok-client";

export default async function StokPage({
  searchParams,
}: {
  searchParams: Promise<{ tahun?: string }>;
}) {
  const { profile } = await requireOperasional();
  const params = await searchParams;
  const musimList = await getMusimList();
  const tahun = await resolveTahun(params.tahun, musimList);
  const musim = musimList.find((m) => m.tahun === tahun);
  const stok = await getStokSummary(tahun);

  return (
    <StokClient
      tahun={tahun}
      role={profile.peran}
      terkunci={musim?.terkunci ?? false}
      masukList={stok.masukList}
      ringkasan={stok.ringkasan}
    />
  );
}
