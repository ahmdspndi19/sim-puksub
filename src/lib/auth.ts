import { createClient } from "@/lib/supabase/server";
import { canPerform, type PERMISSIONS, type Profile, type UserRole } from "@/lib/types";
import { redirect } from "next/navigation";

export async function getCurrentUser(): Promise<{ userId: string; profile: Profile } | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, username, nama, peran, aktif, wajib_ganti_password, created_at")
    .eq("id", user.id)
    .single();

  if (!profile || !profile.aktif) return null;

  return {
    userId: user.id,
    profile: profile as Profile,
  };
}

export async function requireUser(allowedRoles?: UserRole[]): Promise<{ userId: string; profile: Profile }> {
  const current = await getCurrentUser();
  if (!current) {
    redirect("/login");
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
