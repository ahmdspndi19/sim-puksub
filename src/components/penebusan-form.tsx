"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { buatPathFoto } from "@/lib/foto";
import { compressImageToJpeg } from "@/lib/image";
import { createClient } from "@/lib/supabase/client";
import { hitungHargaPenebusan } from "@/lib/business";
import { formatRupiah, formatTanggal, todayWita } from "@/lib/utils";
import { Button, Card, Input, Label, Select } from "@/components/ui/primitives";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import type { AnggotaRingkas, MusimTanam, Pengaturan } from "@/lib/types";

type Pesan = { type: "ok" | "err"; text: string };

export function PenebusanForm({
  tahun, pengaturan, anggota, bolehLunas, bolehSerah, onSelesai,
}: {
  tahun: number;
  pengaturan: Pengaturan;
  anggota: AnggotaRingkas[];
  bolehLunas: boolean;
  bolehSerah: boolean;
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
  const [konfirmasi, setKonfirmasi] = React.useState(false);
  // Sengaja kosong di awal agar pengurus memilih sendiri
  const [bayar, setBayar] = React.useState<boolean | null>(null);
  const [ambil, setAmbil] = React.useState<boolean | null>(null);
  const [foto, setFoto] = React.useState<File | null>(null);
  const router = useRouter();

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
  const lunas = bolehLunas && bayar === true;
  const diambil = bolehSerah && ambil === true;
  const terpilih = (!bolehLunas || bayar !== null) && (!bolehSerah || ambil !== null);
  const siap = !!dipilih && urea + npk > 0 && terpilih && !saving;
  const status = `${lunas ? "sudah bayar" : "belum bayar"}, ${diambil ? "sudah diambil" : "belum diambil"}`;

  function kosongkanStatus() {
    setBayar(null);
    setAmbil(null);
    setFoto(null);
  }

  function pilih(id: string) {
    setAnggotaId(id);
    setCari("");
    setUrea(0);
    setNpk(0);
    kosongkanStatus();
  }

  async function simpan() {
    if (!dipilih) return;
    setKonfirmasi(false);
    setSaving(true);
    const supabase = createClient();
    const { data, error } = await supabase.rpc("rpc_tebus_gabungan", {
      p_tahun: tahun,
      p_tanggal: tanggal,
      p_anggota_id: dipilih.id,
      p_mt: mt,
      p_urea: urea,
      p_npk: npk,
      p_keterangan: keterangan || null,
      p_lunas: lunas,
    });
    if (error) {
      setSaving(false);
      return onSelesai({ type: "err", text: error.message });
    }
    const baru = data as { id: string; no_kuitansi: string }[];
    const nomor = baru.map((t) => t.no_kuitansi).join(", ");

    // Penebusan sudah tersimpan. Bila serah terima gagal, cukup tekan Serahkan di daftar.
    let gagalSerah = "";
    if (diambil) {
      try {
        let path: string | null = null;
        if (foto) {
          path = await buatPathFoto(supabase, tahun, baru[0].no_kuitansi);
          const { error: errFoto } = await supabase.storage.from("foto-serah-terima")
            .upload(path, await compressImageToJpeg(foto), { contentType: "image/jpeg", upsert: false });
          if (errFoto) throw new Error(`Gagal mengunggah foto: ${errFoto.message}`);
        }
        const { error: errSerah } = await supabase.rpc("rpc_serah_gabungan", {
          p_ids: baru.map((t) => t.id),
          p_foto_path: path,
        });
        if (errSerah) throw new Error(errSerah.message);
      } catch (err) {
        gagalSerah = err instanceof Error ? err.message : "Gagal menyimpan serah terima.";
      }
    }
    setSaving(false);
    if (gagalSerah) {
      onSelesai({
        type: "err",
        text: `Penebusan ${nomor} sudah tersimpan, jangan diinput ulang. Serah terima gagal: ${gagalSerah}`,
      });
      router.refresh();
    } else {
      onSelesai({ type: "ok", text: `${dipilih.nama}: ${status} (${nomor}).` });
    }
    try { localStorage.setItem("mt-terakhir", mt); } catch {}
    setAnggotaId("");
    setUrea(0);
    setNpk(0);
    setKeterangan("");
    kosongkanStatus();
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

  function pilihan(judul: string, nilai: boolean | null, set: (v: boolean) => void, ya: string, tidak: string) {
    return (
      <fieldset>
        <legend className="mb-1 text-sm font-medium text-[#374632]">{judul}</legend>
        <div className="grid grid-cols-2 gap-2">
          {([[true, ya], [false, tidak]] as const).map(([v, label]) => (
            <Button key={label} type="button" aria-pressed={nilai === v}
              variant={nilai === v ? "primary" : "outline"} onClick={() => set(v)}>
              {nilai === v ? `✓ ${label}` : label}
            </Button>
          ))}
        </div>
      </fieldset>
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
            {bolehLunas && pilihan("Pembayaran", bayar, setBayar, "Sudah bayar", "Belum bayar")}
            {bolehSerah && pilihan("Pupuk", ambil, setAmbil, "Sudah diambil", "Belum diambil")}
            {diambil && (
              <div>
                <Label htmlFor="tebus-foto">Foto bukti (opsional)</Label>
                <input id="tebus-foto" type="file" accept="image/*" capture="environment"
                  className="w-full py-2 text-sm" onChange={(e) => setFoto(e.target.files?.[0] ?? null)} />
              </div>
            )}
            <div className="sticky bottom-[calc(64px+env(safe-area-inset-bottom))] space-y-2 border-t border-[#e8ede5] bg-white py-3 md:static">
              <div className="text-lg font-bold text-[#1f4d2e]">Total: {formatRupiah(total)}</div>
              {urea + npk > 0 && !terpilih && (
                <p className="text-sm text-[#5b6b56]">Pilih status di atas untuk menyimpan.</p>
              )}
              <Button type="button" className="w-full" disabled={!siap} onClick={() => setKonfirmasi(true)}>
                {saving ? "Menyimpan..." : "Simpan"}
              </Button>
            </div>
          </>
        )}
      </div>
      <ConfirmModal
        open={konfirmasi}
        title="Periksa Sebelum Simpan"
        message={
          <>
            <strong>{dipilih?.nama}</strong>: {urea > 0 ? `UREA ${urea} krg` : ""}
            {urea > 0 && npk > 0 ? ", " : ""}
            {npk > 0 ? `NPK ${npk} krg` : ""}, <strong>{formatRupiah(total)}</strong>.<br />
            Status: <strong>{status}</strong>
            {diambil && !lunas ? " (kasbon)" : ""}.
          </>
        }
        confirmLabel="Ya, Simpan"
        loading={saving}
        onConfirm={() => simpan()}
        onClose={() => setKonfirmasi(false)}
      />
    </Card>
  );
}
