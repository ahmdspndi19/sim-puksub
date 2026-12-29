"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Lock, Unlock, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Musim, Pengaturan } from "@/lib/types";
import { Badge, Button, Card, Input, Label } from "@/components/ui/primitives";

export function PengaturanClient({
  tahun,
  pengaturan,
  musimList,
}: {
  tahun: number;
  pengaturan: Pengaturan;
  musimList: Musim[];
}) {
  const router = useRouter();
  const supabase = createClient();

  const [kgPerKarung, setKgPerKarung] = React.useState(String(pengaturan.kg_per_karung));
  const [hetUrea, setHetUrea] = React.useState(String(pengaturan.het_urea));
  const [hetNpk, setHetNpk] = React.useState(String(pengaturan.het_npk));
  const [tambahan, setTambahan] = React.useState(String(pengaturan.tambahan));
  const [minKarung, setMinKarung] = React.useState(String(pengaturan.min_karung));
  const [maksKarung, setMaksKarung] = React.useState(String(pengaturan.maks_karung_per_hari));
  const [tahunBaru, setTahunBaru] = React.useState(String(tahun + 1));
  const [bawaSaldo, setBawaSaldo] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [msg, setMsg] = React.useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    const { error } = await supabase
      .from("pengaturan")
      .update({
        kg_per_karung: Number(kgPerKarung),
        het_urea: Number(hetUrea),
        het_npk: Number(hetNpk),
        tambahan: Number(tambahan),
        min_karung: Number(minKarung),
        maks_karung_per_hari: Number(maksKarung),
      })
      .eq("tahun", tahun);
    setSaving(false);
    if (error) setMsg({ type: "err", text: error.message });
    else {
      setMsg({ type: "ok", text: `Pengaturan tahun ${tahun} berhasil diperbarui.` });
      router.refresh();
    }
  }

  async function handleBukaMusim(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    const { error } = await supabase.rpc("rpc_buka_musim_baru", {
      p_tahun_baru: Number(tahunBaru),
      p_salin_dari_tahun: tahun,
      p_bawa_saldo_kas: bawaSaldo,
    });
    setSaving(false);
    if (error) setMsg({ type: "err", text: error.message });
    else {
      setMsg({ type: "ok", text: `Musim ${tahunBaru} berhasil dibuka.` });
      router.refresh();
    }
  }

  async function toggleKunci(m: Musim) {
    const { error } = await supabase
      .from("musim")
      .update({ terkunci: !m.terkunci })
      .eq("tahun", m.tahun);
    if (error) setMsg({ type: "err", text: error.message });
    else {
      setMsg({
        type: "ok",
        text: `Musim ${m.tahun} ${m.terkunci ? "dibuka kembali" : "dikunci"}.`,
      });
      router.refresh();
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#1d2a1a]">Pengaturan ({tahun})</h1>
        <p className="text-sm text-[#5b6b56]">
          Atur harga, berat karung, batas penebusan, serta kelola musim tahunan.
        </p>
      </div>

      {msg && (
        <div
          className={`rounded-xl px-4 py-3 text-sm font-medium ${
            msg.type === "ok"
              ? "bg-[#dcfce7] text-[#166534]"
              : "bg-[#fee2e2] text-[#991b1b]"
          }`}
        >
          {msg.text}
        </div>
      )}

      <Card>
        <h2 className="mb-3 text-base font-bold">Harga & Aturan Penebusan ({tahun})</h2>
        <form onSubmit={handleSave} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <Label htmlFor="p-urea">HET Urea (Rp / karung)</Label>
            <Input
              id="p-urea"
              type="number"
              min={0}
              value={hetUrea}
              onChange={(e) => setHetUrea(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="p-npk">HET NPK (Rp / karung)</Label>
            <Input
              id="p-npk"
              type="number"
              min={0}
              value={hetNpk}
              onChange={(e) => setHetNpk(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="p-tambahan">Tambahan Kelompok (Rp / karung)</Label>
            <Input
              id="p-tambahan"
              type="number"
              min={0}
              value={tambahan}
              onChange={(e) => setTambahan(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="p-kg">Berat per Karung (kg)</Label>
            <Input
              id="p-kg"
              type="number"
              min={1}
              value={kgPerKarung}
              onChange={(e) => setKgPerKarung(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="p-min">Minimal Karung</Label>
            <Input
              id="p-min"
              type="number"
              min={1}
              value={minKarung}
              onChange={(e) => setMinKarung(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="p-maks">Maksimal Karung / Anggota / Hari</Label>
            <Input
              id="p-maks"
              type="number"
              min={1}
              value={maksKarung}
              onChange={(e) => setMaksKarung(e.target.value)}
              required
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <Button type="submit" disabled={saving}>
              {saving ? "Menyimpan..." : "Simpan Pengaturan"}
            </Button>
          </div>
        </form>
      </Card>

      <Card>
        <h2 className="mb-3 text-base font-bold">Buka Musim Baru</h2>
        <form onSubmit={handleBukaMusim} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3 sm:items-end">
            <div>
              <Label htmlFor="m-baru">Tahun Baru</Label>
              <Input
                id="m-baru"
                type="number"
                min={2020}
                max={2100}
                value={tahunBaru}
                onChange={(e) => setTahunBaru(e.target.value)}
                required
              />
            </div>
            <label className="flex min-h-[44px] items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={bawaSaldo}
                onChange={(e) => setBawaSaldo(e.target.checked)}
                className="h-4 w-4 accent-[#1f4d2e]"
              />
              Bawa saldo kas dari {tahun}
            </label>
            <Button type="submit" disabled={saving}>
              <Plus className="h-4 w-4" />
              Buka Musim
            </Button>
          </div>
          <p className="text-xs text-[#5b6b56]">
            Daftar anggota aktif RDKK dan harga dari tahun {tahun} akan disalin ke musim baru.
          </p>
        </form>
      </Card>

      <Card>
        <h2 className="mb-3 text-base font-bold">Daftar Musim</h2>
        <div className="space-y-2">
          {musimList.map((m) => (
            <div
              key={m.tahun}
              className="flex items-center justify-between rounded-lg border border-[#e8ede5] p-3"
            >
              <div className="flex items-center gap-2">
                <span className="text-base font-bold">{m.tahun}</span>
                {m.aktif && <Badge variant="success">Aktif</Badge>}
                {m.terkunci && <Badge variant="warning">Terkunci</Badge>}
              </div>
              <Button size="sm" variant="outline" onClick={() => toggleKunci(m)}>
                {m.terkunci ? (
                  <>
                    <Unlock className="h-4 w-4" /> Buka Kunci
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" /> Kunci Musim
                  </>
                )}
              </Button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
