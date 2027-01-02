"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Home,
  ShoppingCart,
  Users,
  Wallet,
  Package,
  FileSpreadsheet,
  Settings,
  UserCog,
  Wrench,
  ShieldCheck,
  Building2,
  LogOut,
  KeyRound,
  WifiOff,
  Menu,
  X,
} from "lucide-react";
import type { Musim, Profile } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button, Label } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/modal";
import { PasswordInput } from "@/components/ui/password-input";

const NAV_ITEMS = [
  { href: "/", label: "Beranda", icon: Home, roles: ["admin", "bendahara", "petugas", "viewer"] },
  { href: "/penebusan", label: "Penebusan", icon: ShoppingCart, roles: ["admin", "bendahara", "petugas", "viewer"] },
  { href: "/anggota", label: "Anggota", icon: Users, roles: ["admin", "bendahara", "petugas", "viewer"] },
  { href: "/stok", label: "Stok", icon: Package, roles: ["admin", "bendahara", "petugas", "viewer"] },
  { href: "/kas", label: "Kas", icon: Wallet, roles: ["admin", "bendahara", "petugas", "viewer"] },
  { href: "/laporan", label: "Laporan", icon: FileSpreadsheet, roles: ["admin", "bendahara", "petugas", "viewer"] },
  { href: "/kelompok", label: "Kelompok", icon: Building2, roles: ["admin"], superOnly: true },
  { href: "/pengaturan", label: "Pengaturan", icon: Settings, roles: ["admin"] },
  { href: "/pengguna", label: "Pengguna", icon: UserCog, roles: ["admin"] },
  { href: "/perawatan", label: "Perawatan", icon: Wrench, roles: ["admin"] },
  { href: "/audit", label: "Audit Log", icon: ShieldCheck, roles: ["admin"] },
];

const MOBILE_PRIMARY = ["/", "/penebusan", "/anggota", "/kas"];

const ROLE_LABELS: Record<Profile["peran"], string> = {
  admin: "Admin",
  bendahara: "Bendahara",
  petugas: "Petugas",
  viewer: "Viewer",
};

export function AppShell({
  profile,
  musimList,
  selectedTahun,
  children,
}: {
  profile: Profile;
  musimList: Musim[];
  selectedTahun: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [gantiTahun, startGantiTahun] = React.useTransition();
  const tahunParam = Number(searchParams.get("tahun"));
  const tahun = musimList.some((m) => m.tahun === tahunParam) ? tahunParam : selectedTahun;
  const [online, setOnline] = React.useState(true);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [pwdOpen, setPwdOpen] = React.useState(profile.wajib_ganti_password);
  const [pwdLama, setPwdLama] = React.useState("");
  const [pwdBaru, setPwdBaru] = React.useState("");
  const [pwdKonf, setPwdKonf] = React.useState("");
  const [pwdErr, setPwdErr] = React.useState("");
  const [pwdOk, setPwdOk] = React.useState("");
  const [pwdLoading, setPwdLoading] = React.useState(false);

  React.useEffect(() => {
    setOnline(navigator.onLine);
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  const visibleNav = NAV_ITEMS.filter(
    (item) => item.roles.includes(profile.peran) && (!item.superOnly || profile.super_admin)
  );
  const namaKelompok = profile.kelompok?.nama ?? "Kelompok Tani";
  const mobilePrimary = visibleNav.filter((item) => MOBILE_PRIMARY.includes(item.href));

  function handleTahunChange(newTahun: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tahun", newTahun);
    startGantiTahun(() => router.push(`${pathname}?${params.toString()}`));
  }

  function withTahun(href: string) {
    return `${href}?tahun=${tahun}`;
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.replace("/login");
  }

  async function handleGantiPassword(e: React.FormEvent) {
    e.preventDefault();
    setPwdErr("");
    setPwdOk("");
    if (pwdBaru.length < 8) {
      setPwdErr("Password baru minimal 8 karakter.");
      return;
    }
    if (pwdBaru !== pwdKonf) {
      setPwdErr("Konfirmasi password tidak cocok.");
      return;
    }
    setPwdLoading(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          passwordLama: pwdLama,
          passwordBaru: pwdBaru,
          konfirmasi: pwdKonf,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal mengganti password.");
      setPwdOk("Password berhasil diganti.");
      setPwdLama("");
      setPwdBaru("");
      setPwdKonf("");
      setTimeout(() => {
        setPwdOpen(false);
        setPwdOk("");
        router.refresh();
      }, 800);
    } catch (err) {
      setPwdErr(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setPwdLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f4f6f1]">
      {/* Banner offline */}
      {!online && (
        <div
          role="alert"
          aria-live="assertive"
          className="no-print sticky top-0 z-50 flex items-center justify-center gap-2 bg-[#92400e] px-4 py-2 text-sm font-medium text-white"
        >
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>Anda sedang offline. Penyimpanan data membutuhkan koneksi internet.</span>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-56 flex-col bg-[#1f4d2e] text-white md:flex">
        <div className="flex items-center gap-2.5 border-b border-white/15 px-5 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#3f7a4c] font-bold">
            PT
          </div>
          <div className="min-w-0">
            <div className="text-base font-bold leading-tight">PupukTani</div>
            <div className="truncate text-xs text-white/80" title={namaKelompok}>{namaKelompok}</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={withTahun(item.href)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-[42px] items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors",
                  active
                    ? "bg-[#3f7a4c] text-white"
                    : "text-white/85 hover:bg-white/10 hover:text-white"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-white/15 p-3 text-xs text-white/80">
          <div className="truncate font-semibold text-white">{profile.nama}</div>
          <div className="mb-2 text-white/70">{ROLE_LABELS[profile.peran]}</div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setPwdOpen(true)}
              className="flex flex-1 items-center justify-center gap-1 rounded-md bg-white/10 px-2 py-2 text-xs font-medium hover:bg-white/20"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Sandi
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="flex flex-1 items-center justify-center gap-1 rounded-md bg-white/10 px-2 py-2 text-xs font-medium hover:bg-[#a12622]"
            >
              <LogOut className="h-3.5 w-3.5" />
              Keluar
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-h-screen flex-col md:pl-56">
        {/* Top bar */}
        <header className="no-print sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-[#dfe5dc] bg-white/95 px-4 py-3 backdrop-blur-sm md:px-6">
          <div className="flex min-w-0 items-center gap-2 md:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1f4d2e] text-xs font-bold text-white">
              PT
            </div>
            <div className="min-w-0">
              <div className="font-bold leading-tight text-[#1f4d2e]">PupukTani</div>
              <div className="truncate text-xs text-[#5b6b56]">{namaKelompok}</div>
            </div>
          </div>

          <div className="hidden text-sm text-[#5b6b56] md:block">
            {profile.nama} · <span className="font-medium text-[#1f4d2e]">{ROLE_LABELS[profile.peran]}</span>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="pilih-tahun" className="sr-only">
              Pilih Tahun Musim
            </label>
            <select
              id="pilih-tahun"
              value={String(tahun)}
              disabled={gantiTahun}
              onChange={(e) => handleTahunChange(e.target.value)}
              className="min-h-[40px] rounded-lg border border-[#b9c4b3] bg-[#f4f6f1] px-3 text-sm font-semibold text-[#1f4d2e]"
            >
              {musimList.map((m) => (
                <option key={m.tahun} value={m.tahun}>
                  {m.tahun}
                  {m.terkunci ? " (Terkunci)" : ""}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Menu lainnya"
              aria-expanded={menuOpen}
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#dfe5dc] text-[#1f4d2e] md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </header>

        <main
          aria-busy={gantiTahun}
          className={cn(
            "mx-auto w-full max-w-7xl flex-1 p-4 pb-28 md:p-6 md:pb-8",
            gantiTahun && "animate-pulse"
          )}
        >{children}</main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navigasi utama"
        className="no-print fixed inset-x-0 bottom-0 z-30 flex border-t border-[#dfe5dc] bg-[#1f4d2e] px-1 pt-1 pb-[calc(4px+env(safe-area-inset-bottom))] text-white md:hidden"
      >
        {mobilePrimary.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={withTahun(item.href)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-[54px] flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-xs font-medium",
                active ? "bg-[#3f7a4c] text-white" : "text-white/85"
              )}
            >
              <Icon className="h-5 w-5" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="Menu lainnya"
          aria-expanded={menuOpen}
          className="flex min-h-[54px] flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-xs font-medium text-white/85"
        >
          <Menu className="h-5 w-5" />
          <span>Lainnya</span>
        </button>
      </nav>

      {/* Mobile Drawer Menu */}
      {menuOpen && (
        <div
          className="no-print fixed inset-0 z-50 bg-black/50 md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMenuOpen(false);
          }}
        >
          <div className="absolute inset-y-0 right-0 flex w-72 max-w-[85vw] flex-col bg-[#1f4d2e] p-4 pb-[calc(16px+env(safe-area-inset-bottom))] text-white shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-white/15 pb-3">
              <div>
                <div className="font-bold">{profile.nama}</div>
                <div className="text-xs text-white/80">{ROLE_LABELS[profile.peran]}</div>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Tutup menu"
                className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-1 overflow-y-auto">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={withTahun(item.href)}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setMenuOpen(false)}
                    className={cn(
                      "flex min-h-[48px] items-center gap-3 rounded-lg px-3 text-sm font-medium",
                      active ? "bg-[#3f7a4c]" : "hover:bg-white/10"
                    )}
                  >
                    <Icon className="h-5 w-5" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
            <div className="mt-4 space-y-2 border-t border-white/15 pt-3">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setPwdOpen(true);
                }}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-white/10 text-sm font-medium"
              >
                <KeyRound className="h-4 w-4" />
                Ganti Password
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#a12622] text-sm font-medium"
              >
                <LogOut className="h-4 w-4" />
                Keluar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Ganti Password */}
      <Modal
        open={pwdOpen}
        onClose={() => {
          if (!profile.wajib_ganti_password) setPwdOpen(false);
        }}
        title={
          profile.wajib_ganti_password
            ? "Wajib Ganti Password Awal"
            : "Ganti Password"
        }
      >
        {profile.wajib_ganti_password && (
          <p className="mb-3 rounded-lg bg-[#fef3c7] p-3 text-sm text-[#92400e]">
            Demi keamanan, Anda wajib mengganti password awal sebelum melanjutkan.
          </p>
        )}
        <form onSubmit={handleGantiPassword} className="space-y-3">
          <div>
            <Label htmlFor="pwd-lama">Password Lama</Label>
            <PasswordInput
              id="pwd-lama"
              value={pwdLama}
              onChange={(e) => setPwdLama(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>
          <div>
            <Label htmlFor="pwd-baru">Password Baru (min. 8 karakter)</Label>
            <PasswordInput
              id="pwd-baru"
              value={pwdBaru}
              onChange={(e) => setPwdBaru(e.target.value)}
              minLength={8}
              autoComplete="new-password"
              required
            />
          </div>
          <div>
            <Label htmlFor="pwd-konf">Konfirmasi Password Baru</Label>
            <PasswordInput
              id="pwd-konf"
              value={pwdKonf}
              onChange={(e) => setPwdKonf(e.target.value)}
              minLength={8}
              autoComplete="new-password"
              required
            />
          </div>
          {pwdErr && <p className="text-sm font-medium text-[#a12622]">{pwdErr}</p>}
          {pwdOk && <p className="text-sm font-medium text-[#166534]">{pwdOk}</p>}
          <div className="flex gap-2 pt-2">
            <Button type="submit" disabled={pwdLoading} className="flex-1">
              {pwdLoading ? "Menyimpan..." : "Simpan Password"}
            </Button>
            {!profile.wajib_ganti_password && (
              <Button type="button" variant="outline" onClick={() => setPwdOpen(false)}>
                Batal
              </Button>
            )}
          </div>
        </form>
      </Modal>
    </div>
  );
}
