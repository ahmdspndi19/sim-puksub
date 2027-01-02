"use client";

import { Toast } from "@/components/ui/toast";
import * as React from "react";
import { useRouter } from "next/navigation";
import { PackagePlus, AlertTriangle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { canPerform } from "@/lib/types";
import type { JenisPupuk, StokMasukItem, UserRole } from "@/lib/types";
import { formatTanggal, todayWita } from "@/lib/utils";
import { Button, Card, Input, Label, Select } from "@/components/ui/primitives";

export function StokClient({
  tahun,
  role,
  terkunci,
  masukList,
  ringkasan,
}: {
  tahun: number;
  role: UserRole;
  terkunci: boolean;
  masukList: StokMasukItem[];
  ringkasan: {
    UREA: { masuk: number; diserahkan: number; tersedia: number };
    NPK: { masuk: number; diserahkan: number; tersedia: number };
  };
}) {
  const router = useRouter();
  const supabase = createClient();
  const bolehTulis = canPerform(role, "stok") && !terkunci;

  const defaultDate = todayWita().startsWith(String(tahun)) ? todayWita() : `${tahun}-01-01`;
  const [tanggal, setTanggal] = React.useState(defaultDate);
  const [jenis, setJenis] = React.useState<JenisPupuk>("UREA");
  const [karung, setKarung] = React.useState("");
  const [pemasok, setPemasok] = React.useState("");
  const [noDokumen, setNoDokumen] = React.useState("");
  const [keterangan, setKeterangan] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [msg, setMsg] = React.useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMsg(null);
    const { error } = await supabase.rpc("rpc_simpan_stok_masuk", {
      p_tahun: tahun,
      p_tanggal: tanggal,
      p_jenis: jenis,
      p_karung: Number(karung),
      p_pemasok: pemasok,
      p_no_dokumen: noDokumen || null,
      p_keterangan: keterangan || null,
    });
    setLoading(false);
    if (error) {
      setMsg({ type: "err", text: error.message });
    } else {
      setMsg({ type: "ok", text: "Stok masuk berhasil dicatat." });
      setKarung("");
      setPemasok("");
      setNoDokumen("");
      setKeterangan("");
      router.refresh();
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#1d2a1a]">Stok Pupuk ({tahun})</h1>
        <p className="text-sm text-[#5b6b56]">
          Stok tersedia = total pupuk masuk − total pupuk yang sudah diserahkan.
        </p>
      </div>

      <Toast msg={msg} onClose={() => setMsg(null)} />

      <div className="grid gap-4 sm:grid-cols-2">
        {(["UREA", "NPK"] as const).map((j) => {
          const s = ringkasan[j];
          const low = s.tersedia <= 5;
          return (
            <Card key={j}>
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#1f4d2e]">{j}</h2>
                {low && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#fee2e2] px-2.5 py-0.5 text-xs font-semibold text-[#991b1b]">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Menipis
                  </span>
                )}
              </div>
              <div className="mt-3 text-3xl font-bold text-[#1d2a1a]">
                {s.tersedia} <span className="text-base font-normal text-[#5b6b56]">karung</span>
              </div>
              <div className="mt-2 flex gap-4 text-sm text-[#5b6b56]">
                <span>Masuk: <strong>{s.masuk}</strong></span>
                <span>Diserahkan: <strong>{s.diserahkan}</strong></span>
              </div>
            </Card>
          );
        })}
      </div>

      {bolehTulis && (
        <Card>
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold">
            <PackagePlus className="h-4 w-4 text-[#1f4d2e]" />
            Catat Pupuk Masuk
          </h2>
          <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <Label htmlFor="st-tgl">Tanggal</Label>
              <Input
                id="st-tgl"
                type="date"
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="st-jenis">Jenis Pupuk</Label>
              <Select
                id="st-jenis"
                value={jenis}
                onChange={(e) => setJenis(e.target.value as JenisPupuk)}
              >
                <option value="UREA">UREA</option>
                <option value="NPK">NPK</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="st-karung">Jumlah (karung)</Label>
              <Input
                id="st-karung"
                type="number"
                min={1}
                value={karung}
                onChange={(e) => setKarung(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="st-pemasok">Pemasok / Kios</Label>
              <Input
                id="st-pemasok"
                value={pemasok}
                onChange={(e) => setPemasok(e.target.value)}
                placeholder="Nama kios / distributor"
                required
              />
            </div>
            <div>
              <Label htmlFor="st-dok">No Dokumen / Surat Jalan</Label>
              <Input
                id="st-dok"
                value={noDokumen}
                onChange={(e) => setNoDokumen(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="st-ket">Keterangan</Label>
              <Input
                id="st-ket"
                value={keterangan}
                onChange={(e) => setKeterangan(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <Button type="submit" disabled={loading}>
                {loading ? "Menyimpan..." : "Simpan Stok Masuk"}
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card>
        <h2 className="mb-3 text-base font-bold">Riwayat Stok Masuk ({masukList.length})</h2>
        {masukList.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#5b6b56]">Belum ada catatan stok masuk.</p>
        ) : (
          <>
          <div className="divide-y divide-[#e8ede5] md:hidden">
              {masukList.map((m) => (
                <div key={m.id} className="py-3 text-sm">
                  <div className="flex justify-between gap-2 font-bold"><span>{m.jenis}</span><span>{m.karung} karung</span></div>
                  <div>{m.pemasok}</div>
                  <div className="text-[#5b6b56]">{formatTanggal(m.tanggal)}{m.no_dokumen ? ` · ${m.no_dokumen}` : ""}</div>
                  {m.keterangan && <div className="text-[#5b6b56]">{m.keterangan}</div>}
                </div>
              ))}
            </div>
          <div data-tabel tabIndex={0} role="region" aria-label="Tabel data" className="hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e8ede5] text-left text-[#5b6b56]">
                  <th className="py-2 pr-3">Tanggal</th>
                  <th className="py-2 pr-3">Jenis</th>
                  <th className="py-2 pr-3 text-right">Karung</th>
                  <th className="py-2 pr-3">Pemasok</th>
                  <th className="py-2 pr-3">No Dokumen</th>
                  <th className="py-2">Keterangan</th>
                </tr>
              </thead>
              <tbody>
                {masukList.map((m) => (
                  <tr key={m.id} className="border-b border-[#eef2ea]">
                    <td className="py-2.5 pr-3 whitespace-nowrap">{formatTanggal(m.tanggal)}</td>
                    <td className="py-2.5 pr-3 font-semibold">{m.jenis}</td>
                    <td className="py-2.5 pr-3 text-right font-bold">{m.karung}</td>
                    <td className="py-2.5 pr-3">{m.pemasok}</td>
                    <td className="py-2.5 pr-3">{m.no_dokumen || "-"}</td>
                    <td className="py-2.5">{m.keterangan || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </Card>
    </div>
  );
}
