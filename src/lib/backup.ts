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

export async function createFullBackup(
  tipe: "manual" | "mingguan" | "sebelum_reset",
  dibuatOleh: string | null
) {
  const admin = createAdminClient();
  const payload: Record<string, Array<Record<string, unknown>>> = {};

  for (const table of BACKUP_TABLES) {
    const { data, error } = await admin.from(table).select("*");
    if (error) {
      throw new Error(`Gagal membaca tabel ${table}: ${error.message}`);
    }
    payload[table] = (data ?? []) as Array<Record<string, unknown>>;
  }

  const now = new Date();
  const stamp = now.toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const nama = `backup-${tipe}-${stamp}`;

  const jsonContent = JSON.stringify(
    {
      version: 1,
      app: "PupukTani",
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

  const pathJson = `${nama}.json`;
  const pathXlsx = `${nama}.xlsx`;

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
