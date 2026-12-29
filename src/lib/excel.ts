import * as XLSX from "xlsx";
import { sanitizeSpreadsheetCell } from "@/lib/utils";

/**
 * Buat file Excel (.xlsx) aman dari formula injection.
 * Mengembalikan Buffer (server) atau memicu unduhan (browser).
 */
export function buildExcelBuffer(
  sheets: Array<{ name: string; rows: Array<Record<string, unknown>> }>
): Buffer {
  const wb = XLSX.utils.book_new();
  for (const sheet of sheets) {
    const safeRows = sheet.rows.map((row) => {
      const safe: Record<string, string | number | boolean | null> = {};
      for (const [key, value] of Object.entries(row)) {
        safe[key] = sanitizeSpreadsheetCell(value);
      }
      return safe;
    });
    const ws = XLSX.utils.json_to_sheet(safeRows);
    XLSX.utils.book_append_sheet(wb, ws, sheet.name.slice(0, 31));
  }
  return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
}

export function downloadExcelBrowser(
  filename: string,
  sheets: Array<{ name: string; rows: Array<Record<string, unknown>> }>
) {
  const wb = XLSX.utils.book_new();
  for (const sheet of sheets) {
    const safeRows = sheet.rows.map((row) => {
      const safe: Record<string, string | number | boolean | null> = {};
      for (const [key, value] of Object.entries(row)) {
        safe[key] = sanitizeSpreadsheetCell(value);
      }
      return safe;
    });
    const ws = XLSX.utils.json_to_sheet(safeRows);
    XLSX.utils.book_append_sheet(wb, ws, sheet.name.slice(0, 31));
  }
  XLSX.writeFile(wb, filename);
}

export function downloadCsvBrowser(
  filename: string,
  rows: Array<Record<string, unknown>>
) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const lines = [
    headers.map((h) => `"${String(h).replace(/"/g, '""')}"`).join(","),
    ...rows.map((row) =>
      headers
        .map((h) => {
          const val = sanitizeSpreadsheetCell(row[h]);
          return `"${String(val ?? "").replace(/"/g, '""')}"`;
        })
        .join(",")
    ),
  ];
  const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
