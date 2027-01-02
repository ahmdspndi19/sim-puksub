import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { TransaksiDetailClient } from "@/components/transaksi-detail-client";
import type { TransaksiDetail } from "@/lib/types";

export default async function TransaksiDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { profile } = await requireUser();
  const { id } = await params;
  const supabase = await createClient();

  const { data } = await supabase
    .from("v_transaksi_detail")
    .select("*")
    .eq("id", id)
    .single();

  if (!data) notFound();

  const trx = data as TransaksiDetail;
  return <TransaksiDetailClient trx={trx} tahun={trx.tahun} namaKelompok={profile.kelompok?.nama ?? "Kelompok Tani"} />;
}
