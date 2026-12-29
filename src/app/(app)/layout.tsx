import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { getMusimList } from "@/lib/data";
import { AppShell } from "@/components/app-shell";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile } = await requireUser();
  const musimList = await getMusimList();
  const defaultTahun = musimList.find((m) => m.aktif)?.tahun ?? musimList[0]?.tahun ?? 2026;

  return (
    <Suspense fallback={<div className="p-6 text-sm text-[#5b6b56]">Memuat...</div>}>
      <AppShell profile={profile} musimList={musimList} selectedTahun={defaultTahun}>
        {children}
      </AppShell>
    </Suspense>
  );
}
