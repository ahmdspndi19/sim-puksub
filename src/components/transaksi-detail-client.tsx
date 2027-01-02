"use client";

import { IDENTITAS } from "@/lib/identitas";
import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Printer, MessageCircle, Image as ImageIcon } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { buildWhatsAppUrl, formatRupiah, formatTanggal } from "@/lib/utils";
import type { TransaksiDetail } from "@/lib/types";

export function TransaksiDetailClient({
  trx,
  tahun,
  namaKelompok,
}: {
  trx: TransaksiDetail;
  tahun: number;
  namaKelompok: string;
}) {
  const [fotoUrl, setFotoUrl] = React.useState<string | null>(null);
  const [fotoErr, setFotoErr] = React.useState("");

  React.useEffect(() => {
    if (!trx.foto_path) return;
    fetch(`/api/foto/signed-url?path=${encodeURIComponent(trx.foto_path)}`)
      .then((r) => r.json())
      .then((json) => {
        if (json.url) setFotoUrl(json.url);
        else setFotoErr("Foto tidak dapat dimuat.");
      })
      .catch(() => setFotoErr("Foto tidak dapat dimuat."));
  }, [trx.foto_path]);

  const waUrl = buildWhatsAppUrl(
    trx.anggota_no_hp,
    `Assalamu'alaikum ${trx.anggota_nama}, berikut bukti transaksi pupuk subsidi:\nNo Kuitansi: ${trx.no_kuitansi}\nTanggal: ${formatTanggal(trx.tanggal)}\nPupuk: ${trx.karung} karung ${trx.jenis} (${trx.kg} kg)\nTotal: ${formatRupiah(trx.total)}\nStatus Bayar: ${trx.status_bayar}\nStatus Terima: ${trx.status_terima}`
  );

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <Link
          href={`/penebusan?tahun=${tahun}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1f4d2e] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Penebusan
        </Link>
        <div className="flex gap-2">
          {waUrl && (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#166534] px-4 text-sm font-medium text-white hover:bg-[#14532d]"
            >
              <MessageCircle className="h-4 w-4" />
              Kirim WA
            </a>
          )}
          <Button onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Cetak Bukti Bayar
          </Button>
        </div>
      </div>

      {/* Bukti Bayar (tampil rapi saat dicetak) */}
      <Card className="p-6">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-2 border-b border-[#dfe5dc] pb-4">
          <div>
            <h1 className="text-xl font-bold text-[#1f4d2e]">
              Bukti Bayar Pupuk Subsidi
            </h1>
            <p className="text-sm text-[#5b6b56]">{namaKelompok}, {IDENTITAS.nama}</p>
          </div>
          <div className="text-right">
            <div className="text-lg font-bold">{trx.no_kuitansi}</div>
            <div className="text-sm text-[#5b6b56]">{formatTanggal(trx.tanggal)}</div>
          </div>
        </div>

        {trx.dibatalkan_pada && (
          <div className="mb-4 rounded-lg bg-[#fee2e2] p-3 text-sm text-[#991b1b]">
            <strong>TRANSAKSI DIBATALKAN</strong> pada {formatTanggal(trx.dibatalkan_pada)} oleh{" "}
            {trx.dibatalkan_oleh_nama || "-"}.
            <br />
            Alasan: {trx.alasan_batal}
          </div>
        )}

        <table className="w-full text-sm">
          <tbody>
            {[
              ["No Kuitansi", trx.no_kuitansi],
              ["Tanggal Penebusan", formatTanggal(trx.tanggal)],
              ["Nama Anggota", trx.anggota_nama],
              ["NIK", trx.anggota_nik],
              ["Musim Tanam", trx.mt],
              ["Jenis Pupuk", trx.jenis],
              ["Jumlah", `${trx.karung} karung (${trx.kg} kg)`],
              ["Harga Pupuk (HET)", formatRupiah(trx.harga_pupuk)],
              ["Tambahan Kelompok", formatRupiah(trx.tambahan)],
              ["Total Bayar", formatRupiah(trx.total)],
              [
                "Status Pembayaran",
                trx.status_bayar === "Sudah"
                  ? `Sudah (${formatTanggal(trx.tgl_bayar)})`
                  : "Belum",
              ],
              [
                "Status Serah Terima",
                trx.status_terima === "Sudah"
                  ? `Sudah (${formatTanggal(trx.tgl_terima)})`
                  : "Belum",
              ],
              ["Keterangan", trx.keterangan || "-"],
              ["Dicatat Oleh", trx.dibuat_oleh_nama || "-"],
            ].map(([label, val]) => (
              <tr key={label} className="border-b border-[#eef2ea]">
                <td className="w-44 py-2.5 text-[#5b6b56]">{label}</td>
                <td className="py-2.5 font-semibold text-[#1d2a1a]">{val}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-10 grid grid-cols-2 gap-8 pt-6 text-center text-sm">
          <div>
            <p className="mb-14 text-[#5b6b56]">Pembayar / Penerima,</p>
            <p className="border-t border-[#1d2a1a] pt-1 font-semibold">
              {trx.anggota_nama}
            </p>
          </div>
          <div>
            <p className="mb-14 text-[#5b6b56]">Admin / Pengurus,</p>
            <p className="border-t border-[#1d2a1a] pt-1 font-semibold">
              {trx.dibuat_oleh_nama || "________________"}
            </p>
          </div>
        </div>
      </Card>

      {/* Foto Serah Terima */}
      {trx.foto_path && (
        <Card className="no-print">
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold">
            <ImageIcon className="h-4 w-4 text-[#1f4d2e]" />
            Foto Bukti Serah Terima
          </h2>
          {fotoErr ? (
            <p className="text-sm text-[#a12622]">{fotoErr}</p>
          ) : fotoUrl ? (
            <img
              src={fotoUrl}
              alt={`Foto serah terima ${trx.no_kuitansi}`}
              className="max-h-96 rounded-lg border border-[#dfe5dc] object-contain"
            />
          ) : (
            <p className="text-sm text-[#5b6b56]">Memuat foto...</p>
          )}
        </Card>
      )}

      <div className="no-print flex flex-wrap gap-2">
        <Badge variant={trx.status_bayar === "Sudah" ? "success" : "warning"}>
          Bayar: {trx.status_bayar}
        </Badge>
        <Badge variant={trx.status_terima === "Sudah" ? "success" : "default"}>
          Terima: {trx.status_terima}
        </Badge>
      </div>
    </div>
  );
}
