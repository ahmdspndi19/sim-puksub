import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRupiah(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return "Rp0";
  return "Rp" + Math.round(num).toLocaleString("id-ID");
}

export function formatTanggal(dateStr: string | null | undefined): string {
  if (!dateStr) return "-";
  const d = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Makassar",
  });
}

export function todayWita(): string {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Makassar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return fmt.format(now);
}

/**
 * Mencegah formula injection saat ekspor Excel/CSV.
 * Teks berawalan = + - @ tab atau CR diawali tanda kutip tunggal.
 */
export function sanitizeSpreadsheetCell(value: unknown): string | number | boolean | null {
  if (value === null || value === undefined) return "";
  if (typeof value === "number" || typeof value === "boolean") return value;
  const s = String(value);
  if (/^[=+\-@\t\r]/.test(s)) {
    return `'${s}`;
  }
  return s;
}

/** Samarkan NIK (tampilkan 4 digit terakhir) */
export function maskNik(nik: string | null | undefined): string {
  if (!nik || nik.length < 4) return "****";
  return "*".repeat(Math.max(nik.length - 4, 0)) + nik.slice(-4);
}

/** Normalisasi nomor HP Indonesia menjadi format wa.me (628...) */
export function buildWhatsAppUrl(phone: string | null | undefined, message: string): string | null {
  if (!phone) return null;
  let clean = phone.replace(/[^\d]/g, "");
  if (!clean) return null;
  if (clean.startsWith("0")) clean = "62" + clean.slice(1);
  else if (!clean.startsWith("62")) clean = "62" + clean;
  return `https://wa.me/${clean}?text=${encodeURIComponent(message)}`;
}

/** Pemetaan username -> email internal Supabase Auth */
export function usernameToEmail(username: string): string {
  return `${username.trim().toLowerCase()}@pupuktani.local`;
}

/** Hapus NIK dari pesan error agar tidak pernah bocor ke log/UI */
export function sanitizeErrorMessage(msg: string): string {
  return msg.replace(/\b\d{16}\b/g, "************XXXX");
}
