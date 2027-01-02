"use client";

import { TUGAS_PERAN } from "@/lib/role-menu";
import type { UserRole } from "@/lib/types";
import * as React from "react";
import { buatRingkasanStatus, KELOMPOK_STATUS } from "@/lib/ringkasan-status";
import Link from "next/link";
import {
  Users,
  Clock,
  CheckCircle2,
  AlertCircle,
  Package,
  ArrowRight,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { Badge, Card } from "@/components/ui/primitives";
import { formatRupiah, formatTanggal } from "@/lib/utils";
import type { AnggotaRingkas, TransaksiDetail } from "@/lib/types";

export function BerandaClient({
  peran,
  tahun,
  anggota,
  transaksi,
  jatahKelompok,
  stok,
  bolehOperasional,
}: {
  peran: UserRole;
  tahun: number;
  bolehOperasional: boolean;
  anggota: AnggotaRingkas[];
  transaksi: TransaksiDetail[];
  jatahKelompok: { urea_karung: number; npk_karung: number } | null;
  stok: {
    UREA: { masuk: number; diserahkan: number; tersedia: number };
    NPK: { masuk: number; diserahkan: number; tersedia: number };
  };
}) {
  const aktifTrx = transaksi.filter((t) => !t.dibatalkan_pada);
  const sudahTebusSet = new Set(aktifTrx.map((t) => t.anggota_id));
  const belumMenebus = anggota.filter((a) => a.aktif && !sudahTebusSet.has(a.id)).length;
  const sudahBayar = aktifTrx
    .filter((t) => t.status_bayar === "Sudah")
    .reduce((s, t) => s + Number(t.total), 0);
  const belumBayar = aktifTrx
    .filter((t) => t.status_bayar !== "Sudah")
    .reduce((s, t) => s + Number(t.total), 0);

  const tindakLanjut = aktifTrx.filter(
    (t) => t.status_bayar !== "Sudah" || t.status_terima !== "Sudah"
  );

  const ringkasanStatus = buatRingkasanStatus(anggota, transaksi);

  const realisasiData = (["UREA", "NPK"] as const).map((jenis) => {
    const dibagi = anggota.reduce(
      (s, a) => s + (jenis === "UREA" ? a.urea_jatah : a.npk_jatah),
      0
    );
    const jatah = jatahKelompok
      ? jenis === "UREA"
        ? jatahKelompok.urea_karung
        : jatahKelompok.npk_karung
      : dibagi;
    const ditebus = aktifTrx
      .filter((t) => t.jenis === jenis)
      .reduce((s, t) => s + t.karung, 0);
    return {
      name: jenis,
      "Jatah Kelompok": jatah,
      "Dibagikan Anggota": dibagi,
      Ditebus: ditebus,
      sisa: jatah - ditebus,
      persen: jatah > 0 ? Math.round((ditebus / jatah) * 100) : 0,
    };
  });

  const stokMenipis = stok.UREA.tersedia <= 5 || stok.NPK.tersedia <= 5;
  const perluCek = anggota.filter((a) => a.perlu_cek_jatah);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-[#1d2a1a]">Beranda {tahun}</h1>
          <p className="text-sm text-[#5b6b56]">
            Ringkasan penyaluran pupuk subsidi kelompok tani.
          </p>
        </div>
      </div>

      <nav aria-labelledby="tugas-utama">
        <h2 id="tugas-utama" className="mb-2 text-lg font-bold">Mau melakukan apa?</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {TUGAS_PERAN[peran].map((t) => (
            <li key={t.href}>
              <Link
                href={`${t.href}?tahun=${tahun}`}
                className="flex min-h-[64px] items-center justify-between gap-3 rounded-xl bg-[#1f4d2e] px-4 py-3 font-semibold text-white hover:bg-[#173b23]"
              >
                {t.label}
                <ArrowRight className="h-6 w-6 shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {/* Peringatan penting */}
      {perluCek.length > 0 && (
        <div className="rounded-xl border border-[#fcd34d] bg-[#fef3c7] p-3.5 text-sm text-[#92400e]">
          <strong>Perlu Konfirmasi Jatah:</strong> Terdapat {perluCek.length} anggota yang
          ditandai perlu dicek ke catatan asli ({perluCek.map((p) => p.nama).join(", ")}).{" "}
          {bolehOperasional && (
            <Link href={`/anggota?tahun=${tahun}`} className="underline font-semibold">
              Buka daftar anggota
            </Link>
          )}
        </div>
      )}

      {stokMenipis && (
        <div className="flex items-center gap-2 rounded-xl border border-[#fca5a5] bg-[#fee2e2] p-3.5 text-sm text-[#991b1b]">
          <Package className="h-5 w-5 shrink-0" />
          <span>
            <strong>Stok Menipis:</strong> UREA tersisa {stok.UREA.tersedia} karung, NPK
            tersisa {stok.NPK.tersedia} karung.{" "}
            {bolehOperasional && (
              <Link href={`/stok?tahun=${tahun}`} className="underline font-semibold">
                Catat stok masuk
              </Link>
            )}
          </span>
        </div>
      )}

      {/* 4 Kartu Ringkasan */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <div className="flex items-center gap-2 text-xs font-medium text-[#5b6b56]">
            <Users className="h-4 w-4 text-[#1f4d2e]" />
            Jumlah Anggota
          </div>
          <div className="mt-2 text-2xl font-bold text-[#1d2a1a]">
            {anggota.filter((a) => a.aktif).length}
          </div>
        </Card>
        <Card>
          <div className="flex items-center gap-2 text-xs font-medium text-[#5b6b56]">
            <Clock className="h-4 w-4 text-[#b45309]" />
            Belum Menebus
          </div>
          <div className="mt-2 text-2xl font-bold text-[#1d2a1a]">{belumMenebus}</div>
        </Card>
        <Card>
          <div className="flex items-center gap-2 text-xs font-medium text-[#5b6b56]">
            <CheckCircle2 className="h-4 w-4 text-[#166534]" />
            Pembayaran Masuk
          </div>
          <div className="mt-2 text-lg font-bold break-words text-[#166534] sm:text-xl">
            {formatRupiah(sudahBayar)}
          </div>
        </Card>
        <Card>
          <div className="flex items-center gap-2 text-xs font-medium text-[#5b6b56]">
            <AlertCircle className="h-4 w-4 text-[#a12622]" />
            Belum Dibayar
          </div>
          <div className="mt-2 text-lg font-bold break-words text-[#a12622] sm:text-xl">
            {formatRupiah(belumBayar)}
          </div>
        </Card>
      </div>

      {/* Status bayar dan serah terima per anggota */}
      <Card>
        <h2 className="mb-3 text-base font-bold text-[#1d2a1a]">Status Anggota ({tahun})</h2>
        <ul className="divide-y divide-[#e8ede5]">
          {KELOMPOK_STATUS.map(({ key, judul }) => {
            const rows = ringkasanStatus[key];
            const total = rows.reduce((s, r) => s + r.total, 0);
            return (
              <li key={key} className="flex items-center justify-between gap-3 py-2.5">
                <div className="text-sm">
                  <div className="font-semibold">{judul}</div>
                  {total > 0 && <div className="text-[#5b6b56]">{formatRupiah(total)}</div>}
                </div>
                <div className="shrink-0 text-lg font-bold">{rows.length} orang</div>
              </li>
            );
          })}
        </ul>
        <Link
          href={`/laporan?tahun=${tahun}&tab=status`}
          className="mt-2 inline-flex min-h-[48px] items-center gap-2 font-semibold text-[#1f4d2e] underline"
        >
          Lihat daftar nama
          <ArrowRight className="h-5 w-5" />
        </Link>
      </Card>

      {/* Realisasi terhadap jatah */}
      <Card>
        <h2 className="mb-3 text-base font-bold text-[#1d2a1a]">
          Realisasi Terhadap Jatah ({tahun})
        </h2>

        <div className="mb-5 grid gap-4 md:grid-cols-2">
          {realisasiData.map((r) => (
            <div key={r.name} className="rounded-lg border border-[#e8ede5] p-3">
              <div className="mb-1 flex items-center justify-between text-sm">
                <span className="font-bold text-[#1f4d2e]">{r.name}</span>
                <span className="font-semibold text-[#3f7a4c]">{r.persen}% ditebus</span>
              </div>
              <div className="mb-2 h-3 w-full overflow-hidden rounded-full bg-[#e8ede5]">
                <div
                  className="h-full rounded-full bg-[#3f7a4c] transition-all"
                  style={{ width: `${Math.min(r.persen, 100)}%` }}
                />
              </div>
              <div className="grid grid-cols-2 gap-1 text-xs text-[#5b6b56]">
                <span>Jatah kelompok: {r["Jatah Kelompok"]} krg</span>
                <span>Dibagikan: {r["Dibagikan Anggota"]} krg</span>
                <span>Ditebus: {r.Ditebus} krg</span>
                <span>Sisa: {r.sisa} krg</span>
              </div>
            </div>
          ))}
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={realisasiData}>
              <XAxis dataKey="name" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Bar dataKey="Jatah Kelompok" fill="#1f4d2e" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Dibagikan Anggota" fill="#6b9f76" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Ditebus" fill="#d97706" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Daftar Tindak Lanjut */}
      <Card>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold text-[#1d2a1a]">
            Perlu Ditindaklanjuti ({tindakLanjut.length})
          </h2>
          {bolehOperasional && (
            <Link
              href={`/penebusan?tahun=${tahun}`}
              className="text-sm font-medium text-[#1f4d2e] hover:underline"
            >
              Lihat semua
            </Link>
          )}
        </div>

        {tindakLanjut.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#5b6b56]">
            Tidak ada transaksi yang menunggu tindak lanjut.
          </p>
        ) : (
          <div className="space-y-2 md:space-y-0">
            <div data-tabel tabIndex={0} role="region" aria-label="Tabel data" className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#e8ede5] text-left text-[#5b6b56]">
                    <th className="py-2 pr-3">Kuitansi</th>
                    <th className="py-2 pr-3">Tanggal</th>
                    <th className="py-2 pr-3">Anggota</th>
                    <th className="py-2 pr-3">Pupuk</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {tindakLanjut.slice(0, 10).map((t) => (
                    <tr key={t.id} className="border-b border-[#eef2ea]">
                      <td className="py-2.5 pr-3 font-medium">
                        <Link
                          href={`/transaksi/${t.id}?tahun=${tahun}`}
                          className="text-[#1f4d2e] hover:underline"
                        >
                          {t.no_kuitansi}
                        </Link>
                      </td>
                      <td className="py-2.5 pr-3">{formatTanggal(t.tanggal)}</td>
                      <td className="py-2.5 pr-3">{t.anggota_nama}</td>
                      <td className="py-2.5 pr-3">
                        {t.karung} krg {t.jenis}
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge variant={t.status_bayar !== "Sudah" ? "danger" : "warning"}>
                          {t.status_bayar !== "Sudah" ? "Belum Bayar" : "Belum Diterima"}
                        </Badge>
                      </td>
                      <td className="py-2.5 text-right font-semibold">
                        {formatRupiah(t.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-2 md:hidden">
              {tindakLanjut.slice(0, 10).map((t) => (
                <Link
                  key={t.id}
                  href={`/transaksi/${t.id}?tahun=${tahun}`}
                  className="block rounded-lg border border-[#e8ede5] p-3 hover:bg-[#f9faf8]"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#1f4d2e]">{t.no_kuitansi}</span>
                    <Badge variant={t.status_bayar !== "Sudah" ? "danger" : "warning"}>
                      {t.status_bayar !== "Sudah" ? "Belum Bayar" : "Belum Diterima"}
                    </Badge>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-sm">
                    <span>{t.anggota_nama}</span>
                    <span className="font-semibold">{formatRupiah(t.total)}</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
