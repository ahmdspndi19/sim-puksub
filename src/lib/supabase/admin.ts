import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Admin client menggunakan SERVICE_ROLE_KEY.
 * HANYA boleh diimpor dan digunakan di server (Route Handlers / Server Actions / scripts).
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("Variabel environment Supabase server belum lengkap.");
  }
  return createSupabaseClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
