"use client";

import { Toast } from "@/components/ui/toast";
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
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { buatPathFoto } from "@/lib/foto";
import { compressImageToJpeg } from "@/lib/image";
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
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { PenebusanForm } from "@/components/penebusan-form";
import { BelumDiambil } from "@/components/belum-diambil";
import { canPerform } from "@/lib/types";
import type {
  AnggotaRingkas,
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
  const [tab, setTab] = React.useState<"transaksi" | "ambil">("transaksi");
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
  const [terimaPreview, setTerimaPreview] = React.useState<string | null>(null);
  const [terimaLoading, setTerimaLoading] = React.useState(false);

  // Modal konfirmasi terima uang
  const [bayarTarget, setBayarTarget] = React.useState<TransaksiDetail | null>(null);
  const [bayarLoading, setBayarLoading] = React.useState(false);

  React.useEffect(() => {
    if (!terimaFile) {
      setTerimaPreview(null);
      return;
    }
    const url = URL.createObjectURL(terimaFile);
    setTerimaPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [terimaFile]);

  // Modal pembatalan
  const [batalTarget, setBatalTarget] = React.useState<TransaksiDetail | null>(null);
  const [alasanBatal, setAlasanBatal] = React.useState("");
  const [konfUang, setKonfUang] = React.useState(false);
  const [konfBarang, setKonfBarang] = React.useState(false);
  const [batalLoading, setBatalLoading] = React.useState(false);

  const [filterBuka, setFilterBuka] = React.useState(false);
  const extra = filterBuka ? "" : "hidden lg:block";
  const jumlahFilter = [filterJenis, filterMt, tglMulai, tglSelesai].filter(Boolean).length;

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
      if (filterStatus === "belum_terima" && (t.dibatalkan_pada || t.status_terima === "Sudah")) return false;
      if (filterStatus === "selesai" && (t.dibatalkan_pada || t.status_bayar !== "Sudah" || t.status_terima !== "Sudah")) return false;
      if (tglMulai && t.tanggal < tglMulai) return false;
      if (tglSelesai && t.tanggal > tglSelesai) return false;
      return true;
    });
  }, [transaksi, search, filterJenis, filterMt, filterStatus, tglMulai, tglSelesai]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const paged = filtered.slice((page - 1) * perPage, page * perPage);

  function selesai(pesan: { type: "ok" | "err"; text: string }) {
    setMsg(pesan);
    if (pesan.type === "ok") router.refresh();
  }

  async function handleTerimaUang(t: TransaksiDetail) {
    setBayarTarget(t);
  }

  async function konfirmasiTerimaUang() {
    if (!bayarTarget) return;
    setBayarLoading(true);
    setMsg(null);
    const { error } = await supabase.rpc("rpc_terima_uang", {
      p_transaksi_id: bayarTarget.id,
      p_tgl_bayar: todayWita(),
    });
    setBayarLoading(false);
    const no = bayarTarget.no_kuitansi;
    setBayarTarget(null);
    if (error) {
      setMsg({ type: "err", text: error.message });
    } else {
      setMsg({ type: "ok", text: `Pembayaran ${no} berhasil dicatat.` });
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
        const path = await buatPathFoto(supabase, tahun, terimaTarget.no_kuitansi);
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

  const bolehBatal = (t: TransaksiDetail) =>
    !t.dibatalkan_pada && canPerform(role, "batalkan") && !terkunci &&
    (t.status_terima !== "Sudah" || canPerform(role, "batalkan_sudah_terima"));

  function bukaBatal(t: TransaksiDetail) {
    setBatalTarget(t);
    setAlasanBatal("");
    setKonfUang(false);
    setKonfBarang(false);
  }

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

      <Toast msg={msg} onClose={() => setMsg(null)} />

      <div className="flex gap-2" role="tablist">
        {([["transaksi", "Penebusan"], ["ambil", `Belum Diambil (${new Set(transaksi.filter((t) => !t.dibatalkan_pada && t.status_bayar === "Sudah" && t.status_terima !== "Sudah").map((t) => t.anggota_id)).size})`]] as const).map(([id, label]) => (
          <Button key={id} type="button" role="tab" aria-selected={tab === id} variant={tab === id ? undefined : "outline"}
            onClick={() => setTab(id)}>
            {label}
          </Button>
        ))}
      </div>

      {tab === "ambil" && (
        <BelumDiambil tahun={tahun} transaksi={transaksi} bolehSerah={bolehStok} onSelesai={selesai} />
      )}

      {tab === "transaksi" && bolehTebus && (
        aktifAnggota.length === 0 ? (
          <Card>
            <p className="text-sm text-[#5b6b56]">
              Belum ada anggota di RDKK tahun {tahun}.{" "}
              <Link href={`/anggota?tahun=${tahun}`} className="font-semibold text-[#1f4d2e] underline">
                Tambahkan atau impor anggota dulu.
              </Link>
            </p>
          </Card>
        ) : (
          <PenebusanForm tahun={tahun} pengaturan={pengaturan} anggota={aktifAnggota}
            bolehLunas={bolehKas} bolehSerah={bolehStok} onSelesai={selesai} />
        )
      )}

      {/* Filter & Daftar Transaksi */}
      {tab === "transaksi" && (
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
              aria-label="Cari kuitansi atau nama anggota"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari kuitansi atau nama..."
              className="pl-9"
            />
          </div>
          <Button type="button" variant="outline" className="lg:hidden" aria-expanded={filterBuka}
            onClick={() => setFilterBuka((v) => !v)}>
            {filterBuka ? "Tutup filter" : `Filter lain${jumlahFilter ? ` (${jumlahFilter})` : ""}`}
          </Button>
          <Select
            className={extra}
            aria-label="Jenis"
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
            className={extra}
            aria-label="Musim tanam"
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
            aria-label="Filter status transaksi"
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
          <div className={`${filterBuka ? "grid" : "hidden lg:grid"} grid-cols-1 gap-2 sm:col-span-2 sm:grid-cols-2 lg:col-span-3`}>
            <Input
              type="date"
              aria-label="Dari tanggal"
              value={tglMulai}
              onChange={(e) => {
                setTglMulai(e.target.value);
                setPage(1);
              }}
            />
            <Input
              type="date"
              aria-label="Sampai tanggal"
              value={tglSelesai}
              onChange={(e) => {
                setTglSelesai(e.target.value);
                setPage(1);
              }}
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
            <div data-tabel tabIndex={0} role="region" aria-label="Tabel data" className="hidden overflow-x-auto lg:block">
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
                          ) : bolehStok ? (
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
                              className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#dfe5dc] hover:bg-[#e8ede5]"
                              aria-label={`Detail dan cetak ${t.no_kuitansi}`}
                            >
                              <Eye className="h-4 w-4 text-[#1f4d2e]" />
                            </Link>
                            {bolehBatal(t) && (
                                <button
                                  type="button"
                                  onClick={() => bukaBatal(t)}
                                  className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#fca5a5] text-[#a12622] hover:bg-[#fee2e2]"
                                  aria-label={`Batalkan ${t.no_kuitansi}`}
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
                      ) : t.status_terima === "Sudah" && t.status_bayar !== "Sudah" ? (
                        <Badge variant="danger">Kasbon</Badge>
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
                        {t.status_terima !== "Sudah" && bolehStok && (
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
                          className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#6f7f6a] px-3 text-sm font-medium"
                        >
                          <Printer className="h-4 w-4" />
                          Detail
                        </Link>
                        {bolehBatal(t) && (
                          <Button size="sm" variant="outline" className="text-[#a12622]" onClick={() => bukaBatal(t)}>
                            Batalkan
                          </Button>
                        )}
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
      )}

      {/* Modal Serah Terima */}
      <Modal
        open={Boolean(terimaTarget)}
        onClose={() => setTerimaTarget(null)}
        title={`Serah Terima ${terimaTarget?.no_kuitansi ?? ""}`}
      >
        <form onSubmit={handleSerahTerima} className="space-y-4">
          {terimaTarget && terimaTarget.status_bayar !== "Sudah" && (
            <p className="rounded-lg bg-[#fef3c7] p-3 text-sm text-[#92400e]">
              <strong>Kasbon:</strong> {terimaTarget.anggota_nama} belum membayar{" "}
              {formatRupiah(terimaTarget.total)}. Pupuk tetap bisa diserahkan, pembayaran dicatat
              kemudian.
            </p>
          )}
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
            {terimaPreview && (
              <div className="mt-2 flex items-start gap-3">
                <img
                  src={terimaPreview}
                  alt="Pratinjau foto serah terima"
                  className="h-24 w-24 rounded-lg border border-[#dfe5dc] object-cover"
                />
                <Button type="button" size="sm" variant="outline" onClick={() => setTerimaFile(null)}>
                  Hapus foto
                </Button>
              </div>
            )}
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
            <label className="flex min-h-[44px] items-start gap-3 text-sm">
              <input
                type="checkbox"
                checked={konfUang}
                onChange={(e) => setKonfUang(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 accent-[#1f4d2e]"
                required
              />
              <span>
                Saya mengonfirmasi pengembalian uang sebesar{" "}
                <strong>{formatRupiah(batalTarget.total)}</strong> kepada anggota.
              </span>
            </label>
          )}

          {batalTarget?.status_terima === "Sudah" && (
            <label className="flex min-h-[44px] items-start gap-3 text-sm">
              <input
                type="checkbox"
                checked={konfBarang}
                onChange={(e) => setKonfBarang(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 accent-[#1f4d2e]"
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

      <ConfirmModal
        open={Boolean(bayarTarget)}
        title="Konfirmasi Pembayaran"
        message={
          bayarTarget ? (
            <>
              Terima pembayaran untuk kuitansi <strong>{bayarTarget.no_kuitansi}</strong>{" "}
              sebesar <strong>{formatRupiah(bayarTarget.total)}</strong> dari{" "}
              <strong>{bayarTarget.anggota_nama}</strong>?
            </>
          ) : null
        }
        confirmLabel="Ya, Terima Uang"
        loading={bayarLoading}
        onConfirm={konfirmasiTerimaUang}
        onClose={() => setBayarTarget(null)}
      />
    </div>
  );
}
