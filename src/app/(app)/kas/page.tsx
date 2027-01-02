import { requireOperasional } from "@/lib/auth";
import { getBukuKas, getMusimList, resolveTahun } from "@/lib/data";
import { KasClient } from "@/components/kas-client";

export default async function KasPage({
  searchParams,
}: {
  searchParams: Promise<{ tahun?: string }>;
}) {
  const { profile } = await requireOperasional();
  const params = await searchParams;
  const musimList = await getMusimList();
  const tahun = await resolveTahun(params.tahun, musimList);
  const musim = musimList.find((m) => m.tahun === tahun);
  const kas = await getBukuKas(tahun);

  return (
    <KasClient
      tahun={tahun}
      role={profile.peran}
      terkunci={musim?.terkunci ?? false}
      items={kas.items}
      ringkasan={kas.ringkasan}
    />
  );
}
