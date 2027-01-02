"use client";

import { TUGAS_PERAN } from "@/lib/role-menu";
import type { UserRole } from "@/lib/types";
import * as React from "react";
import { hitungProgresAnggota } from "@/lib/ringkasan-status";
import Link from "next/link";
import {
  Users,
  Package,
  ArrowRight,
  ShoppingCart,
  Wallet,
  FileSpreadsheet,
  Settings,
} from "lucide-react";
import { Card } from "@/components/ui/primitives";
import { cn, formatRupiah } from "@/lib/utils";
import type { AnggotaRingkas, TransaksiDetail } from "@/lib/types";

const IKON_LAYANAN: Record<string, React.ComponentType<{ className?: string }>> = {
  "/penebusan": ShoppingCart,
  "/anggota": Users,
  "/stok": Package,
  "/kas": Wallet,
  "/laporan": FileSpreadsheet,
  "/pengaturan": Settings,
};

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
  const jumlah = (rows: TransaksiDetail[]) => rows.reduce((s, t) => s + Number(t.total), 0);
  const diterima = jumlah(aktifTrx.filter((t) => t.status_bayar === "Sudah"));
  const kasbon = jumlah(aktifTrx.filter((t) => t.status_bayar !== "Sudah" && t.status_terima === "Sudah"));
  const belumDibayar = jumlah(aktifTrx.filter((t) => t.status_bayar !== "Sudah" && t.status_terima !== "Sudah"));
  const pending = aktifTrx.filter((t) => t.status_bayar !== "Sudah" || t.status_terima !== "Sudah");

  const progres = hitungProgresAnggota(anggota, transaksi);
  const baris = [
    { label: "Selesai (sudah bayar dan ambil)", n: progres.selesai, warna: "bg-[#1f4d2e]" },
    { label: "Menunggu diambil", n: progres.menungguAmbil, warna: "bg-[#f2c230]" },
    { label: "Ambil tapi belum bayar", n: progres.kasbon, warna: "bg-[#c2410c]" },
    ...(progres.belumDibayar
      ? [{ label: "Dicatat, belum bayar dan ambil", n: progres.belumDibayar, warna: "bg-[#6b9f76]" }]
      : []),
    { label: "Belum menebus", n: progres.belumMenebus, warna: "bg-[#c5cec1]" },
  ];

  const pupuk = (["UREA", "NPK"] as const).map((jenis) => {
    const jatah = jatahKelompok
      ? jenis === "UREA"
        ? jatahKelompok.urea_karung
        : jatahKelompok.npk_karung
      : anggota.reduce((s, a) => s + (jenis === "UREA" ? a.urea_jatah : a.npk_jatah), 0);
    const ditebus = aktifTrx.filter((t) => t.jenis === jenis).reduce((s, t) => s + t.karung, 0);
    const persen = jatah > 0 ? Math.round((ditebus / jatah) * 100) : 0;
    return { jenis, jatah, ditebus, persen, tersedia: stok[jenis].tersedia };
  });

  const stokMenipis = stok.UREA.tersedia <= 5 || stok.NPK.tersedia <= 5;
  const perluCek = anggota.filter((a) => a.perlu_cek_jatah);
  const label = (t: TransaksiDetail) =>
    t.status_bayar === "Sudah" ? "Menunggu diambil" : t.status_terima === "Sudah" ? "Belum bayar" : "Belum bayar dan ambil";
  const judul = "mb-3 text-lg font-bold leading-snug text-[#1d2a1a]";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1d2a1a]">Beranda {tahun}</h1>
        <p className="text-sm text-[#5b6b56]">Ringkasan penyaluran pupuk untuk pengurus.</p>
      </div>

      <section aria-labelledby="tindakan">
        <h2 id="tindakan" className={judul}>Perlu tindakan</h2>
        <div className="space-y-3">
          {stokMenipis && (
            <p className="rounded-xl border border-[#fca5a5] bg-[#fee2e2] p-4 text-sm text-[#991b1b]">
              <strong>Stok menipis:</strong> UREA {stok.UREA.tersedia} karung, NPK {stok.NPK.tersedia} karung.{" "}
              {bolehOperasional && (
                <Link href={`/stok?tahun=${tahun}`} className="font-semibold underline">Catat stok masuk</Link>
              )}
            </p>
          )}
          {perluCek.length > 0 && (
            <p className="rounded-xl border border-[#fcd34d] bg-[#fef3c7] p-4 text-sm text-[#92400e]">
              <strong>Jatah perlu dicek:</strong> {perluCek.map((p) => p.nama).join(", ")}.{" "}
              {bolehOperasional && (
                <Link href={`/anggota?tahun=${tahun}`} className="font-semibold underline">Buka daftar anggota</Link>
              )}
            </p>
          )}
          <Card>
            {pending.length === 0 ? (
              <p className="text-sm text-[#5b6b56]">Tidak ada tebusan yang menunggu dibayar atau diambil.</p>
            ) : (
              <>
                <ul className="divide-y divide-[#e8ede5]">
                  {pending.slice(0, 5).map((t) => (
                    <li key={t.id}>
                      <Link href={`/transaksi/${t.id}?tahun=${tahun}`} className="flex min-h-[64px] items-center justify-between gap-3 py-2">
                        <span className="min-w-0">
                          <span className="block font-bold">{t.anggota_nama}</span>
                          <span className="block text-sm text-[#5b6b56]">
                            {label(t)}: {t.karung} karung {t.jenis}, {formatRupiah(t.total)}
                          </span>
                        </span>
                        <ArrowRight aria-hidden className="h-5 w-5 shrink-0 text-[#1f4d2e]" />
                      </Link>
                    </li>
                  ))}
                </ul>
                {pending.length > 5 && (
                  <Link href={bolehOperasional ? `/penebusan?tahun=${tahun}` : `/laporan?tahun=${tahun}&tab=status`} className="mt-2 block py-2 text-sm font-semibold text-[#1f4d2e] underline">
                    Lihat semua ({pending.length} tebusan)
                  </Link>
                )}
              </>
            )}
          </Card>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <section aria-labelledby="progres">
          <h2 id="progres" className={judul}>Progres {progres.total} anggota</h2>
          <Card>
            <div aria-hidden className="mb-2 flex h-3 overflow-hidden rounded-full bg-[#e8ede5]">
              {baris.map((b) => (
                <div key={b.label} className={b.warna} style={{ width: `${progres.total ? (b.n / progres.total) * 100 : 0}%` }} />
              ))}
            </div>
            <ul className="divide-y divide-[#e8ede5]">
              {baris.map((b) => (
                <li key={b.label} className="flex items-center gap-3 py-3">
                  <span aria-hidden className={cn("h-3 w-3 shrink-0 rounded-full", b.warna)} />
                  <span className="flex-1 text-sm">{b.label}</span>
                  <span className="text-lg font-bold">{b.n}</span>
                </li>
              ))}
            </ul>
            <Link href={`/laporan?tahun=${tahun}&tab=status`} className="block py-2 text-sm font-semibold text-[#1f4d2e] underline">
              Lihat nama anggota
            </Link>
          </Card>
        </section>

        <div className="space-y-6">
          <section aria-labelledby="uang">
            <h2 id="uang" className={judul}>Uang</h2>
            <Card>
              <dl className="space-y-2">
                {[
                  { k: "Sudah diterima", v: diterima },
                  { k: "Kasbon (sudah diambil, belum bayar)", v: kasbon },
                  ...(belumDibayar ? [{ k: "Dicatat, belum bayar dan ambil", v: belumDibayar }] : []),
                ].map(({ k, v }) => (
                  <div key={k} className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <dt className="text-sm text-[#5b6b56]">{k}</dt>
                    <dd className="text-lg font-bold">{formatRupiah(v)}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          </section>

          <section aria-labelledby="stok-jatah">
            <h2 id="stok-jatah" className={judul}>Stok dan jatah</h2>
            <Card className="space-y-4">
              {pupuk.map((p) => (
                <div key={p.jenis}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-bold text-[#1f4d2e]">{p.jenis}</span>
                    <span className="text-lg font-bold">Stok {p.tersedia} karung</span>
                  </div>
                  <div aria-hidden className="my-2 h-3 overflow-hidden rounded-full bg-[#e8ede5]">
                    <div className="h-full bg-[#3f7a4c]" style={{ width: `${Math.min(p.persen, 100)}%` }} />
                  </div>
                  <div className="text-sm text-[#5b6b56]">
                    Ditebus {p.ditebus} dari {p.jatah} karung jatah ({p.persen}%)
                  </div>
                </div>
              ))}
            </Card>
          </section>
        </div>
      </div>

      <nav aria-labelledby="tugas-utama" className="md:hidden">
        <h2 id="tugas-utama" className="mb-3 text-lg font-bold">Pintasan menu</h2>
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {TUGAS_PERAN[peran].map((t, i) => {
            const Ikon = IKON_LAYANAN[t.href] ?? ArrowRight;
            const utama = i === 0;
            const sisa = i === TUGAS_PERAN[peran].length - 1 && (TUGAS_PERAN[peran].length - 1) % 2 === 1;
            const lebar = utama || sisa;
            return (
              <li key={t.href} className={cn(lebar && "col-span-2 lg:col-span-1")}>
                <Link
                  href={`${t.href}?tahun=${tahun}`}
                  className={cn(
                    "flex h-full gap-3 rounded-2xl border p-4 font-bold leading-snug",
                    lebar ? "min-h-[80px] items-center lg:flex-col lg:items-start" : "min-h-[112px] flex-col",
                    utama ? "border-[#1f4d2e] bg-[#1f4d2e] text-white" : "border-[#cfd9cb] bg-white text-[#1f4d2e]"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl",
                      utama ? "bg-[#f2c230] text-[#1f4d2e]" : "bg-[#e6efe8]"
                    )}
                  >
                    <Ikon className="h-7 w-7" />
                  </span>
                  <span>{t.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
