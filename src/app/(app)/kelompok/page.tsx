import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { KelompokClient, type Pengurus } from "@/components/kelompok-client";
import type { Kelompok } from "@/lib/types";

export default async function KelompokPage() {
  const { profile } = await requireUser(["admin"]);
  if (!profile.super_admin) redirect("/");

  const supabase = await createClient();
  const [{ data }, { data: pengurus }] = await Promise.all([
    supabase.from("kelompok").select("id, nama, desa, aktif").order("nama"),
    // Lintas kelompok: hanya lewat server, halaman ini sudah dibatasi untuk super admin
    createAdminClient()
      .from("profiles")
      .select("kelompok_id, nama, peran")
      .in("peran", ["ketua", "sekretaris"])
      .eq("aktif", true),
  ]);

  return (
    <KelompokClient
      aktifId={profile.kelompok_id}
      daftar={(data ?? []) as Kelompok[]}
      pengurus={(pengurus ?? []) as Pengurus[]}
    />
  );
}
