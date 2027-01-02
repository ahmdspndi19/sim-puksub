-- PupukTani: Seed Data Awal (AMAN - tanpa NIK fiktif untuk produksi)
-- Mengisi Kelompok Tani 1 (dibuat oleh migrasi multi_kelompok).
-- Jalankan akun admin pertama lewat: npx tsx scripts/seed-admin.ts

insert into public.musim (kelompok_id, tahun, aktif, terkunci)
values ('00000000-0000-4000-8000-000000000001', 2026, true, false)
on conflict (kelompok_id, tahun) do nothing;

insert into public.pengaturan (kelompok_id, tahun, kg_per_karung, het_urea, het_npk, tambahan, min_karung, maks_karung_per_hari)
values ('00000000-0000-4000-8000-000000000001', 2026, 50, 90000, 92000, 20000, 1, 5)
on conflict (kelompok_id, tahun) do nothing;

-- Jatah kelompok 2026 sesuai JatahTulisan.gs
insert into public.jatah_kelompok (kelompok_id, tahun, urea_karung, npk_karung)
values ('00000000-0000-4000-8000-000000000001', 2026, 92, 92)
on conflict (kelompok_id, tahun) do nothing;

-- CATATAN PENTING:
-- Data anggota dan NIK RDKK 2026 TIDAK diisi otomatis di sini karena file
-- legacy/DataRDKK.gs di repositori ternyata berisi duplikat Index.html (bukan data RDKK).
-- Gunakan halaman Anggota -> Impor Excel/CSV atau scripts/import-legacy.ts
-- setelah Anda menyiapkan file RDKK asli yang memuat NIK 16 digit.
