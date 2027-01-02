# Prompt Antigravity: Migrasi PupukTani ke Next.js + Supabase

> **Catatan (Januari 2027):** Ini prompt awal migrasi. Aplikasi sudah berkembang (multi kelompok tani, peran ketua dan sekretaris, kasbon). Jika berbeda, `README.md` dan `supabase/migrations` yang berlaku.

## 0. Cara kerja (wajib dipatuhi agent)

Kamu membangun ulang **PupukTani**, sistem pupuk subsidi kelompok tani, dari Google Apps Script + Google Sheets menjadi Next.js + Supabase.

- Kode lama ada di folder `/legacy` (`Kode.gs`, `Index.html`, `DataRDKK.gs`, `JatahTulisan.gs`). Baca semuanya dulu. Itu acuan perilaku, bukan kode untuk disalin.
- `Kode.gs` mungkin rusak: karakter `> < * / : | ?` hilang. Rekonstruksi logikanya dari konteks dan dari aturan di dokumen ini. Jika berbeda, dokumen ini yang berlaku.
- Kerjakan per fase (bagian 10). Di awal fase tulis rencana singkat. Di akhir fase jalankan lint, typecheck, test, build, lalu uji alur di browser. Tunggu persetujuan saya sebelum lanjut.
- Jangan mengarang data anggota atau NIK. Jika data tidak ada, tanyakan.
- Jangan menaruh secret di kode atau git. Sediakan `.env.example`.
- Seluruh teks UI berbahasa Indonesia.

## 1. Teknologi

- Next.js (App Router, versi stabil terbaru) + TypeScript strict
- Tailwind CSS + shadcn/ui, ikon lucide-react
- Supabase: Postgres, Auth, Row Level Security (RLS), Storage
- `@supabase/ssr` untuk sesi berbasis cookie
- Zod + React Hook Form; TanStack Table untuk tabel
- SheetJS (impor/ekspor Excel); Recharts (grafik)
- Vitest (unit), Playwright (end to end)
- Deploy: Vercel. Skema lewat Supabase migrations di `supabase/migrations`.

## 2. Pengguna dan hak akses

Login memakai **username + password**. Di Supabase Auth, petakan username ke email internal `username@pupuktani.local`. Tidak ada pendaftaran publik (matikan sign up).

| Aksi | admin | bendahara | petugas | viewer |
|---|---|---|---|---|
| Lihat beranda dan laporan | ya | ya | ya | ya |
| Catat penebusan | ya | ya | ya | - |
| Terima uang, catat kas | ya | ya | - | - |
| Serah terima pupuk, stok | ya | - | ya | - |
| Anggota, jatah, harga | ya | - | - | - |
| Pengguna, backup, reset, audit | ya | - | - | - |
| Batalkan transaksi | ya | ya | - | - |

- Sistem lama hanya punya satu jenis pengguna (admin). Peran di atas adalah fitur baru.
- Hak akses diperiksa di **server dan RLS**, bukan hanya menyembunyikan tombol.
- Password minimal 8 karakter. Username 3-30 karakter, diawali huruf, hanya `a-z 0-9 . _`.
- Pengguna nonaktif langsung kehilangan akses (dicek di RLS).
- Batasi percobaan login: 5 kali gagal = terkunci 15 menit. Aktifkan juga rate limit bawaan Supabase Auth.
- Admin tidak bisa menonaktifkan atau menurunkan perannya sendiri.
- Akun admin pertama dibuat lewat skrip seed dengan password dari environment variable dan wajib diganti saat login pertama. **Jangan** memakai password `admin` seperti sistem lama.
- `SERVICE_ROLE_KEY` hanya dipakai di server.

## 3. Skema database

Rancang migration untuk tabel berikut (uang: `bigint` rupiah; karung: `integer`; zona waktu: `Asia/Makassar`).

- `profiles` (id → auth.users, username unik, nama, peran, aktif, wajib_ganti_password)
- `musim` (tahun PK, aktif, terkunci)
- `pengaturan` (tahun, kg_per_karung, het_urea, het_npk, tambahan, min_karung, maks_karung_per_hari)
- `anggota` (id, nik char(16) unik, nama, no_hp, alamat, aktif)
- `rdkk` (tahun, anggota_id, no_anggota, luas_ha, urea_mt1..3 kg, npk_mt1..3 kg); unik (tahun, no_anggota) dan (tahun, anggota_id)
- `jatah_anggota` (tahun, anggota_id, urea_karung, npk_karung)
- `jatah_kelompok` (tahun, urea_karung, npk_karung)
- `transaksi` (id, no_kuitansi unik, tahun, tanggal, anggota_id, mt, jenis UREA/NPK, karung, kg, harga_pupuk, tambahan, total, status_bayar, tgl_bayar, status_terima, tgl_terima, keterangan, foto_path, dibatalkan_pada, dibatalkan_oleh, alasan_batal, dibuat_oleh, created_at)
- `kas` (id, tahun, tanggal, pos Pupuk/Tambahan, tipe masuk/keluar/saldo_awal, jumlah, keterangan, dibuat_oleh, dibatalkan_pada)
- `stok_masuk` (tahun, tanggal, jenis, karung, pemasok, no_dokumen, keterangan)
- `audit_log` (waktu, user_id, aksi, tabel, record_id, data_lama jsonb, data_baru jsonb)

Tambahkan foreign key, check constraint, dan index. RLS aktif di **semua** tabel. `audit_log` hanya bisa ditambah (lewat trigger), tidak bisa diubah atau dihapus.

## 4. Aturan bisnis (wajib sama dengan sistem lama)

Pengaturan awal 2026: 50 kg/karung, Urea Rp90.000, NPK Rp92.000, tambahan kelompok Rp20.000 per karung, minimal 1 karung. Batas karung harian sudah dihapus.

1. Tanggal penebusan harus berada di tahun musim yang dipilih.
2. Jenis: `UREA` atau `NPK`. Musim tanam: `MT 1`, `MT 2`, `MT 3`.
3. Karung bilangan bulat, minimal sesuai pengaturan.
4. Tidak ada batas karung harian.
5. Tidak boleh melebihi sisa jatah anggota per jenis.
6. Tidak boleh melebihi sisa jatah kelompok per jenis.
7. Jatah anggota diambil dari `jatah_anggota`. Jika kosong: `floor(total kg RDKK / kg_per_karung)`.
8. `harga_pupuk = karung × HET`; `tambahan = karung × tambahan`; `total = harga_pupuk + tambahan`. Simpan nilainya di transaksi, sehingga perubahan harga tidak mengubah transaksi lama.
9. Pupuk boleh diserahkan sebelum dibayar (kasbon), tetapi hanya sekali. Pembayaran kasbon dicatat kemudian.
10. Jatah anggota tidak boleh di bawah yang sudah ditebus. Total jatah anggota tidak boleh melebihi jatah kelompok. Jatah kelompok tidak boleh di bawah total jatah anggota.
11. Kas pos `Pupuk` menerima harga_pupuk, pos `Tambahan` menerima tambahan, hanya dari transaksi yang sudah dibayar dan tidak dibatalkan.

**Integritas data:** simpan penebusan, pembayaran, serah terima, pembatalan, dan perubahan jatah lewat fungsi Postgres (RPC) dalam satu transaksi database, dengan `pg_advisory_xact_lock` per tahun. Dua petugas yang menyimpan bersamaan tidak boleh bisa melewati jatah. Harga dan total dihitung di database, bukan dikirim dari browser. Client tidak boleh insert/update tabel transaksi secara langsung.

**Nomor kuitansi:** format `KW-2026-0001`, urut per tahun dari tabel counter, tidak pernah dipakai ulang (sistem lama memakai jumlah baris, sehingga bisa ganda).

## 5. Fitur yang sudah ada (harus tetap ada)

- Login, logout, ganti password
- Pilih tahun
- Beranda: jumlah anggota, belum menebus, pembayaran masuk, belum dibayar; realisasi terhadap jatah; daftar tindak lanjut
- Penebusan dengan hitungan harga langsung di form
- Tombol terima uang dan serahkan pupuk (foto dari kamera HP + keterangan)
- Cetak bukti bayar (nama, NIK, rincian, tanda tangan pembayar dan admin)
- Jatah kelompok dan jatah anggota; tambah/ubah anggota
- Kas per pos (masuk, keluar, saldo) dan catat pengeluaran
- Ubah harga; kelola pengguna
- Backup manual dan mingguan; periksa data; reset dengan ketik `HAPUS`

## 6. Fitur baru (lengkapi)

**Transaksi**
- Batalkan transaksi dengan alasan wajib (tidak dihapus permanen). Jatah, stok, dan kas otomatis kembali. Jika sudah dibayar, minta konfirmasi pengembalian uang. Jika pupuk sudah diserahkan, hanya admin dan barang harus dinyatakan kembali.
- Koreksi transaksi yang belum dibayar = batalkan lalu buat baru.
- Cari, filter (tahun, MT, jenis, status, anggota, rentang tanggal), urutkan, halaman.
- Halaman detail berisi riwayat dan foto.

**Anggota dan RDKK**
- Impor RDKK dari Excel/CSV: unduh template, pratinjau, validasi per baris, simpan semua atau tidak sama sekali.
- Nonaktifkan anggota (jangan hapus jika punya transaksi).
- Profil anggota: jatah, sisa, rincian per MT, riwayat tebus, tunggakan.
- Nomor HP dan tombol kirim pengingat/bukti lewat tautan `wa.me` (tanpa API berbayar).
- NIK disamarkan untuk peran selain admin (tampilkan 4 digit terakhir). Penyamaran dilakukan di database (view), bukan hanya di UI.

**Stok pupuk**
- Catat pupuk masuk dari kios/distributor.
- Stok = masuk − diserahkan. Serah terima ditolak jika stok kurang.
- Riwayat stok dan peringatan stok menipis.

**Kas**
- Pemasukan manual, saldo awal tahun, saldo dibawa ke tahun berikutnya.
- Buku kas dengan saldo berjalan.
- Pengeluaran tidak boleh melebihi saldo pos.

**Laporan** (ekspor Excel dan PDF / cetak)
- Realisasi per anggota dan per MT
- Daftar tunggakan dan pupuk belum diambil
- Buku kas, rekap penjualan per periode, laporan stok
- Daftar tanda terima untuk tanda tangan

**Pengaturan dan pemeliharaan**
- Buka musim baru (salin anggota dan harga dari tahun sebelumnya), kunci musim lama. Daftar tahun dari database, jangan ditulis tetap di kode.
- Ubah semua pengaturan: HET, tambahan, kg per karung, batas karung.
- Halaman audit log.
- Periksa data: NIK ganda, jatah terlampaui, transaksi tanpa anggota, kasbon (diterima belum bayar, hanya info), sudah bayar belum diterima, stok negatif.

**Backup dan reset**
- Backup JSON + Excel semua tabel ke bucket Storage privat, manual dan mingguan (Vercel Cron dengan `CRON_SECRET`), bisa diunduh admin.
- Pulihkan dari file backup, dengan pratinjau dan konfirmasi.
- Reset hanya untuk **tahun yang dipilih** (sistem lama menghapus semua tahun): (a) transaksi, kas, stok; (b) ditambah RDKK dan jatah. Backup dibuat dulu; jika gagal, reset dibatalkan. Audit log tidak ikut terhapus.

**Umum**
- PWA bisa dipasang di HP. Penyimpanan data tetap harus online; tampilkan pesan jelas saat offline.
- Lupa password: admin mereset dari halaman Pengguna.

## 7. Halaman dan tampilan

`/login`, `/` (beranda), `/penebusan`, `/transaksi/[id]`, `/anggota`, `/anggota/[id]`, `/stok`, `/kas`, `/laporan`, `/pengaturan`, `/pengguna`, `/perawatan`, `/audit`

- Utamakan HP: navigasi bawah, tombol minimal 48px, font input minimal 16px, tabel menjadi kartu.
- Desktop: sidebar kiri.
- Warna hijau tani (`#1f4d2e`, `#3f7a4c`, latar `#f4f6f1`).
- Setiap halaman punya keadaan memuat, kosong, dan gagal. Pesan error dalam bahasa Indonesia.
- Tombol simpan nonaktif saat proses, agar tidak tersimpan dua kali.

## 8. Keamanan

- Bucket foto privat; akses lewat signed URL berumur pendek. Hanya JPEG, maks 2 MB; kecilkan di browser (sisi terpanjang 1280px, kualitas 0.7).
- Validasi Zod di server untuk semua input.
- Cegah formula injection saat ekspor Excel/CSV (teks berawalan `= + - @`).
- NIK tidak boleh muncul di log, URL, atau pesan error.

## 9. Data awal dan migrasi

- Buat `scripts/import-legacy.ts` untuk mengimpor CSV hasil ekspor Google Sheets (Pengaturan, RDKK, Transaksi, Kas, Jatah, JatahKelompok), termasuk foto dari Drive jika saya sediakan. Script aman dijalankan ulang, dan mencocokkan jumlah baris serta total rupiah/karung sebelum dan sesudah.
- Simpan nomor kuitansi lama apa adanya.
- Password lama tidak dipindahkan; buat akun baru.
- Data RDKK 2026 (NIK, luas, kg) diambil dari `legacy/DataRDKK.gs` atau CSV sheet RDKK. Jika tidak tersedia, berhenti dan minta kepada saya. Data contoh hanya untuk development.
- Jatah 2026 (dari `JatahTulisan.gs`). Jatah kelompok: Urea 92, NPK 92 karung. Total anggota: Urea 92, NPK 88.

| No | Nama | Urea | NPK |
|---|---|---|---|
| 1 | Abd. Gani | 2 | 2 |
| 2 | Abdullah Suci | 2 | 2 |
| 3 | Ali Agus | 4 | 4 |
| 4 | Amir.DM | 4 | 4 |
| 5 | Ansa | 5 | 5 |
| 6 | Arman Tompo | 2 | 2 |
| 7 | Armin | 6 | 6 |
| 8 | Ashar | 1 | 1 |
| 9 | Bacce | 2 | 2 |
| 10 | Basri | 5 | 5 |
| 11 | Erwin | 3 | 3 |
| 12 | Hania | 1 | 1 |
| 13 | Ismail Bin Saju | 5 | 5 |
| 14 | Juma' | 1 | 1 |
| 15 | Mattula | 3 | 3 |
| 16 | Mudatsir | 4 | 4 |
| 17 | Muh. Ansar | 1 | 1 |
| 18 | Namiruddin | 2 | 2 |
| 19 | Nembong | 1 | 1 |
| 20 | Nuralam | 3 | 3 |
| 21 | Nur Idayanti | 5 | 5 |
| 22 | Nursyamsul | 3 | 3 |
| 23 | Rostina | 1 | 1 |
| 24 | Rusling | 5 | 5 |
| 25 | Syahrir | 2 | 2 |
| 26 | Syahruddin | 5 | 5 |
| 27 | Syamsuddin Satjan | 5 | 3 |
| 28 | Tahniar Syah | 3 | 1 |
| 29 | Upardi | 4 | 4 |
| 30 | Zaenal Abidin | 2 | 2 |

> Perlu dicek ke catatan asli: NPK No 27 (tidak terbaca jelas, diisi 3) dan No 28 (terbaca 1). Tandai keduanya di UI sampai admin mengonfirmasi.

## 10. Fase pengerjaan

1. **Fondasi:** proyek, Supabase, migration, RLS, login, peran, layout.
2. **Data induk:** musim, pengaturan, anggota, RDKK, jatah, impor Excel.
3. **Inti:** penebusan (RPC), pembayaran, serah terima + foto, pembatalan, cetak bukti.
4. **Kas dan stok.**
5. **Beranda dan laporan.**
6. **Perawatan:** pengguna, audit log, periksa data, backup, pulihkan, reset.
7. **Migrasi, PWA, pengujian akhir, deploy.**

## 11. Kriteria selesai

- [ ] Semua aturan di bagian 4 punya test otomatis.
- [ ] Test penebusan bersamaan membuktikan jatah tidak bisa terlampaui.
- [ ] Test RLS tiap peran, termasuk akses langsung ke API Supabase dengan anon key.
- [ ] Alur lengkap lulus di layar HP: login → tebus → bayar → serahkan + foto → cetak → cek kas, stok, sisa jatah.
- [ ] Backup berhasil dipulihkan ke database kosong.
- [ ] `README.md` berisi langkah setup Supabase, environment variable, seed admin, deploy Vercel, dan panduan singkat untuk pengurus.
