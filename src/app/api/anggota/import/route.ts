import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { rdkkImportRowSchema } from "@/lib/validation";
import { sanitizeErrorMessage } from "@/lib/utils";
import { z } from "zod";

const importBodySchema = z.object({
  tahun: z.coerce.number().int().min(2020).max(2100),
  rows: z.array(rdkkImportRowSchema).min(1, "Tidak ada baris data untuk diimpor."),
});

export async function POST(request: Request) {
  try {
    const current = await getCurrentUser();
    if (!current || current.profile.peran !== "admin") {
      return NextResponse.json({ error: "Hanya admin yang dapat mengimpor RDKK." }, { status: 403 });
    }

    const body = await request.json();
    const parsed = importBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: sanitizeErrorMessage(parsed.error.issues[0]?.message || "Format data tidak valid.") },
        { status: 400 }
      );
    }

    const { tahun, rows } = parsed.data;

    // Cek duplikasi NIK dan no_anggota di dalam file
    const nikSet = new Set<string>();
    const noSet = new Set<number>();
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (nikSet.has(r.nik)) {
        return NextResponse.json(
          { error: `Baris ${i + 1} (${r.nama}): NIK duplikat di dalam file impor.` },
          { status: 400 }
        );
      }
      if (noSet.has(r.no_anggota)) {
        return NextResponse.json(
          { error: `Baris ${i + 1} (${r.nama}): No anggota ${r.no_anggota} duplikat di dalam file.` },
          { status: 400 }
        );
      }
      nikSet.add(r.nik);
      noSet.add(r.no_anggota);
    }

    const admin = createAdminClient();
    const kelompok_id = current.profile.kelompok_id;

    // Pastikan musim tahun tersebut ada & tidak terkunci
    const { data: musim } = await admin
      .from("musim")
      .select("tahun, terkunci")
      .eq("kelompok_id", kelompok_id)
      .eq("tahun", tahun)
      .maybeSingle();
    if (!musim) {
      return NextResponse.json({ error: `Musim tahun ${tahun} belum terdaftar.` }, { status: 400 });
    }
    if (musim.terkunci) {
      return NextResponse.json({ error: `Musim tahun ${tahun} sudah terkunci.` }, { status: 400 });
    }

    // Simpan semua (upsert per NIK dan per (tahun, no_anggota))
    let jumlah = 0;
    for (const r of rows) {
      const { data: anggota, error: aErr } = await admin
        .from("anggota")
        .upsert(
          {
            kelompok_id,
            nik: r.nik,
            nama: r.nama,
            no_hp: r.no_hp || null,
            alamat: r.alamat || null,
            aktif: true,
          },
          { onConflict: "kelompok_id,nik" }
        )
        .select("id")
        .single();

      if (aErr || !anggota) {
        return NextResponse.json(
          { error: sanitizeErrorMessage(`Gagal menyimpan anggota ${r.nama}: ${aErr?.message || "unknown"}`) },
          { status: 500 }
        );
      }

      const { error: rErr } = await admin.from("rdkk").upsert(
        {
          kelompok_id,
          tahun,
          anggota_id: anggota.id,
          no_anggota: r.no_anggota,
          luas_ha: r.luas_ha,
          urea_mt1_kg: r.urea_mt1_kg,
          urea_mt2_kg: r.urea_mt2_kg,
          urea_mt3_kg: r.urea_mt3_kg,
          npk_mt1_kg: r.npk_mt1_kg,
          npk_mt2_kg: r.npk_mt2_kg,
          npk_mt3_kg: r.npk_mt3_kg,
        },
        { onConflict: "tahun,anggota_id" }
      );

      if (rErr) {
        return NextResponse.json(
          { error: sanitizeErrorMessage(`Gagal menyimpan RDKK ${r.nama}: ${rErr.message}`) },
          { status: 500 }
        );
      }

      if (r.jatah_urea !== undefined || r.jatah_npk !== undefined) {
        await admin.from("jatah_anggota").upsert(
          {
            kelompok_id,
            tahun,
            anggota_id: anggota.id,
            urea_karung: r.jatah_urea ?? 0,
            npk_karung: r.jatah_npk ?? 0,
          },
          { onConflict: "tahun,anggota_id" }
        );
      }

      jumlah++;
    }

    return NextResponse.json({ ok: true, jumlah });
  } catch {
    return NextResponse.json({ error: "Terjadi kesalahan saat mengimpor RDKK." }, { status: 500 });
  }
}
