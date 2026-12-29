"use client";

import { Toast } from "@/components/ui/toast";
import * as React from "react";
import { useRouter } from "next/navigation";
import {
  DatabaseBackup,
  ShieldAlert,
  Download,
  Upload,
  CheckCircle2,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { BackupLogItem } from "@/lib/types";
import { formatTanggal } from "@/lib/utils";
import { Badge, Button, Card, Input, Label, Select } from "@/components/ui/primitives";
import { ConfirmModal } from "@/components/ui/confirm-modal";

interface Temuan {
  tipe: "kritis" | "peringatan" | "info";
  pesan: string;
}

export function PerawatanClient({
  tahun,
  initialBackups,
}: {
  tahun: number;
  initialBackups: BackupLogItem[];
}) {
  const router = useRouter();
  const supabase = createClient();

  const [backups, setBackups] = React.useState<BackupLogItem[]>(initialBackups);
  const [backupLoading, setBackupLoading] = React.useState(false);
  const [temuan, setTemuan] = React.useState<Temuan[] | null>(null);
  const [periksaLoading, setPeriksaLoading] = React.useState(false);

  const [restoreTables, setRestoreTables] = React.useState<Record<string, unknown[]> | null>(null);
  const [restoreInfo, setRestoreInfo] = React.useState("");
  const [restoreLoading, setRestoreLoading] = React.useState(false);

  const [resetMode, setResetMode] = React.useState<"transaksi" | "semua">("transaksi");
  const [resetKonfirmasi, setResetKonfirmasi] = React.useState("");
  const [resetLoading, setResetLoading] = React.useState(false);
  const [confirmRestoreOpen, setConfirmRestoreOpen] = React.useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = React.useState(false);

  const [msg, setMsg] = React.useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function refreshBackups() {
    const res = await fetch("/api/backup");
    const json = await res.json();
    if (res.ok && json.data) setBackups(json.data);
  }

  async function handleBackupManual() {
    setBackupLoading(true);
    setMsg(null);
    try {
      const res = await fetch("/api/backup", { method: "POST" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal membuat backup.");
      setMsg({ type: "ok", text: `Backup berhasil dibuat: ${json.backup.nama}` });
      await refreshBackups();
    } catch (err) {
      setMsg({ type: "err", text: err instanceof Error ? err.message : "Gagal backup." });
    } finally {
      setBackupLoading(false);
    }
  }

  async function handleDownload(path: string) {
    const res = await fetch(`/api/backup?download=${encodeURIComponent(path)}`);
    const json = await res.json();
    if (res.ok && json.url) {
      window.open(json.url, "_blank");
    } else {
      setMsg({ type: "err", text: json.error || "Gagal membuat tautan unduh." });
    }
  }

  async function handlePeriksa() {
    setPeriksaLoading(true);
    setMsg(null);
    const { data, error } = await supabase.rpc("rpc_periksa_data", { p_tahun: tahun });
    setPeriksaLoading(false);
    if (error) {
      setMsg({ type: "err", text: error.message });
    } else {
      const result = data as { temuan: Temuan[] };
      setTemuan(result.temuan ?? []);
    }
  }

  async function handlePilihFileRestore(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed?.tables || typeof parsed.tables !== "object") {
        throw new Error("Format file backup JSON tidak dikenali.");
      }
      setRestoreTables(parsed.tables);
      const summary = Object.entries(parsed.tables)
        .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.length : 0}`)
        .join(" · ");
      setRestoreInfo(summary);
    } catch (err) {
      setRestoreTables(null);
      setRestoreInfo("");
      setMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Gagal membaca file backup.",
      });
    }
  }

  async function handleRestore() {
    if (!restoreTables) return;
    setConfirmRestoreOpen(true);
  }

  async function eksekusiRestore() {
    if (!restoreTables) return;
    setConfirmRestoreOpen(false);
    setRestoreLoading(true);
    setMsg(null);
    try {
      const res = await fetch("/api/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "restore", tables: restoreTables }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memulihkan backup.");
      setMsg({ type: "ok", text: "Data berhasil dipulihkan dari file backup." });
      setRestoreTables(null);
      setRestoreInfo("");
      router.refresh();
    } catch (err) {
      setMsg({ type: "err", text: err instanceof Error ? err.message : "Gagal restore." });
    } finally {
      setRestoreLoading(false);
    }
  }

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    if (resetKonfirmasi !== "HAPUS") {
      setMsg({ type: "err", text: "Ketik HAPUS (huruf besar) untuk melanjutkan." });
      return;
    }
    setConfirmResetOpen(true);
  }

  async function eksekusiReset() {
    setConfirmResetOpen(false);
    setResetLoading(true);
    setMsg(null);
    try {
      const res = await fetch("/api/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tahun,
          mode: resetMode,
          konfirmasi: resetKonfirmasi,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal mereset data.");
      setMsg({
        type: "ok",
        text: `Reset tahun ${tahun} selesai. Cadangan tersimpan: ${json.backup}`,
      });
      setResetKonfirmasi("");
      await refreshBackups();
      router.refresh();
    } catch (err) {
      setMsg({ type: "err", text: err instanceof Error ? err.message : "Reset gagal." });
    } finally {
      setResetLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#1d2a1a]">Perawatan & Backup ({tahun})</h1>
        <p className="text-sm text-[#5b6b56]">
          Backup otomatis setiap Minggu malam (Vercel Cron), pemeriksaan integritas data, dan reset aman.
        </p>
      </div>

      <Toast msg={msg} onClose={() => setMsg(null)} />

      {/* Backup */}
      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold">Backup Data (JSON + Excel)</h2>
            <p className="text-xs text-[#5b6b56]">
              Disimpan di bucket Storage privat (hanya admin).
            </p>
          </div>
          <Button onClick={handleBackupManual} disabled={backupLoading}>
            <DatabaseBackup className="h-4 w-4" />
            {backupLoading ? "Membuat Backup..." : "Backup Sekarang"}
          </Button>
        </div>

        <div className="space-y-2">
          {backups.length === 0 ? (
            <p className="py-4 text-center text-sm text-[#5b6b56]">Belum ada riwayat backup.</p>
          ) : (
            backups.map((b) => (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e8ede5] p-3 text-sm"
              >
                <div>
                  <div className="font-semibold">{b.nama}</div>
                  <div className="text-xs text-[#5b6b56]">
                    {formatTanggal(b.created_at)} · Tipe: {b.tipe} ·{" "}
                    {Math.round(b.ukuran_bytes / 1024)} KB
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => handleDownload(b.path_json)}>
                    <Download className="h-3.5 w-3.5" />
                    JSON
                  </Button>
                  {b.path_xlsx && (
                    <Button size="sm" variant="outline" onClick={() => handleDownload(b.path_xlsx!)}>
                      <Download className="h-3.5 w-3.5" />
                      Excel
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </Card>

      {/* Periksa Data */}
      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold">Periksa Integritas Data ({tahun})</h2>
          <Button variant="secondary" onClick={handlePeriksa} disabled={periksaLoading}>
            <ShieldAlert className="h-4 w-4" />
            {periksaLoading ? "Memeriksa..." : "Periksa Data"}
          </Button>
        </div>
        {temuan !== null && (
          temuan.length === 0 ? (
            <div className="flex items-center gap-2 rounded-lg bg-[#dcfce7] p-3 text-sm font-medium text-[#166534]">
              <CheckCircle2 className="h-4 w-4" />
              Tidak ditemukan masalah data pada tahun {tahun}.
            </div>
          ) : (
            <ul className="space-y-2">
              {temuan.map((t, i) => (
                <li
                  key={i}
                  className="flex items-center gap-2 rounded-lg border border-[#e8ede5] p-2.5 text-sm"
                >
                  <Badge
                    variant={
                      t.tipe === "kritis"
                        ? "danger"
                        : t.tipe === "peringatan"
                        ? "warning"
                        : "info"
                    }
                  >
                    {t.tipe}
                  </Badge>
                  <span>{t.pesan}</span>
                </li>
              ))}
            </ul>
          )
        )}
      </Card>

      {/* Pulihkan Backup */}
      <Card>
        <h2 className="mb-2 flex items-center gap-2 text-base font-bold">
          <Upload className="h-4 w-4 text-[#1f4d2e]" />
          Pulihkan dari File Backup JSON
        </h2>
        <div className="space-y-3">
          <Input
            type="file"
            accept="application/json,.json"
            onChange={handlePilihFileRestore}
            className="py-2"
          />
          {restoreInfo && (
            <div className="rounded-lg bg-[#f4f6f1] p-3 text-xs text-[#374632]">
              <strong>Pratinjau isi backup:</strong> {restoreInfo}
            </div>
          )}
          {restoreTables && (
            <Button onClick={handleRestore} disabled={restoreLoading}>
              {restoreLoading ? "Memulihkan..." : "Pulihkan Sekarang"}
            </Button>
          )}
        </div>
      </Card>

      {/* Reset Tahun Terpilih */}
      <Card className="border-[#fca5a5]">
        <h2 className="mb-2 flex items-center gap-2 text-base font-bold text-[#991b1b]">
          <Trash2 className="h-4 w-4" />
          Reset Data Tahun {tahun}
        </h2>
        <p className="mb-3 text-sm text-[#5b6b56]">
          Hanya menghapus data <strong>tahun {tahun}</strong> (audit log tidak ikut terhapus).
          Backup otomatis dibuat dulu; jika backup gagal, reset dibatalkan.
        </p>
        <form onSubmit={handleReset} className="grid gap-3 sm:grid-cols-3 sm:items-end">
          <div>
            <Label htmlFor="r-mode">Jenis Reset</Label>
            <Select
              id="r-mode"
              value={resetMode}
              onChange={(e) => setResetMode(e.target.value as "transaksi" | "semua")}
            >
              <option value="transaksi">Transaksi, kas, dan stok</option>
              <option value="semua">Semua (+ RDKK dan jatah)</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="r-konf">Ketik HAPUS</Label>
            <Input
              id="r-konf"
              value={resetKonfirmasi}
              onChange={(e) => setResetKonfirmasi(e.target.value)}
              placeholder="HAPUS"
              autoComplete="off"
              required
            />
          </div>
          <Button type="submit" variant="danger" disabled={resetLoading}>
            {resetLoading ? "Memproses..." : "Reset Tahun Ini"}
          </Button>
        </form>
      </Card>

      <ConfirmModal
        open={confirmRestoreOpen}
        title="Konfirmasi Pemulihan Backup"
        message="Data yang ada saat ini akan ditimpa atau digabung dengan isi file backup JSON. Pastikan Anda sudah membuat backup terbaru sebelum melanjutkan."
        confirmLabel="Ya, Pulihkan Data"
        danger
        loading={restoreLoading}
        onConfirm={eksekusiRestore}
        onClose={() => setConfirmRestoreOpen(false)}
      />

      <ConfirmModal
        open={confirmResetOpen}
        title={`Konfirmasi Reset Tahun ${tahun}`}
        message={
          <>
            Yakin ingin mereset data tahun <strong>{tahun}</strong> ({resetMode === "transaksi" ? "transaksi, kas, dan stok" : "transaksi, kas, stok, RDKK, dan jatah"})?
            Backup otomatis akan dibuat terlebih dahulu sebelum data dihapus.
          </>
        }
        confirmLabel="Ya, Reset Sekarang"
        danger
        loading={resetLoading}
        onConfirm={eksekusiReset}
        onClose={() => setConfirmResetOpen(false)}
      />
    </div>
  );
}
