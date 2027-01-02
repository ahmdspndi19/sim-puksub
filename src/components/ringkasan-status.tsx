"use client";

import * as React from "react";
import { KELOMPOK_STATUS, type BarisStatus, type RingkasanStatus } from "@/lib/ringkasan-status";
import { formatRupiah } from "@/lib/utils";
import { Input, Label } from "@/components/ui/primitives";

const jumlah = (rows: BarisStatus[], f: (r: BarisStatus) => number) => rows.reduce((s, r) => s + f(r), 0);

export function RingkasanStatusAnggota({ data }: { data: RingkasanStatus }) {
  const [cari, setCari] = React.useState("");
  const kata = cari.trim().toLowerCase();

  return (
    <div className="space-y-6">
      <div className="no-print">
        <Label htmlFor="cari-status">Cari nama anggota</Label>
        <Input id="cari-status" value={cari} onChange={(e) => setCari(e.target.value)} />
      </div>

      {KELOMPOK_STATUS.map(({ key, judul, keterangan }) => {
        const semua = data[key];
        const tampil = semua.filter((r) => r.nama.toLowerCase().includes(kata));
        const total = jumlah(semua, (r) => r.total);
        return (
          <section key={key} aria-labelledby={`status-${key}`}>
            <h3 id={`status-${key}`} className="text-lg font-bold text-[#1d2a1a]">
              {judul} ({semua.length} orang)
            </h3>
            <p className="text-sm text-[#5b6b56]">{keterangan}</p>
            {total > 0 && (
              <p className="text-sm font-semibold">
                UREA {jumlah(semua, (r) => r.urea)} · NPK {jumlah(semua, (r) => r.npk)} karung ·{" "}
                {formatRupiah(total)}
              </p>
            )}
            {tampil.length === 0 ? (
              <p className="py-3 text-sm text-[#5b6b56]">
                {semua.length === 0 ? "Tidak ada anggota." : "Nama tidak ditemukan di daftar ini."}
              </p>
            ) : (
              <ul className="mt-2 grid gap-3 sm:grid-cols-2">
                {tampil.map((r) => (
                  <li key={r.anggota_id} className="rounded-xl border border-[#dfe5dc] bg-white p-4 text-sm">
                    <div className="flex flex-wrap justify-between gap-x-3">
                      <span className="font-semibold">
                        {r.no_anggota != null && `${r.no_anggota}. `}
                        {r.nama}
                      </span>
                      {r.total > 0 && <span className="font-semibold">{formatRupiah(r.total)}</span>}
                    </div>
                    <div className="text-[#5b6b56]">
                      {r.kuitansi.length > 0
                        ? `UREA ${r.urea} · NPK ${r.npk} karung · ${r.kuitansi.join(", ")}`
                        : `Belum menebus · jatah UREA ${r.jatahUrea}, NPK ${r.jatahNpk} karung`}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
