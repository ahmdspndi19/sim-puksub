"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  Printer,
  Camera,
  CheckCircle2,
  Ban,
  Eye,
  Plus,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { compressImageToJpeg } from "@/lib/image";
import { hitungHargaPenebusan } from "@/lib/business";
import { formatRupiah, formatTanggal, todayWita } from "@/lib/utils";
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { Modal } from "@/components/ui/modal";
import { canPerform } from "@/lib/types";
import type {
  AnggotaRingkas,
  JenisPupuk,
  MusimTanam,
  Pengaturan,
  TransaksiDetail,
  UserRole,
} from "@/lib/types";

export function PenebusanClient({
  tahun,
  role,
  terkunci,
  pengaturan,
  anggota,
  transaksi,
}: {
  tahun: number;
  role: UserRole;
  terkunci: boolean;
  pengaturan: Pengaturan;
  anggota: AnggotaRingkas[];
  transaksi: TransaksiDetail[];
}) {
  const router = useRouter();
  const supabase = createClient();

  const aktifAnggota = anggota.filter((a) => a.aktif);
  const defaultDate = todayWita().startsWith(String(tahun))
    ? todayWita()
    : `${tahun}-01-01`;

  // Form penebusan
  const [anggotaId, setAnggotaId] = React.useState(aktifAnggota[0]?.id ?? "");
  const [tanggal, setTanggal] = React.useState(defaultDate);
  const [mt, setMt] = React.useState<MusimTanam>("MT 1");
  const [jenis, setJenis] = React.useState<JenisPupuk>("UREA");
  const [karung, setKarung] = React.useState(pengaturan.min_karung);
  const [keterangan, setKeterangan] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [msg, setMsg] = React.useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Filter & paginasi
  const [search, setSearch] = React.useState("");
  const [filterJenis, setFilterJenis] = React.useState("");
  const [filterMt, setFilterMt] = React.useState("");
  const [filterStatus, setFilterStatus] = React.useState("");
  const [tglMulai, setTglMulai] = React.useState("");
  const [tglSelesai, setTglSelesai] = React.useState("");
  const [page, setPage] = React.useState(1);
  const perPage = 15;

  // Modal serah terima
  const [terimaTarget, setTerimaTarget] = React.useState<TransaksiDetail | null>(null);
  const [terimaKet, setTerimaKet] = React.useState("");
  const [terimaFile, setTerimaFile] = React.useState<File | null>(null);
  const [terimaLoading, setTerimaLoading] = React.useState(false);

  // Modal pembatalan
  const [batalTarget, setBatalTarget] = React.useState<TransaksiDetail | null>(null);
  const [alasanBatal, setAlasanBatal] = React.useState("");
  const [konfUang, setKonfUang] = React.useState(false);
  const [konfBarang, setKonfBarang] = React.useState(false);
  const [batalLoading, setBatalLoading] = React.useState(false);

  const selectedAnggota = aktifAnggota.find((a) => a.id === anggotaId);
  const estimasi = hitungHargaPenebusan(jenis, karung, pengaturan);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return transaksi.filter((t) => {
      if (q && !t.no_kuitansi.toLowerCase().includes(q) && !t.anggota_nama.toLowerCase().includes(q)) {
        return false;
      }
      if (filterJenis && t.jenis !== filterJenis) return false;
      if (filterMt && t.mt !== filterMt) return false;
      if (filterStatus === "batal" && !t.dibatalkan_pada) return false;
      if (filterStatus === "belum_bayar" && (t.dibatalkan_pada || t.status_bayar === "Sudah")) return false;
      if (filterStatus === "belum_terima" && (t.dibatalkan_pada || t.status_bayar !== "Sudah" || t.status_terima === "Sudah")) return false;
      if (filterStatus === "selesai" && (t.dibatalkan_pada || t.status_terima !== "Sudah")) return false;
      if (tglMulai && t.tanggal < tglMulai) return false;
      if (tglSelesai && t.tanggal > tglSelesai) return false;
      return true;
    });
  }, [transaksi, search, filterJenis, filterMt, filterStatus, tglMulai, tglSelesai]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const paged = filtered.slice((page - 1) * perPage, page * perPage);

  async function handleSimpanPenebusan(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setSaving(true);
    try {
      const { data, error } = await supabase.rpc("rpc_simpan_penebusan", {
        p_tahun: tahun,
        p_tanggal: tanggal,
        p_anggota_id: anggotaId,
        p_mt: mt,
        p_jenis: jenis,
        p_karung: Number(karung),
        p_keterangan: keterangan || null,
      });
      if (error) throw new Error(error.message);
      setMsg({
        type: "ok",
        text: `Penebusan berhasil disimpan dengan kuitansi ${(data as { no_kuitansi: string }).no_kuitansi}.`,
      });
      setKarung(pengaturan.min_karung);
      setKeterangan("");
      router.refresh();
    } catch (err) {
      setMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Gagal menyimpan penebusan.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleTerimaUang(t: TransaksiDetail) {
    if (!confirm(`Konfirmasi pembayaran ${t.no_kuitansi} sebesar ${formatRupiah(t.total)}?`)) return;
    setMsg(null);
    const { error } = await supabase.rpc("rpc_terima_uang", {
      p_transaksi_id: t.id,
      p_tgl_bayar: todayWita(),
    });
    if (error) {
      setMsg({ type: "err", text: error.message });
    } else {
      setMsg({ type: "ok", text: `Pembayaran ${t.no_kuitansi} berhasil dicatat.` });
      router.refresh();
    }
  }

  async function handleSerahTerima(e: React.FormEvent) {
    e.preventDefault();
    if (!terimaTarget) return;
    setTerimaLoading(true);
    setMsg(null);
    try {
      let fotoPath: string | null = null;
      if (terimaFile) {
        const compressed = await compressImageToJpeg(terimaFile);
        const path = `${tahun}/${terimaTarget.no_kuitansi}-${Date.now()}.jpg`;
        const { error: uploadErr } = await supabase.storage
          .from("foto-serah-terima")
          .upload(path, compressed, { contentType: "image/jpeg", upsert: false });
        if (uploadErr) throw new Error(`Gagal mengunggah foto: ${uploadErr.message}`);
        fotoPath = path;
      }

      const { error } = await supabase.rpc("rpc_serah_terima", {
        p_transaksi_id: terimaTarget.id,
        p_keterangan: terimaKet || null,
        p_foto_path: fotoPath,
        p_tgl_terima: todayWita(),
      });
      if (error) throw new Error(error.message);

      setMsg({ type: "ok", text: `Serah terima ${terimaTarget.no_kuitansi} berhasil dicatat.` });
      setTerimaTarget(null);
      setTerimaKet("");
      setTerimaFile(null);
      router.refresh();
    } catch (err) {
      setMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Gagal menyimpan serah terima.",
      });
    } finally {
      setTerimaLoading(false);
    }
  }

  async function handleBatalkan(e: React.FormEvent) {
    e.preventDefault();
    if (!batalTarget) return;
    setBatalLoading(true);
    setMsg(null);
    try {
      const { error } = await supabase.rpc("rpc_batalkan_transaksi", {
        p_transaksi_id: batalTarget.id,
        p_alasan: alasanBatal,
        p_konfirmasi_pengembalian_uang: konfUang,
        p_konfirmasi_barang_kembali: konfBarang,
      });
      if (error) throw new Error(error.message);
      setMsg({ type: "ok", text: `Transaksi ${batalTarget.no_kuitansi} berhasil dibatalkan.` });
      setBatalTarget(null);
      setAlasanBatal("");
      setKonfUang(false);
      setKonfBarang(false);
      router.refresh();
    } catch (err) {
      setMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Gagal membatalkan transaksi.",
      });
    } finally {
      setBatalLoading(false);
    }
  }

  const bolehTebus = canPerform(role, "penebusan") && !terkunci;
  const bolehKas = canPerform(role, "kas") && !terkunci;
  const bolehStok = canPerform(role, "stok") && !terkunci;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#1d2a1a]">Penebusan Pupuk ({tahun})</h1>
        <p className="text-sm text-[#5b6b56]">
          Catat penebusan, terima pembayaran, dan serah terima pupuk.
        </p>
      </div>

      {terkunci && (
        <div className="rounded-xl bg-[#fef3c7] p-3 text-sm font-medium text-[#92400e]">
          Musim {tahun} sudah terkunci. Transaksi baru dan perubahan tidak diizinkan.
        </div>
      )}

      {msg && (
        <div
          role="status"
          className={`rounded-xl px-4 py-3 text-sm font-medium ${
            msg.type === "ok"
              ? "bg-[#dcfce7] text-[#166534]"
              : "bg-[#fee2e2] text-[#991b1b]"
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Form Catat Penebusan */}
      {bolehTebus && (
        <Card>
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-[#1d2a1a]">
            <Plus className="h-4 w-4 text-[#1f4d2e]" />
            Catat Penebusan Baru
          </h2>

          {aktifAnggota.length === 0 ? (
            <p className="rounded-lg bg-[#f4f6f1] p-4 text-sm text-[#5b6b56]">
              Belum ada anggota di RDKK tahun {tahun}.{" "}
              <Link href={`/anggota?tahun=${tahun}`} className="font-semibold text-[#1f4d2e] underline">
                Tambahkan anggota atau impor RDKK terlebih dahulu.
              </Link>
            </p>
          ) : (
            <form onSubmit={handleSimpanPenebusan} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <div className="sm:col-span-2 lg:col-span-2">
                  <Label htmlFor="tebus-anggota">Anggota</Label>
                  <Select
                    id="tebus-anggota"
                    value={anggotaId}
                    onChange={(e) => setAnggotaId(e.target.value)}
                    required
                  >
                    {aktifAnggota.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.no_anggota}. {a.nama} (Sisa U:{a.urea_sisa} / N:{a.npk_sisa})
                      </option>
                    ))}
                  </Select>
                </div>

                <div>
                  <Label htmlFor="tebus-tgl">Tanggal</Label>
                  <Input
                    id="tebus-tgl"
                    type="date"
                    value={tanggal}
                    min={`${tahun}-01-01`}
                    max={`${tahun}-12-31`}
                    onChange={(e) => setTanggal(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="tebus-mt">Musim Tanam</Label>
                  <Select
                    id="tebus-mt"
                    value={mt}
                    onChange={(e) => setMt(e.target.value as MusimTanam)}
                  >
                    <option value="MT 1">MT 1</option>
                    <option value="MT 2">MT 2</option>
                    <option value="MT 3">MT 3</option>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="tebus-jenis">Jenis Pupuk</Label>
                  <Select
                    id="tebus-jenis"
                    value={jenis}
                    onChange={(e) => setJenis(e.target.value as JenisPupuk)}
                  >
                    <option value="UREA">UREA</option>
                    <option value="NPK">NPK</option>
                  </Select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
                <div>
                  <Label htmlFor="tebus-karung">
                    Jumlah Karung (maks {pengaturan.maks_karung_per_hari}/hari)
                  </Label>
                  <Input
                    id="tebus-karung"
                    type="number"
                    min={pengaturan.min_karung}
                    max={pengaturan.maks_karung_per_hari}
                    value={karung}
                    onChange={(e) => setKarung(Number(e.target.value))}
                    required
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <Label htmlFor="tebus-ket">Keterangan (opsional)</Label>
                  <Input
                    id="tebus-ket"
                    value={keterangan}
                    onChange={(e) => setKeterangan(e.target.value)}
                    placeholder="Catatan tambahan..."
                  />
                </div>
              </div>

              <div className="flex flex-col justify-between gap-3 rounded-lg bg-[#e6efe8] p-3.5 sm:flex-row sm:items-center">
                <div className="text-sm text-[#1d2a1a]">
                  <div>
                    <strong>{estimasi.kg} kg</strong> · Harga pupuk{" "}
                    <strong>{formatRupiah(estimasi.harga_pupuk)}</strong> + tambahan{" "}
                    <strong>{formatRupiah(estimasi.tambahan)}</strong>
                  </div>
                  <div className="text-lg font-bold text-[#1f4d2e]">
                    Total: {formatRupiah(estimasi.total)}
                  </div>
                  {selectedAnggota && (
                    <div className="text-xs text-[#374632]">
                      Sisa jatah {selectedAnggota.nama}: UREA {selectedAnggota.urea_sisa} krg,
                      NPK {selectedAnggota.npk_sisa} krg
                    </div>
                  )}
                </div>
                <Button type="submit" disabled={saving} className="sm:w-44">
                  {saving ? "Menyimpan..." : "Simpan Penebusan"}
                </Button>
              </div>
            </form>
          )}
        </Card>
      )}

      {/* Filter & Daftar Transaksi */}
      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#1d2a1a]">
            Daftar Transaksi ({filtered.length})
          </h2>
        </div>

        <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute top-3.5 left-3 h-4 w-4 text-[#5b6b56]" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari kuitansi atau nama..."
              className="pl-9"
            />
          </div>
          <Select
            value={filterJenis}
            onChange={(e) => {
              setFilterJenis(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Semua Jenis</option>
            <option value="UREA">UREA</option>
            <option value="NPK">NPK</option>
          </Select>
          <Select
            value={filterMt}
            onChange={(e) => {
              setFilterMt(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Semua MT</option>
            <option value="MT 1">MT 1</option>
            <option value="MT 2">MT 2</option>
            <option value="MT 3">MT 3</option>
          </Select>
          <Select
            value={filterStatus}
            onChange={(e) => {
              setFilterStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Semua Status</option>
            <option value="belum_bayar">Belum Bayar</option>
            <option value="belum_terima">Belum Terima</option>
            <option value="selesai">Selesai</option>
            <option value="batal">Dibatalkan</option>
          </Select>
          <div className="grid grid-cols-1 gap-2 sm:col-span-2 sm:grid-cols-2 lg:col-span-3">
            <Input
              type="date"
              value={tglMulai}
              onChange={(e) => {
                setTglMulai(e.target.value);
                setPage(1);
              }}
              title="Dari tanggal"
            />
            <Input
              type="date"
              value={tglSelesai}
              onChange={(e) => {
                setTglSelesai(e.target.value);
                setPage(1);
              }}
              title="Sampai tanggal"
            />
          </div>
        </div>

        {paged.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#5b6b56]">
            Tidak ada transaksi yang cocok.
          </p>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#e8ede5] text-left text-[#5b6b56]">
                    <th className="py-2 pr-3">Kuitansi</th>
                    <th className="py-2 pr-3">Tanggal</th>
                    <th className="py-2 pr-3">Nama</th>
                    <th className="py-2 pr-3">MT / Pupuk</th>
                    <th className="py-2 pr-3 text-right">Total</th>
                    <th className="py-2 pr-3">Bayar</th>
                    <th className="py-2 pr-3">Terima</th>
                    <th className="py-2 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.map((t) => {
                    const isBatal = Boolean(t.dibatalkan_pada);
                    return (
                      <tr
                        key={t.id}
                        className={`border-b border-[#eef2ea] ${isBatal ? "opacity-60" : ""}`}
                      >
                        <td className="py-2.5 pr-3 font-semibold">
                          <Link
                            href={`/transaksi/${t.id}?tahun=${tahun}`}
                            className="text-[#1f4d2e] hover:underline"
                          >
                            {t.no_kuitansi}
                          </Link>
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">
                          {formatTanggal(t.tanggal)}
                        </td>
                        <td className="py-2.5 pr-3">{t.anggota_nama}</td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">
                          {t.mt} · {t.karung} krg {t.jenis}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-semibold whitespace-nowrap">
                          {formatRupiah(t.total)}
                        </td>
                        <td className="py-2.5 pr-3">
                          {isBatal ? (
                            <Badge variant="danger">Dibatalkan</Badge>
                          ) : t.status_bayar === "Sudah" ? (
                            <Badge variant="success">Sudah</Badge>
                          ) : bolehKas ? (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => handleTerimaUang(t)}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Terima Uang
                            </Button>
                          ) : (
                            <Badge variant="warning">Belum</Badge>
                          )}
                        </td>
                        <td className="py-2.5 pr-3">
                          {isBatal ? (
                            "-"
                          ) : t.status_terima === "Sudah" ? (
                            <Badge variant="success">Sudah</Badge>
                          ) : t.status_bayar === "Sudah" && bolehStok ? (
                            <Button
                              size="sm"
                              onClick={() => {
                                setTerimaTarget(t);
                                setTerimaKet("");
                                setTerimaFile(null);
                              }}
                            >
                              <Camera className="h-3.5 w-3.5" />
                              Serahkan
                            </Button>
                          ) : (
                            <Badge variant="default">Belum</Badge>
                          )}
                        </td>
                        <td className="py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex gap-1">
                            <Link
                              href={`/transaksi/${t.id}?tahun=${tahun}`}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#dfe5dc] hover:bg-[#e8ede5]"
                              title="Detail & Cetak"
                            >
                              <Eye className="h-4 w-4 text-[#1f4d2e]" />
                            </Link>
                            {!isBatal &&
                              canPerform(role, "batalkan") &&
                              !terkunci &&
                              (t.status_terima !== "Sudah" ||
                                canPerform(role, "batalkan_sudah_terima")) && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setBatalTarget(t);
                                    setAlasanBatal("");
                                    setKonfUang(false);
                                    setKonfBarang(false);
                                  }}
                                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#fca5a5] text-[#a12622] hover:bg-[#fee2e2]"
                                  title="Batalkan"
                                >
                                  <Ban className="h-4 w-4" />
                                </button>
                              )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="space-y-3 lg:hidden">
              {paged.map((t) => {
                const isBatal = Boolean(t.dibatalkan_pada);
                return (
                  <div
                    key={t.id}
                    className={`rounded-xl border border-[#dfe5dc] p-3.5 ${
                      isBatal ? "bg-[#f9f9f9] opacity-70" : "bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          href={`/transaksi/${t.id}?tahun=${tahun}`}
                          className="font-bold text-[#1f4d2e]"
                        >
                          {t.no_kuitansi}
                        </Link>
                        <div className="text-xs text-[#5b6b56]">
                          {formatTanggal(t.tanggal)} · {t.mt}
                        </div>
                      </div>
                      {isBatal ? (
                        <Badge variant="danger">Dibatalkan</Badge>
                      ) : t.status_terima === "Sudah" ? (
                        <Badge variant="success">Selesai</Badge>
                      ) : t.status_bayar === "Sudah" ? (
                        <Badge variant="warning">Belum Terima</Badge>
                      ) : (
                        <Badge variant="danger">Belum Bayar</Badge>
                      )}
                    </div>

                    <div className="mt-2 flex items-center justify-between text-sm">
                      <div>
                        <div className="font-semibold">{t.anggota_nama}</div>
                        <div className="text-[#5b6b56]">
                          {t.karung} karung {t.jenis} ({t.kg} kg)
                        </div>
                      </div>
                      <div className="text-right font-bold text-[#1f4d2e]">
                        {formatRupiah(t.total)}
                      </div>
                    </div>

                    {!isBatal && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {t.status_bayar !== "Sudah" && bolehKas && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => handleTerimaUang(t)}
                            className="flex-1"
                          >
                            Terima Uang
                          </Button>
                        )}
                        {t.status_bayar === "Sudah" && t.status_terima !== "Sudah" && bolehStok && (
                          <Button
                            size="sm"
                            onClick={() => {
                              setTerimaTarget(t);
                              setTerimaKet("");
                              setTerimaFile(null);
                            }}
                            className="flex-1"
                          >
                            <Camera className="h-4 w-4" />
                            Serahkan
                          </Button>
                        )}
                        <Link
                          href={`/transaksi/${t.id}?tahun=${tahun}`}
                          className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#b9c4b3] px-3 text-sm font-medium"
                        >
                          <Printer className="h-4 w-4" />
                          Detail / Cetak
                        </Link>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="mt-4 flex items-center justify-between text-sm">
                <span className="text-[#5b6b56]">
                  Halaman {page} dari {totalPages}
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Sebelumnya
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Berikutnya
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      {/* Modal Serah Terima */}
      <Modal
        open={Boolean(terimaTarget)}
        onClose={() => setTerimaTarget(null)}
        title={`Serah Terima ${terimaTarget?.no_kuitansi ?? ""}`}
      >
        <form onSubmit={handleSerahTerima} className="space-y-4">
          <p className="text-sm text-[#5b6b56]">
            Anggota: <strong>{terimaTarget?.anggota_nama}</strong> ·{" "}
            <strong>
              {terimaTarget?.karung} karung {terimaTarget?.jenis}
            </strong>
          </p>
          <div>
            <Label htmlFor="terima-foto">Foto Bukti (opsional, dari kamera HP)</Label>
            <Input
              id="terima-foto"
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => setTerimaFile(e.target.files?.[0] ?? null)}
              className="py-2"
            />
            <p className="mt-1 text-xs text-[#5b6b56]">
              Foto otomatis diperkecil ke JPEG (maks. 1280px, kualitas 0.7).
            </p>
          </div>
          <div>
            <Label htmlFor="terima-ket">Keterangan Penerima</Label>
            <Input
              id="terima-ket"
              value={terimaKet}
              onChange={(e) => setTerimaKet(e.target.value)}
              placeholder="Contoh: Diterima langsung oleh ybs"
            />
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={terimaLoading} className="flex-1">
              {terimaLoading ? "Mengunggah..." : "Simpan Serah Terima"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setTerimaTarget(null)}
            >
              Batal
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Pembatalan */}
      <Modal
        open={Boolean(batalTarget)}
        onClose={() => setBatalTarget(null)}
        title={`Batalkan ${batalTarget?.no_kuitansi ?? ""}`}
      >
        <form onSubmit={handleBatalkan} className="space-y-4">
          <p className="rounded-lg bg-[#fef3c7] p-3 text-sm text-[#92400e]">
            Transaksi tidak dihapus permanen. Jatah, stok, dan kas akan otomatis
            dikembalikan.
          </p>
          <div>
            <Label htmlFor="alasan-batal">Alasan Pembatalan (wajib)</Label>
            <Textarea
              id="alasan-batal"
              value={alasanBatal}
              onChange={(e) => setAlasanBatal(e.target.value)}
              placeholder="Tuliskan alasan pembatalan..."
              required
              minLength={3}
            />
          </div>

          {batalTarget?.status_bayar === "Sudah" && (
            <label className="flex items-start gap-2.5 text-sm">
              <input
                type="checkbox"
                checked={konfUang}
                onChange={(e) => setKonfUang(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[#1f4d2e]"
                required
              />
              <span>
                Saya mengonfirmasi pengembalian uang sebesar{" "}
                <strong>{formatRupiah(batalTarget.total)}</strong> kepada anggota.
              </span>
            </label>
          )}

          {batalTarget?.status_terima === "Sudah" && (
            <label className="flex items-start gap-2.5 text-sm">
              <input
                type="checkbox"
                checked={konfBarang}
                onChange={(e) => setKonfBarang(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[#1f4d2e]"
                required
              />
              <span>
                Saya menyatakan pupuk sebanyak{" "}
                <strong>
                  {batalTarget.karung} karung {batalTarget.jenis}
                </strong>{" "}
                telah dikembalikan ke gudang.
              </span>
            </label>
          )}

          <div className="flex gap-2">
            <Button
              type="submit"
              variant="danger"
              disabled={batalLoading}
              className="flex-1"
            >
              {batalLoading ? "Memproses..." : "Batalkan Transaksi"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setBatalTarget(null)}
            >
              Tutup
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
