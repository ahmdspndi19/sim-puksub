"use client";

import { Toast } from "@/components/ui/toast";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Wallet } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { canPerform } from "@/lib/types";
import type { KasItem, PosKas, TipeKas, UserRole } from "@/lib/types";
import { formatRupiah, formatTanggal, todayWita } from "@/lib/utils";
import { Badge, Button, Card, Input, Label, Select } from "@/components/ui/primitives";

export function KasClient({
  tahun,
  role,
  terkunci,
  items,
  ringkasan,
}: {
  tahun: number;
  role: UserRole;
  terkunci: boolean;
  items: KasItem[];
  ringkasan: {
    Pupuk: { masuk: number; keluar: number; saldo: number };
    Tambahan: { masuk: number; keluar: number; saldo: number };
  };
}) {
  const router = useRouter();
  const supabase = createClient();
  const bolehKas = canPerform(role, "kas") && !terkunci;

  const defaultDate = todayWita().startsWith(String(tahun)) ? todayWita() : `${tahun}-01-01`;
  const [tanggal, setTanggal] = React.useState(defaultDate);
  const [pos, setPos] = React.useState<PosKas>("Pupuk");
  const [tipe, setTipe] = React.useState<TipeKas>("keluar");
  const [jumlah, setJumlah] = React.useState("");
  const [keterangan, setKeterangan] = React.useState("");
  const [filterPos, setFilterPos] = React.useState<"" | PosKas>("");
  const [loading, setLoading] = React.useState(false);
  const [msg, setMsg] = React.useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMsg(null);
    const { error } = await supabase.rpc("rpc_simpan_kas", {
      p_tahun: tahun,
      p_tanggal: tanggal,
      p_pos: pos,
      p_tipe: tipe,
      p_jumlah: Number(jumlah),
      p_keterangan: keterangan,
    });
    setLoading(false);
    if (error) {
      setMsg({ type: "err", text: error.message });
    } else {
      setMsg({ type: "ok", text: "Catatan kas berhasil disimpan." });
      setJumlah("");
      setKeterangan("");
      router.refresh();
    }
  }

  const filtered = items.filter((it) => (!filterPos ? true : it.pos === filterPos));
  const runningSaldo: Record<PosKas, number> = { Pupuk: 0, Tambahan: 0 };
  const rowsWithSaldo = filtered.map((it) => {
    if (it.tipe === "keluar") runningSaldo[it.pos] -= it.jumlah;
    else runningSaldo[it.pos] += it.jumlah;
    return { ...it, saldoBerjalan: runningSaldo[it.pos] };
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#1d2a1a]">Kas Kelompok ({tahun})</h1>
        <p className="text-sm text-[#5b6b56]">
          Pos Pupuk menerima harga HET, pos Tambahan menerima tambahan kelompok.
        </p>
      </div>

      <Toast msg={msg} onClose={() => setMsg(null)} />

      {/* Ringkasan per pos */}
      <div className="grid gap-4 sm:grid-cols-2">
        {(["Pupuk", "Tambahan"] as const).map((p) => {
          const r = ringkasan[p];
          return (
            <Card key={p}>
              <h2 className="text-sm font-semibold text-[#5b6b56]">Pos {p}</h2>
              <div className="mt-1 text-2xl font-bold text-[#1f4d2e]">
                {formatRupiah(r.saldo)}
              </div>
              <div className="mt-2 flex flex-wrap gap-4 text-xs text-[#5b6b56]">
                <span>Masuk: <strong className="text-[#166534]">{formatRupiah(r.masuk)}</strong></span>
                <span>Keluar: <strong className="text-[#a12622]">{formatRupiah(r.keluar)}</strong></span>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Form Catat Kas */}
      {bolehKas && (
        <Card>
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold">
            <Wallet className="h-4 w-4 text-[#1f4d2e]" />
            Catat Mutasi Kas
          </h2>
          <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <Label htmlFor="kas-tgl">Tanggal</Label>
              <Input
                id="kas-tgl"
                type="date"
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="kas-pos">Pos</Label>
              <Select
                id="kas-pos"
                value={pos}
                onChange={(e) => setPos(e.target.value as PosKas)}
              >
                <option value="Pupuk">Pupuk</option>
                <option value="Tambahan">Tambahan</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="kas-tipe">Jenis</Label>
              <Select
                id="kas-tipe"
                value={tipe}
                onChange={(e) => setTipe(e.target.value as TipeKas)}
              >
                <option value="keluar">Pengeluaran</option>
                <option value="masuk">Pemasukan Manual</option>
                <option value="saldo_awal">Saldo Awal Tahun</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="kas-jumlah">Jumlah (Rp)</Label>
              <Input
                id="kas-jumlah"
                type="number"
                min={1}
                value={jumlah}
                onChange={(e) => setJumlah(e.target.value)}
                required
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-4">
              <Label htmlFor="kas-ket">Keterangan</Label>
              <Input
                id="kas-ket"
                value={keterangan}
                onChange={(e) => setKeterangan(e.target.value)}
                placeholder="Contoh: Setoran ke distributor, biaya angkut..."
                required
              />
            </div>
            <div className="flex items-end">
              <Button type="submit" disabled={loading} className="w-full">
                {loading ? "Menyimpan..." : "Simpan Kas"}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Buku Kas */}
      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold">Buku Kas ({rowsWithSaldo.length})</h2>
          <Select
            value={filterPos}
            onChange={(e) => setFilterPos(e.target.value as "" | PosKas)}
            className="w-40"
          >
            <option value="">Semua Pos</option>
            <option value="Pupuk">Pos Pupuk</option>
            <option value="Tambahan">Pos Tambahan</option>
          </Select>
        </div>

        {rowsWithSaldo.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#5b6b56]">Belum ada transaksi kas.</p>
        ) : (
          <>
          <div className="divide-y divide-[#e8ede5] md:hidden">
              {rowsWithSaldo.map((it) => (
                <div key={it.id} className="py-3 text-sm">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#5b6b56]">{formatTanggal(it.tanggal)} · {it.pos}</span>
                    <span className={`font-bold ${it.tipe === "keluar" ? "text-[#a12622]" : "text-[#166534]"}`}>
                      {it.tipe === "keluar" ? "−" : "+"}{formatRupiah(it.jumlah)}
                    </span>
                  </div>
                  <div>{it.keterangan}</div>
                  <div className="text-right text-[#5b6b56]">Saldo pos {formatRupiah(it.saldoBerjalan)}</div>
                </div>
              ))}
            </div>
          <div data-tabel tabIndex={0} role="region" aria-label="Tabel data" className="hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e8ede5] text-left text-[#5b6b56]">
                  <th className="py-2 pr-3">Tanggal</th>
                  <th className="py-2 pr-3">Pos</th>
                  <th className="py-2 pr-3">Keterangan</th>
                  <th className="py-2 pr-3 text-right">Masuk</th>
                  <th className="py-2 pr-3 text-right">Keluar</th>
                  <th className="py-2 text-right">Saldo Pos</th>
                </tr>
              </thead>
              <tbody>
                {rowsWithSaldo.map((it) => (
                  <tr key={it.id} className="border-b border-[#eef2ea]">
                    <td className="py-2.5 pr-3 whitespace-nowrap">{formatTanggal(it.tanggal)}</td>
                    <td className="py-2.5 pr-3">
                      <Badge variant={it.pos === "Pupuk" ? "success" : "info"}>{it.pos}</Badge>
                    </td>
                    <td className="py-2.5 pr-3">{it.keterangan}</td>
                    <td className="py-2.5 pr-3 text-right text-[#166534] whitespace-nowrap">
                      {it.tipe !== "keluar" ? formatRupiah(it.jumlah) : "-"}
                    </td>
                    <td className="py-2.5 pr-3 text-right text-[#a12622] whitespace-nowrap">
                      {it.tipe === "keluar" ? formatRupiah(it.jumlah) : "-"}
                    </td>
                    <td className="py-2.5 text-right font-semibold whitespace-nowrap">
                      {formatRupiah(it.saldoBerjalan)}
                    </td>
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
