import { requireUser } from "@/lib/auth";
import { getMusimList, getPengaturan, resolveTahun } from "@/lib/data";
import { PengaturanClient } from "@/components/pengaturan-client";

export default async function PengaturanPage({
  searchParams,
}: {
  searchParams: Promise<{ tahun?: string }>;
}) {
  await requireUser(["admin"]);
  const params = await searchParams;
  const musimList = await getMusimList();
  const tahun = await resolveTahun(params.tahun, musimList);
  const pengaturan = await getPengaturan(tahun);

  return (
    <PengaturanClient
      tahun={tahun}
      pengaturan={pengaturan}
      musimList={musimList}
    />
  );
}
