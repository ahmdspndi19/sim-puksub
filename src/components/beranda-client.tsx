"use client";

import { PERMISSIONS, type UserRole } from "@/lib/types";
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
  UserCog,
  Wrench,
  CheckCircle2,
  Clock,
  AlertCircle,
  Banknote,
} from "lucide-react";
import { Card } from "@/components/ui/primitives";
import { cn, formatRupiah } from "@/lib/utils";
import type { AnggotaRingkas, TransaksiDetail } from "@/lib/types";

const PINTASAN = [
  { href: "/penebusan", label: "Penebusan", ikon: ShoppingCart, peran: PERMISSIONS.operasional },
  { href: "/anggota", label: "Anggota", ikon: Users, peran: PERMISSIONS.operasional },
  { href: "/stok", label: "Stok", ikon: Package, peran: PERMISSIONS.operasional },
  { href: "/kas", label: "Kas", ikon: Wallet, peran: PERMISSIONS.operasional },
  { href: "/laporan", label: "Laporan", ikon: FileSpreadsheet, peran: PERMISSIONS.lihat },
  { href: "/pengaturan", label: "Pengaturan", ikon: Settings, peran: ["admin"] },
  { href: "/pengguna", label: "Pengguna", ikon: UserCog, peran: ["admin"] },
  { href: "/perawatan", label: "Perawatan", ikon: Wrench, peran: ["admin"] },
];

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
  const kartu = [
    { label: "Selesai", nilai: progres.selesai, ikon: CheckCircle2, warna: "text-[#166534]" },
    { label: "Menunggu diambil", nilai: progres.menungguAmbil, ikon: Clock, warna: "text-[#b45309]" },
    { label: "Ambil, belum bayar", nilai: progres.kasbon, ikon: AlertCircle, warna: "text-[#c2410c]" },
    { label: "Belum menebus", nilai: progres.belumMenebus, ikon: Users, warna: "text-[#5b6b56]" },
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

      <nav aria-label="Pintasan menu" className="md:hidden">
        <Card className="px-1 py-3">
          <ul className="grid grid-cols-3 gap-y-3 sm:grid-cols-4">
            {PINTASAN.filter((p) => p.peran.includes(peran)).map(({ href, label, ikon: Ikon }) => (
              <li key={href}>
                <Link href={`${href}?tahun=${tahun}`} className="flex min-h-[80px] flex-col items-center gap-1.5 transition-transform active:scale-95">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#e6efe8] text-[#1f4d2e]">
                    <Ikon className="h-7 w-7" />
                  </span>
                  <span className="text-xs font-medium">{label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </nav>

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

      <section aria-labelledby="progres">
        <h2 id="progres" className={judul}>Progres {progres.total} anggota</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {kartu.map(({ label, nilai, ikon: Ikon, warna }) => (
            <Link key={label} href={`/laporan?tahun=${tahun}&tab=status`} className="block rounded-xl transition-transform active:scale-95">
              <Card className="h-full">
                <Ikon className={cn("h-6 w-6", warna)} />
                <div className="mt-2 text-sm leading-snug text-[#5b6b56]">{label}</div>
                <div className="mt-1 text-2xl font-bold">{nilai}</div>
              </Card>
            </Link>
          ))}
        </div>
        {progres.belumDibayar > 0 && (
          <p className="mt-2 text-sm text-[#5b6b56]">{progres.belumDibayar} anggota sudah dicatat, belum bayar dan ambil.</p>
        )}
      </section>

      <section aria-labelledby="uang">
        <h2 id="uang" className={judul}>Uang</h2>
        <div className="grid grid-cols-2 gap-3">
          {[
            { k: "Sudah diterima", v: diterima },
            { k: "Kasbon belum dibayar", v: kasbon },
          ].map(({ k, v }) => (
            <Card key={k}>
              <Banknote className="h-6 w-6 text-[#1f4d2e]" />
              <div className="mt-2 text-sm leading-snug text-[#5b6b56]">{k}</div>
              <div className="mt-1 break-words text-lg font-bold">{formatRupiah(v)}</div>
            </Card>
          ))}
        </div>
        {belumDibayar > 0 && (
          <p className="mt-2 text-sm text-[#5b6b56]">Tagihan lain yang dicatat, belum diambil: {formatRupiah(belumDibayar)}.</p>
        )}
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
  );
}
