import { createAdminClient } from "@/lib/supabase/admin";
import { buildExcelBuffer } from "@/lib/excel";

const BACKUP_TABLES = [
  "musim",
  "pengaturan",
  "anggota",
  "rdkk",
  "jatah_anggota",
  "jatah_kelompok",
  "kuitansi_counter",
  "transaksi",
  "kas",
  "stok_masuk",
] as const;

export type BackupTable = (typeof BACKUP_TABLES)[number];
export const RESTORE_ORDER = BACKUP_TABLES;

export function conflictKey(table: BackupTable): string {
  if (table === "musim" || table === "pengaturan" || table === "jatah_kelompok" || table === "kuitansi_counter") {
    return "kelompok_id,tahun";
  }
  return table === "jatah_anggota" ? "tahun,anggota_id" : "id";
}

const PAGE = 1000; // batas baris per permintaan Supabase

export async function createFullBackup(
  kelompokId: string,
  tipe: "manual" | "mingguan" | "sebelum_reset",
  dibuatOleh: string | null
) {
  const admin = createAdminClient();
  const payload: Record<string, Array<Record<string, unknown>>> = {};

  for (const table of BACKUP_TABLES) {
    const rows: Array<Record<string, unknown>> = [];
    for (let from = 0; ; from += PAGE) {
      let query = admin.from(table).select("*").eq("kelompok_id", kelompokId);
      // urutan tetap agar pembagian halaman tidak melewatkan baris
      for (const col of conflictKey(table).split(",")) query = query.order(col);
      const { data, error } = await query.range(from, from + PAGE - 1);
      if (error) {
        throw new Error(`Gagal membaca tabel ${table}: ${error.message}`);
      }
      rows.push(...(data ?? []));
      if ((data?.length ?? 0) < PAGE) break;
    }
    payload[table] = rows;
  }

  const now = new Date();
  const stamp = now.toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const nama = `backup-${tipe}-${stamp}`;

  const jsonContent = JSON.stringify(
    {
      version: 2,
      app: "PupukTani",
      kelompok_id: kelompokId,
      created_at: now.toISOString(),
      tipe,
      tables: payload,
    },
    null,
    2
  );
  const jsonBuffer = Buffer.from(jsonContent, "utf-8");

  const xlsxBuffer = buildExcelBuffer(
    BACKUP_TABLES.map((t) => ({ name: t, rows: payload[t] }))
  );

  const pathJson = `${kelompokId}/${nama}.json`;
  const pathXlsx = `${kelompokId}/${nama}.xlsx`;

  const { error: uploadJsonErr } = await admin.storage
    .from("backups")
    .upload(pathJson, jsonBuffer, {
      contentType: "application/json",
      upsert: false,
    });
  if (uploadJsonErr) {
    throw new Error(`Gagal mengunggah backup JSON: ${uploadJsonErr.message}`);
  }

  const { error: uploadXlsxErr } = await admin.storage
    .from("backups")
    .upload(pathXlsx, xlsxBuffer, {
      contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      upsert: false,
    });
  if (uploadXlsxErr) {
    throw new Error(`Gagal mengunggah backup Excel: ${uploadXlsxErr.message}`);
  }

  const { data: logRow, error: logErr } = await admin
    .from("backup_log")
    .insert({
      kelompok_id: kelompokId,
      nama,
      tipe,
      path_json: pathJson,
      path_xlsx: pathXlsx,
      ukuran_bytes: jsonBuffer.byteLength + xlsxBuffer.byteLength,
      dibuat_oleh: dibuatOleh,
    })
    .select("*")
    .single();

  if (logErr) {
    throw new Error(`Gagal mencatat riwayat backup: ${logErr.message}`);
  }

  return logRow;
}
