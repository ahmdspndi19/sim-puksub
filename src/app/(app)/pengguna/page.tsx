import { requireUser } from "@/lib/auth";
import { kelompokTujuan, listPengguna } from "@/lib/pengguna";
import { createClient } from "@/lib/supabase/server";
import { PenggunaClient } from "@/components/pengguna-client";
import type { Kelompok, Profile } from "@/lib/types";

export default async function PenggunaPage({
  searchParams,
}: {
  searchParams: Promise<{ kelompok?: string }>;
}) {
  const { userId, profile } = await requireUser(["admin"]);
  const { kelompok } = await searchParams;

  // Daftar kelompok hanya untuk super admin
  let kelompokList: Kelompok[] = [];
  if (profile.super_admin) {
    const supabase = await createClient();
    const { data } = await supabase.from("kelompok").select("id, nama, desa, aktif").order("nama");
    kelompokList = (data ?? []) as Kelompok[];
  }

  // ID yang tidak dikenal di URL kembali ke kelompok yang sedang dibuka
  const dipilih = kelompokList.find((k) => k.id === kelompok)?.id;
  const kelompokId = kelompokTujuan(profile, dipilih);
  const { data } = await listPengguna(profile, kelompokId);

  return (
    <PenggunaClient
      key={kelompokId}
      currentUserId={userId}
      initialUsers={(data ?? []) as Profile[]}
      kelompokId={kelompokId}
      kelompokList={kelompokList}
    />
  );
}
