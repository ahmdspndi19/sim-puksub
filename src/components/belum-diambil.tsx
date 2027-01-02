"use client";

import * as React from "react";
import { createClient } from "@/lib/supabase/client";
import { buatPathFoto } from "@/lib/foto";
import { compressImageToJpeg } from "@/lib/image";
import { Button, Card, Input, Label } from "@/components/ui/primitives";
import type { TransaksiDetail } from "@/lib/types";

type Pesan = { type: "ok" | "err"; text: string };

const karung = (rows: TransaksiDetail[], jenis: "UREA" | "NPK") =>
  rows.filter((t) => t.jenis === jenis).reduce((s, t) => s + t.karung, 0);

export function BelumDiambil({
  tahun, transaksi, bolehSerah, onSelesai,
}: {
  tahun: number;
  transaksi: TransaksiDetail[];
  bolehSerah: boolean;
  onSelesai: (pesan: Pesan) => void;
}) {
  const [cari, setCari] = React.useState("");
  const [buka, setBuka] = React.useState("");
  const [foto, setFoto] = React.useState<File | null>(null);
  const [fotoPreview, setFotoPreview] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!foto) {
      setFotoPreview(null);
      return;
    }
    const url = URL.createObjectURL(foto);
    setFotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [foto]);

  const menunggu = transaksi.filter(
    (t) => !t.dibatalkan_pada && t.status_bayar === "Sudah" && t.status_terima !== "Sudah"
  );
  const perAnggota = new Map<string, TransaksiDetail[]>();
  for (const t of menunggu) perAnggota.set(t.anggota_id, [...(perAnggota.get(t.anggota_id) ?? []), t]);
  const daftar = [...perAnggota.values()]
    .filter((rows) => rows[0].anggota_nama.toLowerCase().includes(cari.trim().toLowerCase()))
    .sort((a, b) => a[0].anggota_nama.localeCompare(b[0].anggota_nama));

  async function serahkan(rows: TransaksiDetail[]) {
    setSaving(true);
    try {
      const supabase = createClient();
      let path: string | null = null;
      if (foto) {
        path = await buatPathFoto(supabase, tahun, rows[0].no_kuitansi);
        const { error } = await supabase.storage.from("foto-serah-terima")
          .upload(path, await compressImageToJpeg(foto), { contentType: "image/jpeg", upsert: false });
        if (error) throw new Error(`Gagal mengunggah foto: ${error.message}`);
      }
      const { error } = await supabase.rpc("rpc_serah_gabungan", {
        p_ids: rows.map((t) => t.id),
        p_foto_path: path,
      });
      if (error) throw new Error(error.message);
      setBuka("");
      setFoto(null);
      onSelesai({ type: "ok", text: `Pupuk ${rows[0].anggota_nama} sudah diserahkan.` });
    } catch (err) {
      onSelesai({ type: "err", text: err instanceof Error ? err.message : "Gagal menyerahkan pupuk." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <p className="mb-3 text-sm font-semibold text-[#1d2a1a]">
        {perAnggota.size} orang · UREA {karung(menunggu, "UREA")}, NPK {karung(menunggu, "NPK")} karung
      </p>
      <Input aria-label="Cari nama" placeholder="Cari nama..." value={cari} onChange={(e) => setCari(e.target.value)} />
      {daftar.length === 0 && (
        <p className="py-8 text-center text-sm text-[#5b6b56]">Tidak ada pupuk yang menunggu diambil.</p>
      )}
      <div className="mt-3 space-y-2">
        {daftar.map((rows) => {
          const id = rows[0].anggota_id;
          return (
            <div key={id} className="rounded-lg border border-[#e8ede5] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold">{rows[0].anggota_nama}</div>
                  <div className="text-sm text-[#5b6b56]">
                    UREA {karung(rows, "UREA")} · NPK {karung(rows, "NPK")} karung
                  </div>
                </div>
                {bolehSerah && buka !== id && (
                  <Button type="button" onClick={() => { setBuka(id); setFoto(null); }}>Serahkan</Button>
                )}
              </div>
              {buka === id && (
                <div className="mt-3 space-y-2">
                  <Label htmlFor={`foto-${id}`}>Foto bukti (opsional)</Label>
                  <input id={`foto-${id}`} type="file" accept="image/*" capture="environment" className="w-full min-h-[44px] py-2 text-sm"
                    onChange={(e) => setFoto(e.target.files?.[0] ?? null)} />
                  {fotoPreview && (
                    <div className="flex items-start gap-3">
                      <img src={fotoPreview} alt="Pratinjau foto bukti" className="h-24 w-24 rounded-lg border border-[#dfe5dc] object-cover" />
                      <Button type="button" variant="outline" size="sm" onClick={() => setFoto(null)}>Hapus foto</Button>
                    </div>
                  )}
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Button type="button" disabled={saving} onClick={() => serahkan(rows)}>
                      {saving ? "Menyimpan..." : "Ya, sudah diterima"}
                    </Button>
                    <Button type="button" variant="outline" disabled={saving} onClick={() => setBuka("")}>Batal</Button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
