import type { SupabaseClient } from "@supabase/supabase-js";

/** Foto disimpan per kelompok: <kelompok_id>/<tahun>/<kuitansi>-<waktu>.jpg */
export async function buatPathFoto(supabase: SupabaseClient, tahun: number, noKuitansi: string) {
  const { data, error } = await supabase.rpc("current_kelompok_id");
  if (error || !data) throw new Error("Kelompok pengguna tidak ditemukan.");
  return `${data}/${tahun}/${noKuitansi}-${Date.now()}.jpg`;
}
