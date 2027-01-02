"use client";

import * as React from "react";
import { Download, Printer } from "lucide-react";
import { downloadExcelBrowser } from "@/lib/excel";
import { formatRupiah, formatTanggal } from "@/lib/utils";
import type { AnggotaRingkas, KasItem, StokMasukItem, TransaksiDetail } from "@/lib/types";
import { Button, Card, Input, Label } from "@/components/ui/primitives";
import { RingkasanStatusAnggota } from "@/components/ringkasan-status";
import { buatRingkasanStatus, KELOMPOK_STATUS } from "@/lib/ringkasan-status";

type TabKey = "realisasi" | "tunggakan" | "kas" | "penjualan" | "stok" | "tandaterima" | "status";

export function LaporanClient({
  tahun,
  tabAwal,
  anggota,
  transaksi,
  kasItems,
  stokMasuk,
  stokRingkasan,
}: {
  tahun: number;
  tabAwal?: "status";
  anggota: AnggotaRingkas[];
  transaksi: TransaksiDetail[];
  kasItems: KasItem[];
  stokMasuk: StokMasukItem[];
  stokRingkasan: {
    UREA: { masuk: number; diserahkan: number; tersedia: number };
    NPK: { masuk: number; diserahkan: number; tersedia: number };
  };
}) {
  const [tab, setTab] = React.useState<TabKey>(tabAwal ?? "realisasi");
  const [tglMulai, setTglMulai] = React.useState(`${tahun}-01-01`);
  const [tglSelesai, setTglSelesai] = React.useState(`${tahun}-12-31`);

  const aktifTrx = transaksi.filter(
    (t) => !t.dibatalkan_pada && t.tanggal >= tglMulai && t.tanggal <= tglSelesai
  );
  const tunggakan = transaksi.filter(
    (t) => !t.dibatalkan_pada && (t.status_bayar !== "Sudah" || t.status_terima !== "Sudah")
  );

  const ringkasanStatus = buatRingkasanStatus(anggota, transaksi);

  function exportAllExcel() {
    downloadExcelBrowser(`laporan-pupuk-subsidi-${tahun}.xlsx`, [
      {
        name: "Realisasi Anggota",
        rows: anggota.map((a) => ({
          No: a.no_anggota,
          Nama: a.nama,
          "Luas (Ha)": a.luas_ha,
          "Urea Jatah": a.urea_jatah,
          "Urea Tebus": a.urea_ditebus,
          "Urea Sisa": a.urea_sisa,
          "NPK Jatah": a.npk_jatah,
          "NPK Tebus": a.npk_ditebus,
          "NPK Sisa": a.npk_sisa,
        })),
      },
      {
        name: "Status Anggota",
        rows: KELOMPOK_STATUS.flatMap(({ key, judul }) =>
          ringkasanStatus[key].map((r) => ({
            Status: judul,
            No: r.no_anggota ?? "",
            Nama: r.nama,
            "Urea (krg)": r.urea,
            "NPK (krg)": r.npk,
            Total: r.total,
            Kuitansi: r.kuitansi.join(", "),
          }))
        ),
      },
      {
        name: "Tunggakan & Belum Ambil",
        rows: tunggakan.map((t) => ({
          Kuitansi: t.no_kuitansi,
          Tanggal: t.tanggal,
          Nama: t.anggota_nama,
          Pupuk: t.jenis,
          Karung: t.karung,
          Total: t.total,
          "Status Bayar": t.status_bayar,
          "Status Terima": t.status_terima,
        })),
      },
      {
        name: "Rekap Penjualan",
        rows: aktifTrx.map((t) => ({
          Kuitansi: t.no_kuitansi,
          Tanggal: t.tanggal,
          MT: t.mt,
          Nama: t.anggota_nama,
          Pupuk: t.jenis,
          Karung: t.karung,
          Kg: t.kg,
          "Harga Pupuk": t.harga_pupuk,
          Tambahan: t.tambahan,
          Total: t.total,
          "Status Bayar": t.status_bayar,
          "Status Terima": t.status_terima,
        })),
      },
      {
        name: "Buku Kas",
        rows: kasItems.map((k) => ({
          Tanggal: k.tanggal,
          Pos: k.pos,
          Tipe: k.tipe,
          Keterangan: k.keterangan,
          Jumlah: k.jumlah,
        })),
      },
      {
        name: "Stok Masuk",
        rows: stokMasuk.map((s) => ({
          Tanggal: s.tanggal,
          Jenis: s.jenis,
          Karung: s.karung,
          Pemasok: s.pemasok,
          "No Dokumen": s.no_dokumen || "",
        })),
      },
    ]);
  }

  const tabs: Array<{ key: TabKey; label: string }> = [
    { key: "realisasi", label: "Realisasi Anggota" },
    { key: "status", label: "Status Anggota" },
    { key: "tunggakan", label: "Tunggakan & Belum Ambil" },
    { key: "kas", label: "Buku Kas" },
    { key: "penjualan", label: "Rekap Penjualan" },
    { key: "stok", label: "Laporan Stok" },
    { key: "tandaterima", label: "Daftar Tanda Terima" },
  ];

  const totalPenjualan = aktifTrx.reduce((s, t) => s + Number(t.total), 0);

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-[#1d2a1a]">Laporan ({tahun})</h1>
          <p className="text-sm text-[#5b6b56]">
            Ekspor Excel lengkap atau cetak / simpan sebagai PDF.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={exportAllExcel}>
            <Download className="h-4 w-4" />
            Ekspor Excel
          </Button>
          <Button size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Cetak / PDF
          </Button>
        </div>
      </div>

      {/* Tab */}
      <div
        role="tablist"
        aria-label="Jenis laporan"
        className="no-print flex gap-1.5 overflow-x-auto pb-1 lg:flex-wrap lg:overflow-visible"
      >
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`min-h-[44px] shrink-0 whitespace-nowrap rounded-lg px-3.5 text-sm font-medium transition-colors md:min-h-[40px] ${
              tab === t.key
                ? "bg-[#1f4d2e] text-white"
                : "border border-[#dfe5dc] bg-white text-[#1d2a1a] hover:bg-[#e8ede5]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "penjualan" && (
        <div className="no-print grid gap-3 sm:flex sm:flex-wrap sm:items-end">
          <div>
            <Label htmlFor="lap-tgl-mulai">Dari Tanggal</Label>
            <Input
              id="lap-tgl-mulai"
              type="date"
              value={tglMulai}
              onChange={(e) => setTglMulai(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="lap-tgl-selesai">Sampai Tanggal</Label>
            <Input
              id="lap-tgl-selesai"
              type="date"
              value={tglSelesai}
              onChange={(e) => setTglSelesai(e.target.value)}
            />
          </div>
        </div>
      )}

      <Card className="p-5">
        <div className="mb-4 border-b border-[#e8ede5] pb-2">
          <h2 className="text-lg font-bold text-[#1f4d2e]">
            {tabs.find((x) => x.key === tab)?.label} — Tahun {tahun}
          </h2>
        </div>

        {tab === "status" && <RingkasanStatusAnggota data={ringkasanStatus} />}

        {tab === "realisasi" && (
          <div data-tabel tabIndex={0} role="region" aria-label="Tabel data" className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e8ede5] text-left text-[#5b6b56]">
                  <th className="py-2 pr-2">No</th>
                  <th className="py-2 pr-2">Nama</th>
                  <th className="py-2 pr-2 text-right">Urea Jatah</th>
                  <th className="py-2 pr-2 text-right">Urea Tebus</th>
                  <th className="py-2 pr-2 text-right">Urea Sisa</th>
                  <th className="py-2 pr-2 text-right">NPK Jatah</th>
                  <th className="py-2 pr-2 text-right">NPK Tebus</th>
                  <th className="py-2 text-right">NPK Sisa</th>
                </tr>
              </thead>
              <tbody>
                {anggota.map((a) => (
                  <tr key={a.id} className="border-b border-[#eef2ea]">
                    <td className="py-2 pr-2">{a.no_anggota}</td>
                    <td className="py-2 pr-2 font-medium">{a.nama}</td>
                    <td className="py-2 pr-2 text-right">{a.urea_jatah}</td>
                    <td className="py-2 pr-2 text-right">{a.urea_ditebus}</td>
                    <td className="py-2 pr-2 text-right font-semibold">{a.urea_sisa}</td>
                    <td className="py-2 pr-2 text-right">{a.npk_jatah}</td>
                    <td className="py-2 pr-2 text-right">{a.npk_ditebus}</td>
                    <td className="py-2 text-right font-semibold">{a.npk_sisa}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "tunggakan" && (
          <div data-tabel tabIndex={0} role="region" aria-label="Tabel data" className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e8ede5] text-left text-[#5b6b56]">
                  <th className="py-2 pr-2">Kuitansi</th>
                  <th className="py-2 pr-2">Tanggal</th>
                  <th className="py-2 pr-2">Nama</th>
                  <th className="py-2 pr-2">Pupuk</th>
                  <th className="py-2 pr-2">Bayar</th>
                  <th className="py-2 pr-2">Terima</th>
                  <th className="py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {tunggakan.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-[#5b6b56]">
                      Tidak ada tunggakan atau pupuk yang belum diambil.
                    </td>
                  </tr>
                ) : (
                  tunggakan.map((t) => (
                    <tr key={t.id} className="border-b border-[#eef2ea]">
                      <td className="py-2 pr-2 font-semibold">{t.no_kuitansi}</td>
                      <td className="py-2 pr-2">{formatTanggal(t.tanggal)}</td>
                      <td className="py-2 pr-2">{t.anggota_nama}</td>
                      <td className="py-2 pr-2">
                        {t.karung} krg {t.jenis}
                      </td>
                      <td className="py-2 pr-2">{t.status_bayar}</td>
                      <td className="py-2 pr-2">{t.status_terima}</td>
                      <td className="py-2 text-right font-semibold">{formatRupiah(t.total)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === "kas" && (
          <div data-tabel tabIndex={0} role="region" aria-label="Tabel data" className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e8ede5] text-left text-[#5b6b56]">
                  <th className="py-2 pr-2">Tanggal</th>
                  <th className="py-2 pr-2">Pos</th>
                  <th className="py-2 pr-2">Keterangan</th>
                  <th className="py-2 pr-2 text-right">Masuk</th>
                  <th className="py-2 text-right">Keluar</th>
                </tr>
              </thead>
              <tbody>
                {kasItems.map((k) => (
                  <tr key={k.id} className="border-b border-[#eef2ea]">
                    <td className="py-2 pr-2 whitespace-nowrap">{formatTanggal(k.tanggal)}</td>
                    <td className="py-2 pr-2">{k.pos}</td>
                    <td className="py-2 pr-2">{k.keterangan}</td>
                    <td className="py-2 pr-2 text-right">
                      {k.tipe !== "keluar" ? formatRupiah(k.jumlah) : "-"}
                    </td>
                    <td className="py-2 text-right">
                      {k.tipe === "keluar" ? formatRupiah(k.jumlah) : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "penjualan" && (
          <div className="space-y-3">
            <div className="text-sm font-semibold">
              Periode {formatTanggal(tglMulai)} s/d {formatTanggal(tglSelesai)} · Total:{" "}
              <span className="text-[#1f4d2e]">{formatRupiah(totalPenjualan)}</span>
            </div>
            <div data-tabel tabIndex={0} role="region" aria-label="Tabel data" className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#e8ede5] text-left text-[#5b6b56]">
                    <th className="py-2 pr-2">Kuitansi</th>
                    <th className="py-2 pr-2">Tanggal</th>
                    <th className="py-2 pr-2">MT</th>
                    <th className="py-2 pr-2">Nama</th>
                    <th className="py-2 pr-2">Pupuk</th>
                    <th className="py-2 pr-2 text-right">Karung</th>
                    <th className="py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {aktifTrx.map((t) => (
                    <tr key={t.id} className="border-b border-[#eef2ea]">
                      <td className="py-2 pr-2 font-semibold">{t.no_kuitansi}</td>
                      <td className="py-2 pr-2">{formatTanggal(t.tanggal)}</td>
                      <td className="py-2 pr-2">{t.mt}</td>
                      <td className="py-2 pr-2">{t.anggota_nama}</td>
                      <td className="py-2 pr-2">{t.jenis}</td>
                      <td className="py-2 pr-2 text-right">{t.karung}</td>
                      <td className="py-2 text-right font-semibold">{formatRupiah(t.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "stok" && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {(["UREA", "NPK"] as const).map((j) => (
                <div key={j} className="rounded-lg border border-[#e8ede5] p-3 text-sm">
                  <div className="font-bold text-[#1f4d2e]">{j}</div>
                  <div>Masuk: {stokRingkasan[j].masuk} karung</div>
                  <div>Diserahkan: {stokRingkasan[j].diserahkan} karung</div>
                  <div className="font-bold">Tersedia: {stokRingkasan[j].tersedia} karung</div>
                </div>
              ))}
            </div>
            <div data-tabel tabIndex={0} role="region" aria-label="Tabel data" className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#e8ede5] text-left text-[#5b6b56]">
                    <th className="py-2 pr-2">Tanggal</th>
                    <th className="py-2 pr-2">Jenis</th>
                    <th className="py-2 pr-2 text-right">Karung</th>
                    <th className="py-2 pr-2">Pemasok</th>
                    <th className="py-2">No Dokumen</th>
                  </tr>
                </thead>
                <tbody>
                  {stokMasuk.map((s) => (
                    <tr key={s.id} className="border-b border-[#eef2ea]">
                      <td className="py-2 pr-2">{formatTanggal(s.tanggal)}</td>
                      <td className="py-2 pr-2">{s.jenis}</td>
                      <td className="py-2 pr-2 text-right">{s.karung}</td>
                      <td className="py-2 pr-2">{s.pemasok}</td>
                      <td className="py-2">{s.no_dokumen || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "tandaterima" && (
          <div data-tabel tabIndex={0} role="region" aria-label="Tabel data" className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-[#f4f6f1] text-left">
                  <th className="border border-[#dfe5dc] p-2">No</th>
                  <th className="border border-[#dfe5dc] p-2">Nama Anggota</th>
                  <th className="border border-[#dfe5dc] p-2 text-center">Jatah Urea</th>
                  <th className="border border-[#dfe5dc] p-2 text-center">Jatah NPK</th>
                  <th className="border border-[#dfe5dc] p-2 text-center w-36">Tanda Tangan</th>
                </tr>
              </thead>
              <tbody>
                {anggota.map((a) => (
                  <tr key={a.id}>
                    <td className="border border-[#dfe5dc] p-2">{a.no_anggota}</td>
                    <td className="border border-[#dfe5dc] p-2">{a.nama}</td>
                    <td className="border border-[#dfe5dc] p-2 text-center">{a.urea_jatah} krg</td>
                    <td className="border border-[#dfe5dc] p-2 text-center">{a.npk_jatah} krg</td>
                    <td className="border border-[#dfe5dc] p-2 h-12">&nbsp;</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
