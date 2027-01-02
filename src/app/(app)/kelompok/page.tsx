import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { KelompokClient } from "@/components/kelompok-client";
import type { Kelompok } from "@/lib/types";

export default async function KelompokPage() {
  const { profile } = await requireUser(["admin"]);
  if (!profile.super_admin) redirect("/");

  const supabase = await createClient();
  const { data } = await supabase.from("kelompok").select("id, nama, desa").order("nama");

  return <KelompokClient aktifId={profile.kelompok_id} daftar={(data ?? []) as Kelompok[]} />;
}
