import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { PenggunaClient } from "@/components/pengguna-client";
import type { Profile } from "@/lib/types";

export default async function PenggunaPage() {
  const { userId } = await requireUser(["admin"]);
  const admin = createAdminClient();
  const { data } = await admin
    .from("profiles")
    .select("id, username, nama, peran, aktif, wajib_ganti_password, created_at")
    .order("username", { ascending: true });

  return (
    <PenggunaClient
      currentUserId={userId}
      initialUsers={(data ?? []) as Profile[]}
    />
  );
}
