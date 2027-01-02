# Layanan Pupuk Subsidi Kelompok Tani

Nama lama proyek: PupukTani (masih dipakai pada domain login `@pupuktani.local`, database, dan isi backup; jangan diganti).

## Identitas & Tampilan

- Beranda: Pintasan ikon ala aplikasi (hanya HP), Perlu tindakan, kartu Progres anggota, kartu Uang, lalu Stok dan jatah.
- Notifikasi berhasil hilang setelah 2,5 detik; pesan gagal tetap sampai ditutup.

- Nama aplikasi dan kelompok diatur di `src/lib/identitas.ts`.
- Logo: `public/icon.svg`, beserta `icon-192.png`, `icon-512.png`, dan `apple-touch-icon.png` (buat ulang PNG bila logo diganti).
- Tampilan mengutamakan HP: navigasi bawah, kartu layanan di Beranda, dan ruang aman untuk layar berponi.
- Jarak HP: antarbagian 24px, isi kartu 16px; huruf minimal 16px dan target sentuh minimal 48px.
- Nama kelompok di header berasal dari database; ubah lewat menu **Kelompok**.

Migrasi dari Google Apps Script + Google Sheets ke **Next.js (App Router, TypeScript strict) + Tailwind CSS + Supabase (Postgres, Auth, RLS, Storage)**.

## Fitur Utama

- **Multi Kelompok Tani:** Setiap kelompok memiliki anggota, musim, harga, transaksi, kas, stok, pengguna, audit, dan backup sendiri. Pemisahan ditegakkan di database (RLS & RPC).
- **Autentikasi & Peran (RBAC):** Login `username` + `password` (dipetakan ke `username@pupuktani.local`), 6 peran (`admin`, `ketua`, `sekretaris`, `bendahara`, `petugas`, `viewer`), rate limit 5x gagal = kunci 15 menit, wajib ganti password awal, dan hak akses diperiksa di server & RLS.
- **Kasbon:** Pupuk boleh diserahkan sebelum dibayar; pembayarannya dicatat kemudian. Transaksi seperti ini berlabel **Kasbon** dan belum masuk kas sampai uang diterima. Stok langsung berkurang saat pupuk diserahkan.
- **Ringkasan Status Anggota:** Kartu di Beranda dan tab **Status Anggota** di Laporan (bisa dicari, dicetak, dan diekspor): kasbon, sudah bayar belum diambil, belum pernah bayar dan serah terima, serta tebusan lain yang belum dibayar.
- **Integritas Data Transaksional:** Semua mutasi penebusan, pembayaran, serah terima, pembatalan, kas, stok, jatah, dan reset dijalankan lewat RPC Postgres dengan `pg_advisory_xact_lock` per tahun sehingga aman dari race condition.
- **Nomor Kuitansi Unik:** Format `KW-2026-0001` dari tabel counter per tahun (tidak pernah dipakai ulang).
- **Keamanan NIK & Foto:** NIK disamarkan di level database (`v_anggota_safe` / `v_transaksi_detail`) untuk non-admin dan di `audit_log`. Foto serah terima dikompres ke JPEG (maks. 1280px, kualitas 0.7) dan disimpan di bucket privat dengan signed URL 5 menit.
- **Backup & Reset Aman:** Backup JSON + Excel otomatis (Vercel Cron mingguan) dan manual ke bucket privat. Reset hanya menghapus tahun terpilih setelah backup berhasil dibuat.
- **PWA & Responsif HP:** Tampilan hijau tani (`#1f4d2e`, `#3f7a4c`, `#f4f6f1`, aksen padi `#f2c230`), navigasi bawah di HP, sidebar di desktop, indikator offline.

## Catatan Penting Data RDKK 2026

> File `legacy/DataRDKK.gs` di repositori ini ternyata berisi **duplikat dari `legacy/Index.html`** (bukan data RDKK NIK/luas/kg). Sesuai aturan, **tidak ada data NIK anggota fiktif yang dibuat**.
>
> Daftar 30 nama & jatah karung 2026 dari `legacy/JatahTulisan.gs` sudah tersedia di `scripts/import-legacy.ts` (`JATAH_TULISAN_2026`), termasuk penanda otomatis **Perlu Cek** untuk:
> - **No 27 — Syamsuddin Satjan** (NPK diisi `3`, tidak terbaca jelas)
> - **No 28 — Tahniar Syah** (NPK terbaca `1`)

## 1. Persiapan Lokal

```bash
npm install
cp .env.example .env.local
```

Isi variabel pada `.env.local`:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` *(hanya server, jangan beri prefix `NEXT_PUBLIC_`)*
- `SEED_ADMIN_USERNAME`, `SEED_ADMIN_NAME`, `SEED_ADMIN_PASSWORD` *(min. 8 karakter)*
- `CRON_SECRET` *(string acak panjang untuk cron backup mingguan)*

## 2. Setup Database Supabase

Jalankan migrasi di Supabase SQL Editor atau lewat Supabase CLI:

1. `supabase/migrations/20260101000000_init_pupuktani.sql`
2. `supabase/migrations/20260101000001_rpc_functions.sql`
3. `supabase/migrations/20261229000100_penebusan_ringkas.sql` dan `20261229000200_hapus_batas_harian.sql`
4. `supabase/migrations/20270102000000_multi_kelompok.sql`
5. `supabase/migrations/20270103000000_ketua_sekretaris_status_kelompok.sql`
6. `supabase/migrations/20270104000000_kasbon.sql` (mengizinkan serah terima sebelum dibayar)
7. `supabase/seed.sql` (membuat musim 2026, pengaturan awal, dan jatah kelompok 92/92)

> **Jangan menjalankan ulang migrasi lama** pada database yang sudah diperbarui. Fungsi versi lama akan menimpa yang baru. Gejalanya antara lain error `there is no unique or exclusion constraint matching the ON CONFLICT specification` saat menyimpan penebusan atau jatah kelompok; perbaiki dengan memasang ulang definisi fungsi versi terbaru. Memasang ulang fungsi dari `20270103000000` setelah kasbon akan memblokir kasbon lagi; jalankan `20270104000000_kasbon.sql` sesudahnya.

Di dashboard Supabase → **Authentication → Providers → Email**:
- Matikan **Allow new users to sign up** (tidak ada pendaftaran publik).
- Matikan **Confirm email** jika diperlukan untuk login internal.

## 3. Membuat Akun Admin Pertama

```bash
npx tsx scripts/seed-admin.ts
```

Login pertama akan meminta admin mengganti password awal.

## Mengelola Beberapa Kelompok Tani

- **Super admin** (admin pertama) melihat menu **Kelompok**. Pengguna lain hanya melihat data kelompoknya sendiri.
- Super admin dapat mengaktifkan/menonaktifkan tiap kelompok, atau **Aktifkan Semua**. Pengguna kelompok nonaktif tidak bisa masuk; datanya tetap tersimpan.
- Menambah kelompok: **Kelompok → Tambah Kelompok → Buka**, lalu atur harga di **Pengaturan**, buat akun pengurus di **Pengguna**, dan isi anggota di **Anggota**.
- Di menu **Pengguna**, super admin dapat memilih kelompok lalu menambah atau menghapus akun tanpa berpindah kelompok. Admin biasa hanya mengelola kelompoknya sendiri.
- Akun yang sudah pernah mencatat data tidak bisa dihapus (agar riwayat tetap jelas); nonaktifkan saja.
- Satu akun hanya milik satu kelompok. Username harus unik di seluruh kelompok.
- NIK, nomor anggota, dan nomor kuitansi unik per kelompok.
- Super admin bekerja pada satu kelompok dalam satu waktu. Setelah berpindah, muat ulang tab lain yang masih terbuka dengan akun yang sama.

### Memperbarui instalasi lama

1. Buat backup lewat menu **Perawatan** atau dashboard Supabase.
2. Jalankan `20270102000000_multi_kelompok.sql`, lalu langsung deploy kode terbaru.
3. Lanjutkan dengan `20270103000000_ketua_sekretaris_status_kelompok.sql`, lalu `20270104000000_kasbon.sql`.
4. Data lama masuk ke **Kelompok Tani 1** (ganti namanya di menu **Kelompok**). Admin aktif yang paling lama menjadi super admin.

## 4. Impor Data Lama / RDKK 2026

Cara A (melalui aplikasi): Buka **Anggota → Impor Excel/CSV**, unduh template, isi data RDKK asli (dengan NIK 16 digit), pratinjau, lalu simpan.

Cara B (skrip CLI dari ekspor CSV Google Sheets):

```bash
npx tsx scripts/import-legacy.ts --dir ./legacy-csv
```

## 5. Menjalankan & Menguji

```bash
npm run dev         # server lokal http://localhost:3000
npm run lint        # ESLint
npm run typecheck   # TypeScript strict check
npm test            # Unit test (Vitest)
npm run build       # Build produksi
```

## 6. Deploy ke Vercel

1. Push repositori ke GitHub lalu impor di Vercel.
2. Tambahkan semua variabel environment dari `.env.example`.
3. `vercel.json` sudah mengonfigurasi cron backup mingguan otomatis setiap Minggu (`0 12 * * 0` UTC / 20:00 WITA) ke `/api/cron/backup` dengan otorisasi `CRON_SECRET`.

## 7. Panduan Singkat Pengurus

- **Kasbon (ambil dulu, bayar belakangan):** Di form Catat Penebusan pilih **Belum bayar** dan **Sudah diambil**, lalu **Simpan**. Pilihan yang sama dipakai untuk kondisi lain, jadi cukup sekali simpan. Saat anggota membayar, tekan **Terima Uang**. Tab **Belum Diambil** hanya berisi yang sudah bayar.

- **Admin:** Kelola anggota, jatah, harga, musim baru, pengguna, audit log, backup, dan reset.
- **Ketua & Sekretaris:** Catat penebusan, terima uang, kas, stok masuk, dan serah terima. Tidak bisa membatalkan transaksi atau mengubah anggota, harga, dan pengguna.
- **Bendahara:** Catat penebusan, terima uang, catat kas masuk/keluar, batalkan transaksi yang belum diserahkan. Transaksi yang sudah diserahkan (termasuk kasbon) hanya bisa dibatalkan admin.
- **Petugas:** Catat penebusan, catat stok masuk, serahkan pupuk + unggah foto bukti dari kamera HP.
- **Viewer:** Lihat beranda dan laporan saja (NIK otomatis tersamar).
