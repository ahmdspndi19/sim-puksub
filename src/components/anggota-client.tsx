"use client";

import { Toast } from "@/components/ui/toast";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as XLSX from "xlsx";
import {
  Search,
  Upload,
  Download,
  AlertTriangle,
  Plus,
  Edit2,
  UserX,
  CheckCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { downloadExcelBrowser } from "@/lib/excel";
import { canPerform } from "@/lib/types";
import type { AnggotaRingkas, RdkkImportRow, UserRole } from "@/lib/types";
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
} from "@/components/ui/primitives";
import { Modal } from "@/components/ui/modal";
import { ConfirmModal } from "@/components/ui/confirm-modal";

export function AnggotaClient({
  tahun,
  role,
  terkunci,
  anggota,
  jatahKelompok,
}: {
  tahun: number;
  role: UserRole;
  terkunci: boolean;
  anggota: AnggotaRingkas[];
  jatahKelompok: { urea_karung: number; npk_karung: number } | null;
}) {
  const router = useRouter();
  const supabase = createClient();
  const isAdmin = canPerform(role, "anggota") && !terkunci;

  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"semua" | "aktif" | "nonaktif" | "cek">("semua");
  const [nonaktifTarget, setNonaktifTarget] = React.useState<AnggotaRingkas | null>(null);
  const [nonaktifLoading, setNonaktifLoading] = React.useState(false);
  const [msg, setMsg] = React.useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Jatah kelompok
  const [kelUrea, setKelUrea] = React.useState(String(jatahKelompok?.urea_karung ?? 0));
  const [kelNpk, setKelNpk] = React.useState(String(jatahKelompok?.npk_karung ?? 0));
  const [kelLoading, setKelLoading] = React.useState(false);

  // Form tambah / ubah anggota
  const [formOpen, setFormOpen] = React.useState(false);
  const [editId, setEditId] = React.useState<string | null>(null);
  const [fNo, setFNo] = React.useState("");
  const [fNama, setFNama] = React.useState("");
  const [fNik, setFNik] = React.useState("");
  const [fHp, setFHp] = React.useState("");
  const [fAlamat, setFAlamat] = React.useState("");
  const [fLuas, setFLuas] = React.useState("0");
  const [fUrea, setFUrea] = React.useState("0");
  const [fNpk, setFNpk] = React.useState("0");
  const [fLoading, setFLoading] = React.useState(false);

  // Modal impor Excel/CSV
  const [importOpen, setImportOpen] = React.useState(false);
  const [importPreview, setImportPreview] = React.useState<RdkkImportRow[]>([]);
  const [importErr, setImportErr] = React.useState("");
  const [importLoading, setImportLoading] = React.useState(false);

  const filtered = anggota.filter((a) => {
    if (statusFilter === "aktif" && !a.aktif) return false;
    if (statusFilter === "nonaktif" && a.aktif) return false;
    if (statusFilter === "cek" && !a.perlu_cek_jatah) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      a.nama.toLowerCase().includes(q) ||
      String(a.no_anggota).includes(q) ||
      a.nik_tampil.toLowerCase().includes(q)
    );
  });

  const totalDibagiUrea = anggota.reduce((s, a) => s + a.urea_jatah, 0);
  const totalDibagiNpk = anggota.reduce((s, a) => s + a.npk_jatah, 0);

  async function handleSimpanKelompok(e: React.FormEvent) {
    e.preventDefault();
    setKelLoading(true);
    setMsg(null);
    const { error } = await supabase.rpc("rpc_simpan_jatah_kelompok", {
      p_tahun: tahun,
      p_urea: Number(kelUrea),
      p_npk: Number(kelNpk),
    });
    setKelLoading(false);
    if (error) {
      setMsg({ type: "err", text: error.message });
    } else {
      setMsg({ type: "ok", text: "Jatah kelompok berhasil disimpan." });
      router.refresh();
    }
  }

  function openAdd() {
    const nextNo = anggota.reduce((m, a) => Math.max(m, a.no_anggota), 0) + 1;
    setEditId(null);
    setFNo(String(nextNo));
    setFNama("");
    setFNik("");
    setFHp("");
    setFAlamat("");
    setFLuas("0");
    setFUrea("0");
    setFNpk("0");
    setFormOpen(true);
  }

  function openEdit(a: AnggotaRingkas) {
    setEditId(a.id);
    setFNo(String(a.no_anggota));
    setFNama(a.nama);
    setFNik("");
    setFHp(a.no_hp ?? "");
    setFAlamat(a.alamat ?? "");
    setFLuas(String(a.luas_ha));
    setFUrea(String(a.urea_jatah));
    setFNpk(String(a.npk_jatah));
    setFormOpen(true);
  }

  async function handleSimpanAnggota(e: React.FormEvent) {
    e.preventDefault();
    setFLoading(true);
    setMsg(null);
    try {
      let targetId = editId;

      if (!targetId) {
        if (!/^[0-9]{16}$/.test(fNik.trim())) {
          throw new Error("NIK wajib 16 digit angka untuk anggota baru.");
        }
        const { data: created, error: aErr } = await supabase
          .from("anggota")
          .insert({
            nik: fNik.trim(),
            nama: fNama.trim(),
            no_hp: fHp.trim() || null,
            alamat: fAlamat.trim() || null,
            aktif: true,
          })
          .select("id")
          .single();
        if (aErr || !created) throw new Error(aErr?.message || "Gagal menambah anggota.");
        targetId = created.id;

        const { error: rErr } = await supabase.from("rdkk").insert({
          tahun,
          anggota_id: targetId,
          no_anggota: Number(fNo),
          luas_ha: Number(fLuas) || 0,
        });
        if (rErr) throw new Error(rErr.message);
      } else {
        const updatePayload: Record<string, unknown> = {
          nama: fNama.trim(),
          no_hp: fHp.trim() || null,
          alamat: fAlamat.trim() || null,
        };
        if (fNik.trim()) {
          if (!/^[0-9]{16}$/.test(fNik.trim())) {
            throw new Error("NIK harus tepat 16 digit angka.");
          }
          updatePayload.nik = fNik.trim();
        }
        const { error: uErr } = await supabase
          .from("anggota")
          .update(updatePayload)
          .eq("id", targetId);
        if (uErr) throw new Error(uErr.message);

        const { error: rErr } = await supabase
          .from("rdkk")
          .update({ no_anggota: Number(fNo), luas_ha: Number(fLuas) || 0 })
          .eq("tahun", tahun)
          .eq("anggota_id", targetId);
        if (rErr) throw new Error(rErr.message);
      }

      // Simpan jatah lewat RPC (validasi >= sudah ditebus & <= jatah kelompok)
      const { error: jErr } = await supabase.rpc("rpc_simpan_jatah_anggota", {
        p_tahun: tahun,
        p_anggota_id: targetId,
        p_urea: Number(fUrea),
        p_npk: Number(fNpk),
      });
      if (jErr) throw new Error(jErr.message);

      setMsg({ type: "ok", text: `Data anggota ${fNama} berhasil disimpan.` });
      setFormOpen(false);
      router.refresh();
    } catch (err) {
      setMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Gagal menyimpan anggota.",
      });
    } finally {
      setFLoading(false);
    }
  }

  async function toggleAktif(a: AnggotaRingkas) {
    if (a.aktif) {
      setNonaktifTarget(a);
      return;
    }
    await eksekusiToggleAktif(a);
  }

  async function eksekusiToggleAktif(a: AnggotaRingkas) {
    setNonaktifLoading(true);
    const { error } = await supabase
      .from("anggota")
      .update({ aktif: !a.aktif })
      .eq("id", a.id);
    setNonaktifLoading(false);
    setNonaktifTarget(null);
    if (error) {
      setMsg({ type: "err", text: error.message });
    } else {
      setMsg({
        type: "ok",
        text: `${a.nama} telah ${a.aktif ? "dinonaktifkan" : "diaktifkan kembali"}.`,
      });
      router.refresh();
    }
  }

  function handleDownloadTemplate() {
    downloadExcelBrowser(`template-rdkk-${tahun}.xlsx`, [
      {
        name: "RDKK",
        rows: [
          {
            no_anggota: 1,
            nik: "7300000000000001",
            nama: "Contoh Nama Anggota",
            no_hp: "081234567890",
            alamat: "Dusun Contoh",
            luas_ha: 0.5,
            urea_mt1_kg: 50,
            urea_mt2_kg: 50,
            urea_mt3_kg: 0,
            npk_mt1_kg: 50,
            npk_mt2_kg: 50,
            npk_mt3_kg: 0,
            jatah_urea: 2,
            jatah_npk: 2,
          },
        ],
      },
    ]);
  }

  async function handleFileImport(e: React.ChangeEvent<HTMLInputElement>) {
    setImportErr("");
    setImportPreview([]);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws);
      if (!raw.length) throw new Error("File kosong.");

      const rows: RdkkImportRow[] = raw.map((r) => ({
        no_anggota: Number(r.no_anggota ?? r["No Anggota"] ?? 0),
        nik: String(r.nik ?? r["NIK"] ?? "").replace(/[^0-9]/g, ""),
        nama: String(r.nama ?? r["Nama"] ?? "").trim(),
        no_hp: String(r.no_hp ?? r["No HP"] ?? "").trim() || undefined,
        alamat: String(r.alamat ?? r["Alamat"] ?? "").trim() || undefined,
        luas_ha: Number(r.luas_ha ?? r["Luas (Ha)"] ?? 0),
        urea_mt1_kg: Number(r.urea_mt1_kg ?? r["Urea MT1"] ?? 0),
        urea_mt2_kg: Number(r.urea_mt2_kg ?? r["Urea MT2"] ?? 0),
        urea_mt3_kg: Number(r.urea_mt3_kg ?? r["Urea MT3"] ?? 0),
        npk_mt1_kg: Number(r.npk_mt1_kg ?? r["NPK MT1"] ?? 0),
        npk_mt2_kg: Number(r.npk_mt2_kg ?? r["NPK MT2"] ?? 0),
        npk_mt3_kg: Number(r.npk_mt3_kg ?? r["NPK MT3"] ?? 0),
        jatah_urea: r.jatah_urea !== undefined ? Number(r.jatah_urea) : undefined,
        jatah_npk: r.jatah_npk !== undefined ? Number(r.jatah_npk) : undefined,
      }));
      setImportPreview(rows);
    } catch (err) {
      setImportErr(err instanceof Error ? err.message : "Gagal membaca file.");
    }
  }

  async function handleSubmitImport() {
    setImportLoading(true);
    setImportErr("");
    try {
      const res = await fetch("/api/anggota/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tahun, rows: importPreview }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal mengimpor RDKK.");
      setMsg({ type: "ok", text: `Berhasil mengimpor ${json.jumlah} anggota RDKK.` });
      setImportOpen(false);
      setImportPreview([]);
      router.refresh();
    } catch (err) {
      setImportErr(err instanceof Error ? err.message : "Gagal mengimpor.");
    } finally {
      setImportLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-[#1d2a1a]">
            Anggota & Jatah RDKK ({tahun})
          </h1>
          <p className="text-sm text-[#5b6b56]">
            Total dibagikan: UREA {totalDibagiUrea} karung, NPK {totalDibagiNpk} karung.
          </p>
        </div>
        {isAdmin && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
              <Upload className="h-4 w-4" />
              Impor Excel/CSV
            </Button>
            <Button size="sm" onClick={openAdd}>
              <Plus className="h-4 w-4" />
              Tambah Anggota
            </Button>
          </div>
        )}
      </div>

      <Toast msg={msg} onClose={() => setMsg(null)} />

      {/* Jatah Kelompok */}
      <Card>
        <details>
        <summary className="cursor-pointer py-1 text-base font-bold text-[#1d2a1a]">
          Jatah Kelompok: UREA {jatahKelompok?.urea_karung ?? 0}, NPK {jatahKelompok?.npk_karung ?? 0}
        </summary>
        <form
          onSubmit={handleSimpanKelompok}
          className="mt-3 grid gap-3 sm:grid-cols-3 sm:items-end"
        >
          <div>
            <Label htmlFor="kel-urea">Urea (karung)</Label>
            <Input
              id="kel-urea"
              type="number"
              min={0}
              value={kelUrea}
              onChange={(e) => setKelUrea(e.target.value)}
              disabled={!isAdmin}
              required
            />
          </div>
          <div>
            <Label htmlFor="kel-npk">NPK (karung)</Label>
            <Input
              id="kel-npk"
              type="number"
              min={0}
              value={kelNpk}
              onChange={(e) => setKelNpk(e.target.value)}
              disabled={!isAdmin}
              required
            />
          </div>
          {isAdmin && (
            <Button type="submit" disabled={kelLoading}>
              {kelLoading ? "Menyimpan..." : "Simpan Jatah Kelompok"}
            </Button>
          )}
        </form>
        </details>
      </Card>

      {/* Daftar Anggota */}
      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#1d2a1a]">
            Daftar Anggota ({filtered.length})
          </h2>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <select
              aria-label="Filter status anggota"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "semua" | "aktif" | "nonaktif" | "cek")}
              className="min-h-[48px] rounded-lg border border-[#6f7f6a] bg-white px-3 text-base text-[#1d2a1a] md:min-h-[44px] md:text-sm"
            >
              <option value="semua">Semua Status</option>
              <option value="aktif">Aktif</option>
              <option value="nonaktif">Nonaktif</option>
              <option value="cek">Perlu Cek Jatah</option>
            </select>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-3.5 left-3 h-4 w-4 text-[#5b6b56]" />
              <Input
                aria-label="Cari anggota"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama atau no..."
                className="pl-9"
              />
            </div>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-lg bg-[#f4f6f1] py-8 text-center text-sm text-[#5b6b56]">
            Belum ada data anggota RDKK untuk tahun {tahun}.
            {isAdmin && " Klik Tambah Anggota atau Impor Excel/CSV."}
          </div>
        ) : (
          <>
            <div data-tabel tabIndex={0} role="region" aria-label="Tabel data" className="hidden overflow-x-auto lg:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#e8ede5] text-left text-[#5b6b56]">
                    <th className="py-2 pr-3">No</th>
                    <th className="py-2 pr-3">Nama</th>
                    <th className="py-2 pr-3">NIK</th>
                    <th className="py-2 pr-3 text-center">Urea (Jatah/Sisa)</th>
                    <th className="py-2 pr-3 text-center">NPK (Jatah/Sisa)</th>
                    <th className="py-2 pr-3">Status</th>
                    {isAdmin && <th className="py-2 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((a) => (
                    <tr
                      key={a.id}
                      className={`border-b border-[#eef2ea] ${!a.aktif ? "opacity-60" : ""}`}
                    >
                      <td className="py-2.5 pr-3">{a.no_anggota}</td>
                      <td className="py-2.5 pr-3">
                        <Link
                          href={`/anggota/${a.id}?tahun=${tahun}`}
                          className="font-semibold text-[#1f4d2e] hover:underline"
                        >
                          {a.nama}
                        </Link>
                        {a.perlu_cek_jatah && (
                          <div className="mt-0.5 inline-flex items-center gap-1 rounded bg-[#fef3c7] px-1.5 py-0.5 text-xs font-medium text-[#92400e] ml-2">
                            <AlertTriangle className="h-3 w-3" />
                            Perlu cek
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-xs">{a.nik_tampil}</td>
                      <td className="py-2.5 pr-3 text-center">
                        {a.urea_jatah} /{" "}
                        <strong className={a.urea_sisa > 0 ? "text-[#1f4d2e]" : "text-[#5b6b56]"}>
                          {a.urea_sisa}
                        </strong>
                      </td>
                      <td className="py-2.5 pr-3 text-center">
                        {a.npk_jatah} /{" "}
                        <strong className={a.npk_sisa > 0 ? "text-[#1f4d2e]" : "text-[#5b6b56]"}>
                          {a.npk_sisa}
                        </strong>
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge variant={a.aktif ? "success" : "default"}>
                          {a.aktif ? "Aktif" : "Nonaktif"}
                        </Badge>
                      </td>
                      {isAdmin && (
                        <td className="py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(a)}
                              className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#dfe5dc] hover:bg-[#e8ede5]"
                              aria-label={`Ubah ${a.nama}`}
                            >
                              <Edit2 className="h-4 w-4 text-[#1f4d2e]" />
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleAktif(a)}
                              className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#dfe5dc] hover:bg-[#e8ede5]"
                              aria-label={a.aktif ? `Nonaktifkan ${a.nama}` : `Aktifkan ${a.nama}`}
                            >
                              {a.aktif ? (
                                <UserX className="h-4 w-4 text-[#a12622]" />
                              ) : (
                                <CheckCircle className="h-4 w-4 text-[#166534]" />
                              )}
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2 lg:hidden">
              {filtered.map((a) => (
                <div
                  key={a.id}
                  className={`rounded-xl border border-[#dfe5dc] p-3.5 ${!a.aktif ? "opacity-60" : ""}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link
                        href={`/anggota/${a.id}?tahun=${tahun}`}
                        className="font-bold text-[#1f4d2e]"
                      >
                        {a.no_anggota}. {a.nama}
                      </Link>
                      <div className="font-mono text-xs text-[#5b6b56]">{a.nik_tampil}</div>
                    </div>
                    <Badge variant={a.aktif ? "success" : "default"}>
                      {a.aktif ? "Aktif" : "Nonaktif"}
                    </Badge>
                  </div>
                  {a.perlu_cek_jatah && (
                    <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-[#fef3c7] px-2.5 py-1.5 text-xs font-medium text-[#92400e]">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>{a.catatan_cek || "Jatah perlu dikonfirmasi ke catatan asli."}</span>
                    </div>
                  )}
                  <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-lg bg-[#f4f6f1] p-2.5 text-xs">
                    <div>
                      UREA: <strong>{a.urea_jatah}</strong> (Sisa {a.urea_sisa})
                    </div>
                    <div>
                      NPK: <strong>{a.npk_jatah}</strong> (Sisa {a.npk_sisa})
                    </div>
                  </div>
                  {isAdmin && (
                    <div className="mt-2.5 flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => openEdit(a)} className="flex-1">
                        Ubah
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => toggleAktif(a)}>
                        {a.aktif ? "Nonaktifkan" : "Aktifkan"}
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </Card>

      {/* Modal Tambah / Ubah Anggota */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editId ? "Ubah Anggota & Jatah" : "Tambah Anggota Baru"}
      >
        <form onSubmit={handleSimpanAnggota} className="space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label htmlFor="f-no">No</Label>
              <Input
                id="f-no"
                type="number"
                min={1}
                value={fNo}
                onChange={(e) => setFNo(e.target.value)}
                required
              />
            </div>
            <div className="col-span-2">
              <Label htmlFor="f-nama">Nama Lengkap</Label>
              <Input
                id="f-nama"
                value={fNama}
                onChange={(e) => setFNama(e.target.value)}
                required
              />
            </div>
          </div>

          <div>
            <Label htmlFor="f-nik">
              NIK (16 digit){editId ? " — kosongkan jika tidak diubah" : ""}
            </Label>
            <Input
              id="f-nik"
              inputMode="numeric"
              maxLength={16}
              value={fNik}
              onChange={(e) => setFNik(e.target.value.replace(/[^0-9]/g, ""))}
              required={!editId}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="f-hp">No HP / WhatsApp</Label>
              <Input
                id="f-hp"
                value={fHp}
                onChange={(e) => setFHp(e.target.value)}
                placeholder="08..."
              />
            </div>
            <div>
              <Label htmlFor="f-luas">Luas Lahan (Ha)</Label>
              <Input
                id="f-luas"
                type="number"
                step="0.01"
                min={0}
                value={fLuas}
                onChange={(e) => setFLuas(e.target.value)}
              />
            </div>
          </div>

          <div>
            <Label htmlFor="f-alamat">Alamat</Label>
            <Input
              id="f-alamat"
              value={fAlamat}
              onChange={(e) => setFAlamat(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="f-urea">Jatah Urea (karung)</Label>
              <Input
                id="f-urea"
                type="number"
                min={0}
                value={fUrea}
                onChange={(e) => setFUrea(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="f-npk">Jatah NPK (karung)</Label>
              <Input
                id="f-npk"
                type="number"
                min={0}
                value={fNpk}
                onChange={(e) => setFNpk(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <Button type="submit" disabled={fLoading} className="flex-1">
              {fLoading ? "Menyimpan..." : "Simpan Anggota"}
            </Button>
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
              Batal
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Impor RDKK Excel/CSV */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={`Impor RDKK Tahun ${tahun}`}
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#f4f6f1] p-3 text-sm">
            <span>Unduh template agar format kolom sesuai.</span>
            <Button size="sm" variant="outline" onClick={handleDownloadTemplate}>
              <Download className="h-4 w-4" />
              Unduh Template
            </Button>
          </div>

          <div>
            <Label htmlFor="import-file">Pilih File Excel (.xlsx) atau CSV</Label>
            <Input
              id="import-file"
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileImport}
              className="py-2"
            />
          </div>

          {importErr && (
            <div className="rounded-lg bg-[#fee2e2] p-3 text-sm text-[#991b1b]">
              {importErr}
            </div>
          )}

          {importPreview.length > 0 && (
            <div className="space-y-2">
              <div className="text-sm font-semibold">
                Pratinjau: {importPreview.length} baris siap diimpor
              </div>
              <div className="max-h-56 overflow-y-auto rounded-lg border border-[#dfe5dc]">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-[#f4f6f1]">
                    <tr className="text-left">
                      <th className="p-2">No</th>
                      <th className="p-2">Nama</th>
                      <th className="p-2">Urea</th>
                      <th className="p-2">NPK</th>
                    </tr>
                  </thead>
                  <tbody>
                    {importPreview.slice(0, 50).map((r, idx) => (
                      <tr key={idx} className="border-t border-[#eef2ea]">
                        <td className="p-2">{r.no_anggota}</td>
                        <td className="p-2">{r.nama}</td>
                        <td className="p-2">{r.jatah_urea ?? "-"}</td>
                        <td className="p-2">{r.jatah_npk ?? "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Button
                onClick={handleSubmitImport}
                disabled={importLoading}
                className="w-full"
              >
                {importLoading ? "Mengimpor..." : `Simpan ${importPreview.length} Anggota`}
              </Button>
            </div>
          )}
        </div>
      </Modal>

      <ConfirmModal
        open={Boolean(nonaktifTarget)}
        title="Nonaktifkan Anggota"
        message={
          <>
            Nonaktifkan <strong>{nonaktifTarget?.nama}</strong>? Data riwayat transaksi tetap
            tersimpan dan anggota dapat diaktifkan kembali kapan saja.
          </>
        }
        confirmLabel="Ya, Nonaktifkan"
        danger
        loading={nonaktifLoading}
        onConfirm={() => {
          if (nonaktifTarget) return eksekusiToggleAktif(nonaktifTarget);
        }}
        onClose={() => setNonaktifTarget(null)}
      />
    </div>
  );
}
