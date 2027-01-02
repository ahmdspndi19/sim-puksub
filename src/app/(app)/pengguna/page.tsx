import { requireUser } from "@/lib/auth";
import { listPengguna } from "@/lib/pengguna";
import { PenggunaClient } from "@/components/pengguna-client";
import type { Profile } from "@/lib/types";

export default async function PenggunaPage() {
  const { userId, profile } = await requireUser(["admin"]);
  const { data } = await listPengguna(profile);

  return (
    <PenggunaClient
      currentUserId={userId}
      initialUsers={(data ?? []) as Profile[]}
    />
  );
}
