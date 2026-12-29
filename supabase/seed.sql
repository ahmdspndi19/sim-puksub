-- PupukTani: Seed Data Awal (AMAN - tanpa NIK fiktif untuk produksi)
-- Jalankan akun admin pertama lewat: npx tsx scripts/seed-admin.ts

insert into public.musim (tahun, aktif, terkunci)
values (2026, true, false)
on conflict (tahun) do nothing;

insert into public.pengaturan (tahun, kg_per_karung, het_urea, het_npk, tambahan, min_karung, maks_karung_per_hari)
values (2026, 50, 90000, 92000, 20000, 1, 5)
on conflict (tahun) do nothing;

-- Jatah kelompok 2026 sesuai JatahTulisan.gs
insert into public.jatah_kelompok (tahun, urea_karung, npk_karung)
values (2026, 92, 92)
on conflict (tahun) do nothing;

-- CATATAN PENTING:
-- Data anggota dan NIK RDKK 2026 TIDAK diisi otomatis di sini karena file
-- legacy/DataRDKK.gs di repositori ternyata berisi duplikat Index.html (bukan data RDKK).
-- Gunakan halaman Anggota -> Impor Excel/CSV atau scripts/import-legacy.ts
-- setelah Anda menyiapkan file RDKK asli yang memuat NIK 16 digit.
