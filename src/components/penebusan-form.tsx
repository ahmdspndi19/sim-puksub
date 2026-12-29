"use client";

import * as React from "react";
import { createClient } from "@/lib/supabase/client";
import { hitungHargaPenebusan } from "@/lib/business";
import { formatRupiah, formatTanggal, todayWita } from "@/lib/utils";
import { Button, Card, Input, Label, Select } from "@/components/ui/primitives";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import type { AnggotaRingkas, MusimTanam, Pengaturan } from "@/lib/types";

type Pesan = { type: "ok" | "err"; text: string };

export function PenebusanForm({
  tahun, pengaturan, anggota, bolehLunas, onSelesai,
}: {
  tahun: number;
  pengaturan: Pengaturan;
  anggota: AnggotaRingkas[];
  bolehLunas: boolean;
  onSelesai: (pesan: Pesan) => void;
}) {
  const hariIni = todayWita().startsWith(String(tahun)) ? todayWita() : `${tahun}-01-01`;
  const [cari, setCari] = React.useState("");
  const [anggotaId, setAnggotaId] = React.useState("");
  const [tanggal, setTanggal] = React.useState(hariIni);
  const [mt, setMt] = React.useState<MusimTanam>("MT 1");
  const [urea, setUrea] = React.useState(0);
  const [npk, setNpk] = React.useState(0);
  const [keterangan, setKeterangan] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [confirmLunasOpen, setConfirmLunasOpen] = React.useState(false);

  // Musim tanam terakhir diingat di perangkat ini
  React.useEffect(() => {
    try {
      const v = localStorage.getItem("mt-terakhir");
      if (v === "MT 1" || v === "MT 2" || v === "MT 3") setMt(v);
    } catch {}
  }, []);

  const dipilih = anggota.find((a) => a.id === anggotaId);
  const q = cari.trim().toLowerCase();
  const cocok = q
    ? anggota.filter((a) => a.nama.toLowerCase().includes(q) || String(a.no_anggota) === q).slice(0, 8)
    : [];
  const total =
    (urea ? hitungHargaPenebusan("UREA", urea, pengaturan).total : 0) +
    (npk ? hitungHargaPenebusan("NPK", npk, pengaturan).total : 0);
  const siap = !!dipilih && urea + npk > 0 && !saving;

  function pilih(id: string) {
    setAnggotaId(id);
    setCari("");
    setUrea(0);
    setNpk(0);
  }

  async function simpan(lunas: boolean) {
    if (!dipilih) return;
    setConfirmLunasOpen(false);
    setSaving(true);
    const { data, error } = await createClient().rpc("rpc_tebus_gabungan", {
      p_tahun: tahun,
      p_tanggal: tanggal,
      p_anggota_id: dipilih.id,
      p_mt: mt,
      p_urea: urea,
      p_npk: npk,
      p_keterangan: keterangan || null,
      p_lunas: lunas,
    });
    setSaving(false);
    if (error) return onSelesai({ type: "err", text: error.message });
    const nomor = (data as { no_kuitansi: string }[]).map((t) => t.no_kuitansi).join(", ");
    onSelesai({ type: "ok", text: `${dipilih.nama}: ${lunas ? "lunas" : "tersimpan"} (${nomor}).` });
    try { localStorage.setItem("mt-terakhir", mt); } catch {}
    setAnggotaId("");
    setUrea(0);
    setNpk(0);
    setKeterangan("");
  }

  function jumlah(label: string, nilai: number, set: (n: number) => void, sisa: number) {
    const id = `tebus-${label}`;
    const ubah = (n: number) => set(Math.min(Math.max(Math.floor(n) || 0, 0), Math.max(sisa, 0)));
    return (
      <div>
        <Label htmlFor={id}>{label} (sisa {sisa})</Label>
        <div className="flex gap-2">
          <Button type="button" variant="outline" aria-label={`Kurangi ${label}`} onClick={() => ubah(nilai - 1)}>−</Button>
          <Input id={id} type="number" inputMode="numeric" min={0} max={sisa} className="min-w-0 text-center"
            value={nilai} onChange={(e) => ubah(Number(e.target.value))} />
          <Button type="button" variant="outline" aria-label={`Tambah ${label}`} onClick={() => ubah(nilai + 1)}>+</Button>
        </div>
      </div>
    );
  }

  return (
    <Card>
      <h2 className="mb-3 text-base font-bold text-[#1d2a1a]">Catat Penebusan</h2>
      <div className="max-w-xl space-y-3">
        {dipilih ? (
          <div className="flex items-center justify-between gap-2 rounded-lg bg-[#f4f6f1] p-3">
            <div className="min-w-0 font-semibold">{dipilih.no_anggota}. {dipilih.nama}</div>
            <Button type="button" variant="outline" onClick={() => pilih("")}>Ganti</Button>
          </div>
        ) : (
          <div>
            <Label htmlFor="tebus-cari">Anggota</Label>
            <Input id="tebus-cari" value={cari} autoComplete="off" placeholder="Ketik nama atau nomor..."
              onChange={(e) => setCari(e.target.value)} />
            {q && (
              <div className="mt-1 divide-y divide-[#e8ede5] rounded-lg border border-[#dfe5dc]">
                {cocok.length === 0 && <p className="p-3 text-sm text-[#5b6b56]">Tidak ditemukan.</p>}
                {cocok.map((a) => (
                  <button key={a.id} type="button" onClick={() => pilih(a.id)}
                    className="flex min-h-[48px] w-full items-center justify-between gap-2 px-3 text-left text-sm hover:bg-[#f4f6f1]">
                    <span>{a.no_anggota}. {a.nama}</span>
                    <span className="shrink-0 text-[#5b6b56]">U {a.urea_sisa} · N {a.npk_sisa}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {dipilih && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              {jumlah("UREA", urea, setUrea, dipilih.urea_sisa)}
              {jumlah("NPK", npk, setNpk, dipilih.npk_sisa)}
            </div>
            <details>
              <summary className="cursor-pointer py-2 text-sm font-medium text-[#1f4d2e]">
                {mt}, {formatTanggal(tanggal)} (ubah)
              </summary>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="tebus-mt">Musim Tanam</Label>
                <Select id="tebus-mt" value={mt} onChange={(e) => setMt(e.target.value as MusimTanam)}>
                  <option value="MT 1">MT 1</option>
                  <option value="MT 2">MT 2</option>
                  <option value="MT 3">MT 3</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="tebus-tgl">Tanggal</Label>
                <Input id="tebus-tgl" type="date" value={tanggal} min={`${tahun}-01-01`} max={`${tahun}-12-31`}
                  onChange={(e) => setTanggal(e.target.value)} />
              </div>
            </div>
            </details>
            <details>
              <summary className="cursor-pointer py-2 text-sm font-medium text-[#1f4d2e]">Tambah keterangan</summary>
              <Input aria-label="Keterangan" value={keterangan} onChange={(e) => setKeterangan(e.target.value)} />
            </details>
            <div className="sticky bottom-[calc(64px+env(safe-area-inset-bottom))] space-y-2 border-t border-[#e8ede5] bg-white py-3 md:static">
            <div className="text-lg font-bold text-[#1f4d2e]">Total: {formatRupiah(total)}</div>
            <div className="flex flex-col gap-2 sm:flex-row sm:[&>button]:flex-1">
              {bolehLunas && (
                <Button type="button" disabled={!siap} onClick={() => setConfirmLunasOpen(true)}>
                  {saving ? "Menyimpan..." : "Simpan & Lunas"}
                </Button>
              )}
              <Button type="button" variant="outline" disabled={!siap} onClick={() => simpan(false)}>
                Simpan (belum bayar)
              </Button>
            </div>
            </div>
          </>
        )}
      </div>
      <ConfirmModal
        open={confirmLunasOpen}
        title="Konfirmasi Pembayaran"
        message={
          <>
            Terima pembayaran sebesar <strong>{formatRupiah(total)}</strong> dari{" "}
            <strong>{dipilih?.nama}</strong> ({urea > 0 ? `UREA ${urea} krg` : ""}
            {urea > 0 && npk > 0 ? ", " : ""}
            {npk > 0 ? `NPK ${npk} krg` : ""})?
          </>
        }
        confirmLabel="Ya, Terima Lunas"
        loading={saving}
        onConfirm={() => simpan(true)}
        onClose={() => setConfirmLunasOpen(false)}
      />
    </Card>
  );
}
