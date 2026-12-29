"use client";

import { Toast } from "@/components/ui/toast";
import * as React from "react";
import { UserPlus, Edit2 } from "lucide-react";
import type { Profile, UserRole } from "@/lib/types";
import { Badge, Button, Card, Input, Label, Select } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/modal";
import { PasswordInput } from "@/components/ui/password-input";

export function PenggunaClient({
  currentUserId,
  initialUsers,
}: {
  currentUserId: string;
  initialUsers: Profile[];
}) {
  const [users, setUsers] = React.useState<Profile[]>(initialUsers);
  const [open, setOpen] = React.useState(false);
  const [editId, setEditId] = React.useState<string | null>(null);
  const [username, setUsername] = React.useState("");
  const [nama, setNama] = React.useState("");
  const [peran, setPeran] = React.useState<UserRole>("petugas");
  const [aktif, setAktif] = React.useState(true);
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [msg, setMsg] = React.useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function reload() {
    const res = await fetch("/api/pengguna");
    const json = await res.json();
    if (res.ok && json.data) setUsers(json.data);
  }

  function openNew() {
    setEditId(null);
    setUsername("");
    setNama("");
    setPeran("petugas");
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-[#1d2a1a]">Kelola Pengguna</h1>
          <p className="text-sm text-[#5b6b56]">
            Tambah pengurus, atur peran, nonaktifkan akun, atau reset password.
          </p>
        </div>
        <Button onClick={openNew}>
          <UserPlus className="h-4 w-4" />
          Tambah Pengguna
        </Button>
      </div>

      <Toast msg={msg} onClose={() => setMsg(null)} />

      <Card>
        <>
        <div className="divide-y divide-[#e8ede5] md:hidden">
            {users.map((u) => (
              <div key={u.id} className="flex items-center justify-between gap-2 py-3 text-sm">
                <div className="min-w-0">
                  <div className="font-semibold">{u.nama}{u.id === currentUserId ? " (Anda)" : ""}</div>
                  <div className="text-[#5b6b56]">{u.username} · {u.peran} · {u.aktif ? "Aktif" : "Nonaktif"}</div>
                </div>
                <Button size="sm" variant="outline" onClick={() => openEdit(u)}>Ubah / Reset</Button>
              </div>
            ))}
          </div>
        <div className="hidden overflow-x-auto md:block">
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
              {users.map((u) => (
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
                <option value="admin">Admin</option>
                <option value="bendahara">Bendahara</option>
                <option value="petugas">Petugas</option>
                <option value="viewer">Viewer</option>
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
    </div>
  );
}
