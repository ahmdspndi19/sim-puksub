import { IDENTITAS } from "@/lib/identitas";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MessageCircle, AlertTriangle } from "lucide-react";
import { requireOperasional } from "@/lib/auth";
import { getAnggotaRingkasList, getMusimList, getTransaksiList, resolveTahun } from "@/lib/data";
import { Badge, Card } from "@/components/ui/primitives";
import { buildWhatsAppUrl, formatRupiah, formatTanggal } from "@/lib/utils";

export default async function AnggotaDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tahun?: string }>;
}) {
  await requireOperasional();
  const { id } = await params;
  const sp = await searchParams;
  const musimList = await getMusimList();
  const tahun = await resolveTahun(sp.tahun, musimList);

  const [anggotaList, trxList] = await Promise.all([
    getAnggotaRingkasList(tahun),
    getTransaksiList(tahun),
  ]);

  const anggota = anggotaList.find((a) => a.id === id);
  if (!anggota) notFound();

  const riwayat = trxList.filter((t) => t.anggota_id === id);
  const aktifRiwayat = riwayat.filter((t) => !t.dibatalkan_pada);
  const tunggakan = aktifRiwayat
    .filter((t) => t.status_bayar !== "Sudah")
    .reduce((s, t) => s + Number(t.total), 0);

  const waUrl = buildWhatsAppUrl(
    anggota.no_hp,
    `Assalamu'alaikum ${anggota.nama}, info ${IDENTITAS.nama} ${tahun}:\nSisa jatah Urea: ${anggota.urea_sisa} karung\nSisa jatah NPK: ${anggota.npk_sisa} karung\n${
      tunggakan > 0 ? `Tunggakan belum dibayar: ${formatRupiah(tunggakan)}` : "Tidak ada tunggakan."
    }`
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={`/anggota?tahun=${tahun}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1f4d2e] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Anggota
        </Link>
        {waUrl && (
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#166534] px-4 text-sm font-medium text-white hover:bg-[#14532d]"
          >
            <MessageCircle className="h-4 w-4" />
            Kirim Pengingat WA
          </a>
        )}
      </div>

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#1d2a1a]">
              {anggota.no_anggota}. {anggota.nama}
            </h1>
            <p className="font-mono text-sm text-[#5b6b56]">NIK: {anggota.nik_tampil}</p>
            <p className="text-sm text-[#5b6b56]">
              HP: {anggota.no_hp || "-"} · Alamat: {anggota.alamat || "-"} · Luas:{" "}
              {anggota.luas_ha} Ha
            </p>
          </div>
          <Badge variant={anggota.aktif ? "success" : "default"}>
            {anggota.aktif ? "Aktif" : "Nonaktif"}
          </Badge>
        </div>

        {anggota.perlu_cek_jatah && (
          <div className="mt-3 flex items-center gap-2 rounded-lg bg-[#fef3c7] p-3 text-sm text-[#92400e]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{anggota.catatan_cek || "Jatah perlu dikonfirmasi ke catatan asli."}</span>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Card>
          <div className="text-xs text-[#5b6b56]">UREA (Jatah / Tebus / Sisa)</div>
          <div className="mt-1 text-xl font-bold text-[#1f4d2e]">
            {anggota.urea_jatah} / {anggota.urea_ditebus} / {anggota.urea_sisa} krg
          </div>
        </Card>
        <Card>
          <div className="text-xs text-[#5b6b56]">NPK (Jatah / Tebus / Sisa)</div>
          <div className="mt-1 text-xl font-bold text-[#1f4d2e]">
            {anggota.npk_jatah} / {anggota.npk_ditebus} / {anggota.npk_sisa} krg
          </div>
        </Card>
        <Card className="col-span-2 lg:col-span-1">
          <div className="text-xs text-[#5b6b56]">Tunggakan Belum Dibayar</div>
          <div className={`mt-1 text-xl font-bold ${tunggakan > 0 ? "text-[#a12622]" : "text-[#166534]"}`}>
            {formatRupiah(tunggakan)}
          </div>
        </Card>
      </div>

      {/* Rincian RDKK per MT */}
      <Card>
        <h2 className="mb-3 text-base font-bold">Rincian Kebutuhan RDKK ({tahun})</h2>
        <div data-tabel tabIndex={0} role="region" aria-label="Tabel data" className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#e8ede5] text-left text-[#5b6b56]">
                <th className="py-2 pr-3">Jenis</th>
                <th className="py-2 pr-3 text-right">MT 1 (kg)</th>
                <th className="py-2 pr-3 text-right">MT 2 (kg)</th>
                <th className="py-2 pr-3 text-right">MT 3 (kg)</th>
                <th className="py-2 text-right">Total (kg)</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-[#eef2ea]">
                <td className="py-2 pr-3 font-semibold">UREA</td>
                <td className="py-2 pr-3 text-right">{anggota.urea_mt1_kg}</td>
                <td className="py-2 pr-3 text-right">{anggota.urea_mt2_kg}</td>
                <td className="py-2 pr-3 text-right">{anggota.urea_mt3_kg}</td>
                <td className="py-2 text-right font-bold">
                  {anggota.urea_mt1_kg + anggota.urea_mt2_kg + anggota.urea_mt3_kg}
                </td>
              </tr>
              <tr>
                <td className="py-2 pr-3 font-semibold">NPK</td>
                <td className="py-2 pr-3 text-right">{anggota.npk_mt1_kg}</td>
                <td className="py-2 pr-3 text-right">{anggota.npk_mt2_kg}</td>
                <td className="py-2 pr-3 text-right">{anggota.npk_mt3_kg}</td>
                <td className="py-2 text-right font-bold">
                  {anggota.npk_mt1_kg + anggota.npk_mt2_kg + anggota.npk_mt3_kg}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>

      {/* Riwayat Tebus */}
      <Card>
        <h2 className="mb-3 text-base font-bold">Riwayat Penebusan ({riwayat.length})</h2>
        {riwayat.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#5b6b56]">Belum ada riwayat penebusan.</p>
        ) : (
          <div className="space-y-2">
            {riwayat.map((t) => (
              <Link
                key={t.id}
                href={`/transaksi/${t.id}?tahun=${tahun}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e8ede5] p-3 hover:bg-[#f9faf8]"
              >
                <div>
                  <div className="font-bold text-[#1f4d2e]">{t.no_kuitansi}</div>
                  <div className="text-xs text-[#5b6b56]">
                    {formatTanggal(t.tanggal)} · {t.mt} · {t.karung} karung {t.jenis}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{formatRupiah(t.total)}</span>
                  {t.dibatalkan_pada ? (
                    <Badge variant="danger">Dibatalkan</Badge>
                  ) : t.status_terima === "Sudah" ? (
                    <Badge variant="success">Selesai</Badge>
                  ) : t.status_bayar === "Sudah" ? (
                    <Badge variant="warning">Belum Terima</Badge>
                  ) : (
                    <Badge variant="danger">Belum Bayar</Badge>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
