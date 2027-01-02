"use client";

import { Toast } from "@/components/ui/toast";
import * as React from "react";
import { useRouter } from "next/navigation";
import { UserPlus, Edit2, Trash2 } from "lucide-react";
import type { Kelompok, Profile, UserRole } from "@/lib/types";
import { Badge, Button, Card, Input, Label, Select } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/modal";
import { PasswordInput } from "@/components/ui/password-input";
import { ConfirmModal } from "@/components/ui/confirm-modal";

const PERAN: Record<UserRole, { label: string; hak: string }> = {
  admin: { label: "Admin", hak: "Semua akses, termasuk anggota, harga, pengguna, backup, dan reset." },
  ketua: { label: "Ketua", hak: "Penebusan, terima uang, kas, stok masuk, dan serah terima." },
  sekretaris: { label: "Sekretaris", hak: "Penebusan, terima uang, kas, stok masuk, dan serah terima." },
  bendahara: { label: "Bendahara", hak: "Penebusan, terima uang, kas, dan batalkan transaksi yang belum diserahkan." },
  petugas: { label: "Petugas", hak: "Penebusan, stok masuk, dan serah terima." },
  viewer: { label: "Viewer", hak: "Hanya melihat Beranda dan Laporan." },
};
const DAFTAR_PERAN = Object.keys(PERAN) as UserRole[];

export function PenggunaClient({
  currentUserId,
  initialUsers,
  kelompokId,
  kelompokList,
}: {
  currentUserId: string;
  initialUsers: Profile[];
  kelompokId: string;
  /** Kosong untuk admin biasa */
  kelompokList: Kelompok[];
}) {
  const router = useRouter();
  const [filterPeran, setFilterPeran] = React.useState<UserRole | "">("");
  const [hapus, setHapus] = React.useState<Profile | null>(null);
  const [menghapus, setMenghapus] = React.useState(false);
  const [users, setUsers] = React.useState<Profile[]>(initialUsers);
  const [open, setOpen] = React.useState(false);
  const [editId, setEditId] = React.useState<string | null>(null);
  const [username, setUsername] = React.useState("");
  const [nama, setNama] = React.useState("");
  const [peran, setPeran] = React.useState<UserRole>("ketua");
  const [aktif, setAktif] = React.useState(true);
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [msg, setMsg] = React.useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function reload() {
    const res = await fetch(`/api/pengguna?kelompok=${kelompokId}`);
    const json = await res.json();
    if (res.ok && json.data) setUsers(json.data);
  }

  function openNew() {
    setEditId(null);
    setUsername("");
    setNama("");
    setPeran("ketua");
    setAktif(true);
    setPassword("");
    setOpen(true);
  }

  function openEdit(u: Profile) {
    setEditId(u.id);
    setUsername(u.username);
    setNama(u.nama);
    setPeran(u.peran);
    setAktif(u.aktif);
    setPassword("");
    setOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch("/api/pengguna", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editId || undefined,
          kelompok_id: kelompokList.length ? kelompokId : undefined,
          username: username.trim().toLowerCase(),
          nama: nama.trim(),
          peran,
          aktif,
          password: password || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menyimpan pengguna.");
      setMsg({ type: "ok", text: "Data pengguna berhasil disimpan." });
      setOpen(false);
      await reload();
    } catch (err) {
      setMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Gagal menyimpan.",
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleHapus() {
    if (!hapus) return;
    setMenghapus(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/pengguna?id=${hapus.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menghapus pengguna.");
      setMsg({ type: "ok", text: `Pengguna ${hapus.username} dihapus.` });
      await reload();
    } catch (err) {
      setMsg({ type: "err", text: err instanceof Error ? err.message : "Gagal menghapus." });
    } finally {
      setMenghapus(false);
      setHapus(null);
    }
  }

  const tampil = filterPeran ? users.filter((u) => u.peran === filterPeran) : users;
  const kelompok = kelompokList.find((k) => k.id === kelompokId);
  const bisaHapus = (u: Profile) => u.id !== currentUserId && !u.super_admin;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-[#1d2a1a]">Kelola Pengguna</h1>
          <p className="text-sm text-[#5b6b56]">
            Tambah pengurus, atur peran, nonaktifkan akun, atau reset password. Ketua dan Sekretaris
            dapat menginput data; kontrol penuh hanya untuk Admin.
          </p>
        </div>
        <Button onClick={openNew}>
          <UserPlus className="h-4 w-4" />
          Tambah Pengguna
        </Button>
      </div>

      <Toast msg={msg} onClose={() => setMsg(null)} />

      <div className="grid gap-3 sm:max-w-xl sm:grid-cols-2">
        {kelompokList.length > 0 && (
          <div>
            <Label htmlFor="f-kelompok">Kelompok</Label>
            <Select
              id="f-kelompok"
              value={kelompokId}
              onChange={(e) => router.push(`/pengguna?kelompok=${e.target.value}`)}
            >
              {kelompokList.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama}
                  {k.aktif ? "" : " (nonaktif)"}
                </option>
              ))}
            </Select>
          </div>
        )}
        <div>
          <Label htmlFor="f-peran">Saring peran</Label>
          <Select id="f-peran" value={filterPeran} onChange={(e) => setFilterPeran(e.target.value as UserRole | "")}>
            <option value="">Semua peran ({users.length})</option>
            {DAFTAR_PERAN.map((p) => (
              <option key={p} value={p}>
                {PERAN[p].label} ({users.filter((u) => u.peran === p).length})
              </option>
            ))}
          </Select>
        </div>
      </div>
      {kelompok && kelompok.aktif === false && (
        <p className="text-sm text-[#92400e]">
          Kelompok ini nonaktif. Akunnya baru bisa masuk setelah kelompok diaktifkan.
        </p>
      )}

      <Card>
        <>
        {tampil.length === 0 && (
          <p className="py-6 text-center text-sm text-[#5b6b56]">Belum ada pengguna.</p>
        )}
        <div className="divide-y divide-[#e8ede5] md:hidden">
            {tampil.map((u) => (
              <div key={u.id} className="flex items-center justify-between gap-2 py-3 text-sm">
                <div className="min-w-0">
                  <div className="font-semibold">{u.nama}{u.id === currentUserId ? " (Anda)" : ""}</div>
                  <div className="text-[#5b6b56]">{u.username} · {u.peran} · {u.aktif ? "Aktif" : "Nonaktif"}</div>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button size="sm" variant="outline" onClick={() => openEdit(u)}>Ubah / Reset</Button>
                  {bisaHapus(u) && (
                    <Button size="sm" variant="danger" aria-label={`Hapus ${u.username}`} onClick={() => setHapus(u)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        <div data-tabel tabIndex={0} role="region" aria-label="Tabel data" className="hidden overflow-x-auto md:block">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#e8ede5] text-left text-[#5b6b56]">
                <th className="py-2 pr-3">Username</th>
                <th className="py-2 pr-3">Nama</th>
                <th className="py-2 pr-3">Peran</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {tampil.map((u) => (
                <tr key={u.id} className="border-b border-[#eef2ea]">
                  <td className="py-2.5 pr-3 font-mono font-semibold">{u.username}</td>
                  <td className="py-2.5 pr-3">
                    {u.nama}{" "}
                    {u.id === currentUserId && (
                      <span className="text-xs text-[#5b6b56]">(Anda)</span>
                    )}
                  </td>
                  <td className="py-2.5 pr-3 capitalize">{u.peran}</td>
                  <td className="py-2.5 pr-3">
                    <Badge variant={u.aktif ? "success" : "danger"}>
                      {u.aktif ? "Aktif" : "Nonaktif"}
                    </Badge>
                  </td>
                  <td className="py-2.5 text-right">
                    <Button size="sm" variant="outline" onClick={() => openEdit(u)}>
                      <Edit2 className="h-3.5 w-3.5" />
                      Ubah / Reset
                    </Button>
                    {bisaHapus(u) && (
                      <Button size="sm" variant="danger" className="ml-2" onClick={() => setHapus(u)}>
                        <Trash2 className="h-3.5 w-3.5" />
                        Hapus
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      </Card>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editId ? "Ubah Pengguna / Reset Password" : "Tambah Pengguna Baru"}
      >
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <Label htmlFor="u-user">Username</Label>
            <Input
              id="u-user"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={Boolean(editId)}
              autoCapitalize="none"
              placeholder="min. 3 karakter (a-z, 0-9, ., _)"
              required
            />
          </div>
          <div>
            <Label htmlFor="u-nama">Nama Lengkap</Label>
            <Input
              id="u-nama"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="u-peran">Peran</Label>
              <Select
                id="u-peran"
                value={peran}
                onChange={(e) => setPeran(e.target.value as UserRole)}
                disabled={editId === currentUserId}
              >
                {DAFTAR_PERAN.map((p) => (
                  <option key={p} value={p}>
                    {PERAN[p].label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="u-aktif">Status</Label>
              <Select
                id="u-aktif"
                value={aktif ? "ya" : "tidak"}
                onChange={(e) => setAktif(e.target.value === "ya")}
                disabled={editId === currentUserId}
              >
                <option value="ya">Aktif</option>
                <option value="tidak">Nonaktif</option>
              </Select>
            </div>
          </div>
          <p className="text-xs text-[#5b6b56]">Hak akses: {PERAN[peran].hak}</p>
          <div>
            <Label htmlFor="u-pwd">
              Password {editId ? "(kosongkan jika tidak direset)" : "(min. 8 karakter)"}
            </Label>
            <PasswordInput
              id="u-pwd"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              required={!editId}
              autoComplete="new-password"
            />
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

      <ConfirmModal
        open={Boolean(hapus)}
        title="Hapus Pengguna"
        message={
          <>
            Hapus akun <strong>{hapus?.username}</strong> ({hapus?.nama}) secara permanen?
          </>
        }
        confirmLabel="Ya, Hapus"
        danger
        loading={menghapus}
        onConfirm={handleHapus}
        onClose={() => setHapus(null)}
      />
    </div>
  );
}
