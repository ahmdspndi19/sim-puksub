import { createClient } from "@/lib/supabase/server";
import { canPerform, type PERMISSIONS, type Profile, type UserRole } from "@/lib/types";
import { redirect } from "next/navigation";
import { cache } from "react";

// cache(): layout dan page dalam satu request berbagi hasil yang sama
export const getCurrentUser = cache(async (): Promise<{ userId: string; profile: Profile } | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims.sub;

  if (!userId) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select(
      "id, username, nama, peran, aktif, wajib_ganti_password, created_at, kelompok_id, super_admin, kelompok:kelompok(id, nama, desa, aktif)"
    )
    .eq("id", userId)
    .single();

  if (!profile || !profile.aktif) return null;

  // Kelompok nonaktif disembunyikan RLS (kelompok = null); super admin tetap boleh masuk
  const kelompok = profile.kelompok as unknown as Profile["kelompok"];
  if (!profile.super_admin && !kelompok?.aktif) return null;

  return {
    userId,
    profile: profile as unknown as Profile,
  };
});

export async function requireUser(allowedRoles?: UserRole[]): Promise<{ userId: string; profile: Profile }> {
  const current = await getCurrentUser();
  if (!current) {
    // "nonaktif" mencegah proxy memantulkan sesi yang masih ada kembali ke beranda
    redirect("/login?nonaktif=1");
  }
  if (allowedRoles && !allowedRoles.includes(current.profile.peran)) {
    throw new Error("Anda tidak memiliki hak akses untuk melakukan tindakan ini.");
  }
  return current;
}

export async function requirePermission(action: keyof typeof PERMISSIONS) {
  const current = await requireUser();
  if (!canPerform(current.profile.peran, action)) {
    throw new Error("Anda tidak memiliki hak akses untuk aksi ini.");
  }
  return current;
}

/** Halaman operasional: peran tanpa akses (viewer) dikembalikan ke beranda. */
export async function requireOperasional() {
  const current = await requireUser();
  if (!canPerform(current.profile.peran, "operasional")) redirect("/");
  return current;
}
