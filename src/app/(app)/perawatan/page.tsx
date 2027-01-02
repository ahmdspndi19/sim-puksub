import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getMusimList, resolveTahun } from "@/lib/data";
import { PerawatanClient } from "@/components/perawatan-client";
import type { BackupLogItem } from "@/lib/types";

export default async function PerawatanPage({
  searchParams,
}: {
  searchParams: Promise<{ tahun?: string }>;
}) {
  const { profile } = await requireUser(["admin"]);
  const params = await searchParams;
  const musimList = await getMusimList();
  const tahun = await resolveTahun(params.tahun, musimList);
  const admin = createAdminClient();
  const { data } = await admin
    .from("backup_log")
    .select("*")
    .eq("kelompok_id", profile.kelompok_id)
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <PerawatanClient
      tahun={tahun}
      initialBackups={(data ?? []) as BackupLogItem[]}
    />
  );
}
