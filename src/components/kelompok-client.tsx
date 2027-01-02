"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import type { Kelompok } from "@/lib/types";
import { createClient } from "@/lib/supabase/client";
import { Badge, Button, Card, Input, Label } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/modal";
import { Toast } from "@/components/ui/toast";

export function KelompokClient({ aktifId, daftar }: { aktifId: string; daftar: Kelompok[] }) {
  const router = useRouter();
  const supabase = createClient();
  const [open, setOpen] = React.useState(false);
  const [editId, setEditId] = React.useState<string | null>(null);
  const [nama, setNama] = React.useState("");
  const [desa, setDesa] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [msg, setMsg] = React.useState<{ type: "ok" | "err"; text: string } | null>(null);

  function bukaForm(k?: Kelompok) {
    setEditId(k?.id ?? null);
    setNama(k?.nama ?? "");
    setDesa(k?.desa ?? "");
    setMsg(null);
    setOpen(true);
  }

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMsg(null);
    const { error } = await supabase.rpc("rpc_simpan_kelompok", {
      p_nama: nama,
      p_desa: desa,
      p_id: editId,
    });
    setLoading(false);
    setOpen(false);
    if (error) {
      setMsg({ type: "err", text: error.message });
      return;
    }
    setMsg({ type: "ok", text: `Kelompok ${nama.trim()} berhasil disimpan.` });
    router.refresh();
  }

  async function pilih(id: string) {
    setLoading(true);
    const { error } = await supabase.rpc("rpc_pilih_kelompok", { p_id: id });
    if (error) {
      setLoading(false);
      setMsg({ type: "err", text: error.message });
      return;
    }
    // Muat ulang penuh agar tidak ada data kelompok sebelumnya yang tersisa di layar
    window.location.replace("/");
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-[#1d2a1a]">Kelompok Tani</h1>
          <p className="text-sm text-[#5b6b56]">
            Buka sebuah kelompok untuk mengelola anggota, data, dan penggunanya.
          </p>
        </div>
        <Button onClick={() => bukaForm()}>
          <Plus className="h-4 w-4" />
          Tambah Kelompok
        </Button>
      </div>

      <Toast msg={msg} onClose={() => setMsg(null)} />

      <Card>
        <div className="divide-y divide-[#e8ede5]">
          {daftar.map((k) => (
            <div key={k.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <div className="min-w-0">
                <div className="font-semibold">{k.nama}</div>
                <div className="text-[#5b6b56]">{k.desa || "-"}</div>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => bukaForm(k)}>
                  Ubah
                </Button>
                {k.id === aktifId ? (
                  <Badge variant="success">Sedang dibuka</Badge>
                ) : (
                  <Button size="sm" disabled={loading} onClick={() => pilih(k.id)}>
                    Buka
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title={editId ? "Ubah Kelompok" : "Tambah Kelompok"}>
        <form onSubmit={simpan} className="space-y-3">
          <div>
            <Label htmlFor="k-nama">Nama Kelompok Tani</Label>
            <Input id="k-nama" value={nama} onChange={(e) => setNama(e.target.value)} required />
          </div>
          <div>
            <Label htmlFor="k-desa">Desa / Kelurahan (opsional)</Label>
            <Input id="k-desa" value={desa} onChange={(e) => setDesa(e.target.value)} />
          </div>
          <div className="flex gap-2 pt-2">
            <Button type="submit" disabled={loading} className="flex-1">
              {loading ? "Menyimpan..." : "Simpan"}
            </Button>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Batal
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
