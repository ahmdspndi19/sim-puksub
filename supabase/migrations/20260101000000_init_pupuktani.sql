-- PupukTani: Migrasi Awal Skema, Constraint, Index, Trigger Audit, Views, RLS, Storage
-- Zona waktu acuan: Asia/Makassar (WITA)

-- Pastikan ekstensi tersedia
create extension if not exists pgcrypto;

-- =========================================================
-- 1. TABEL UTAMA
-- =========================================================

-- Profil pengguna (terhubung ke auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  nama text not null check (length(trim(nama)) >= 1),
  peran text not null check (peran in ('admin', 'bendahara', 'petugas', 'viewer')),
  aktif boolean not null default true,
  wajib_ganti_password boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_format check (username ~ '^[a-z][a-z0-9._]{2,29}$')
);

-- Pembatasan percobaan login (5x gagal = kunci 15 menit)
create table if not exists public.login_attempts (
  username text primary key,
  failed_count integer not null default 0 check (failed_count >= 0),
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);

-- Musim tanam / tahun anggaran
create table if not exists public.musim (
  tahun integer primary key check (tahun between 2020 and 2100),
  aktif boolean not null default false,
  terkunci boolean not null default false,
  created_at timestamptz not null default now()
);

-- Pengaturan per tahun
create table if not exists public.pengaturan (
  tahun integer primary key references public.musim(tahun) on delete cascade,
  kg_per_karung integer not null default 50 check (kg_per_karung > 0),
  het_urea bigint not null default 90000 check (het_urea >= 0),
  het_npk bigint not null default 92000 check (het_npk >= 0),
  tambahan bigint not null default 20000 check (tambahan >= 0),
  min_karung integer not null default 1 check (min_karung >= 1),
  maks_karung_per_hari integer not null default 5 check (maks_karung_per_hari >= 1),
  updated_at timestamptz not null default now(),
  constraint pengaturan_min_le_maks check (min_karung <= maks_karung_per_hari)
);

-- Master anggota kelompok tani
create table if not exists public.anggota (
  id uuid primary key default gen_random_uuid(),
  nik char(16) not null unique check (nik ~ '^[0-9]{16}$'),
  nama text not null check (length(trim(nama)) >= 1),
  no_hp text,
  alamat text,
  aktif boolean not null default true,
  perlu_cek_jatah boolean not null default false,
  catatan_cek text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- RDKK per tahun
create table if not exists public.rdkk (
  id uuid primary key default gen_random_uuid(),
  tahun integer not null references public.musim(tahun) on delete cascade,
  anggota_id uuid not null references public.anggota(id) on delete restrict,
  no_anggota integer not null check (no_anggota >= 1),
  luas_ha numeric(10,4) not null default 0 check (luas_ha >= 0),
  urea_mt1_kg integer not null default 0 check (urea_mt1_kg >= 0),
  urea_mt2_kg integer not null default 0 check (urea_mt2_kg >= 0),
  urea_mt3_kg integer not null default 0 check (urea_mt3_kg >= 0),
  npk_mt1_kg integer not null default 0 check (npk_mt1_kg >= 0),
  npk_mt2_kg integer not null default 0 check (npk_mt2_kg >= 0),
  npk_mt3_kg integer not null default 0 check (npk_mt3_kg >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tahun, no_anggota),
  unique (tahun, anggota_id)
);

-- Jatah anggota (dalam karung) per tahun
create table if not exists public.jatah_anggota (
  tahun integer not null references public.musim(tahun) on delete cascade,
  anggota_id uuid not null references public.anggota(id) on delete restrict,
  urea_karung integer not null default 0 check (urea_karung >= 0),
  npk_karung integer not null default 0 check (npk_karung >= 0),
  updated_at timestamptz not null default now(),
  primary key (tahun, anggota_id)
);

-- Jatah kelompok (dalam karung) per tahun
create table if not exists public.jatah_kelompok (
  tahun integer primary key references public.musim(tahun) on delete cascade,
  urea_karung integer not null default 0 check (urea_karung >= 0),
  npk_karung integer not null default 0 check (npk_karung >= 0),
  updated_at timestamptz not null default now()
);

-- Counter nomor kuitansi per tahun (tidak pernah dipakai ulang)
create table if not exists public.kuitansi_counter (
  tahun integer primary key references public.musim(tahun) on delete cascade,
  last_number integer not null default 0 check (last_number >= 0)
);

-- Transaksi penebusan pupuk
create table if not exists public.transaksi (
  id uuid primary key default gen_random_uuid(),
  no_kuitansi text not null unique,
  tahun integer not null references public.musim(tahun) on delete restrict,
  tanggal date not null,
  anggota_id uuid not null references public.anggota(id) on delete restrict,
  mt text not null check (mt in ('MT 1', 'MT 2', 'MT 3')),
  jenis text not null check (jenis in ('UREA', 'NPK')),
  karung integer not null check (karung >= 1),
  kg integer not null check (kg >= 1),
  harga_pupuk bigint not null check (harga_pupuk >= 0),
  tambahan bigint not null check (tambahan >= 0),
  total bigint not null check (total = harga_pupuk + tambahan),
  status_bayar text not null default 'Belum' check (status_bayar in ('Belum', 'Sudah')),
  tgl_bayar date,
  status_terima text not null default 'Belum' check (status_terima in ('Belum', 'Sudah')),
  tgl_terima date,
  keterangan text,
  foto_path text,
  dibatalkan_pada timestamptz,
  dibatalkan_oleh uuid references public.profiles(id) on delete set null,
  alasan_batal text,
  pengembalian_uang_dikonfirmasi boolean not null default false,
  barang_kembali_dikonfirmasi boolean not null default false,
  dibuat_oleh uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint transaksi_tanggal_sesuai_tahun check (extract(year from tanggal)::int = tahun),
  constraint transaksi_terima_harus_bayar check (status_terima = 'Belum' or status_bayar = 'Sudah')
);

-- Buku kas (masuk, keluar, saldo_awal)
create table if not exists public.kas (
  id uuid primary key default gen_random_uuid(),
  tahun integer not null references public.musim(tahun) on delete restrict,
  tanggal date not null,
  pos text not null check (pos in ('Pupuk', 'Tambahan')),
  tipe text not null check (tipe in ('masuk', 'keluar', 'saldo_awal')),
  jumlah bigint not null check (jumlah > 0),
  keterangan text not null check (length(trim(keterangan)) >= 1),
  transaksi_id uuid references public.transaksi(id) on delete set null,
  dibuat_oleh uuid references public.profiles(id) on delete set null,
  dibatalkan_pada timestamptz,
  dibatalkan_oleh uuid references public.profiles(id) on delete set null,
  alasan_batal text,
  created_at timestamptz not null default now()
);

-- Stok masuk pupuk dari kios/distributor
create table if not exists public.stok_masuk (
  id uuid primary key default gen_random_uuid(),
  tahun integer not null references public.musim(tahun) on delete restrict,
  tanggal date not null,
  jenis text not null check (jenis in ('UREA', 'NPK')),
  karung integer not null check (karung > 0),
  pemasok text not null check (length(trim(pemasok)) >= 1),
  no_dokumen text,
  keterangan text,
  dibuat_oleh uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Audit log (append-only via trigger)
create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  waktu timestamptz not null default now(),
  user_id uuid,
  aksi text not null,
  tabel text not null,
  record_id text,
  data_lama jsonb,
  data_baru jsonb
);

-- Riwayat backup
create table if not exists public.backup_log (
  id uuid primary key default gen_random_uuid(),
  nama text not null,
  tipe text not null check (tipe in ('manual', 'mingguan', 'sebelum_reset')),
  path_json text not null,
  path_xlsx text,
  ukuran_bytes bigint not null default 0,
  dibuat_oleh uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- =========================================================
-- 2. INDEXES
-- =========================================================

create index if not exists idx_rdkk_tahun on public.rdkk(tahun);
create index if not exists idx_rdkk_anggota on public.rdkk(anggota_id);
create index if not exists idx_transaksi_tahun_tanggal on public.transaksi(tahun, tanggal desc);
create index if not exists idx_transaksi_anggota_tahun on public.transaksi(anggota_id, tahun);
create index if not exists idx_transaksi_aktif on public.transaksi(tahun, jenis, status_bayar, status_terima) where dibatalkan_pada is null;
create index if not exists idx_kas_tahun_pos on public.kas(tahun, pos, tanggal);
create index if not exists idx_kas_transaksi on public.kas(transaksi_id) where transaksi_id is not null;
create index if not exists idx_stok_masuk_tahun_jenis on public.stok_masuk(tahun, jenis, tanggal);
create index if not exists idx_audit_log_waktu on public.audit_log(waktu desc);
create index if not exists idx_audit_log_tabel on public.audit_log(tabel, record_id);

-- =========================================================
-- 3. FUNGSI PEMBANTU & KEAMANAN
-- =========================================================

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and aktif = true
  );
$$;

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select peran from public.profiles
  where id = auth.uid() and aktif = true;
$$;

create or replace function public.has_role(p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() = any(p_roles), false);
$$;

create or replace function public.mask_nik(p_nik text)
returns text
language sql
immutable
as $$
  select case
    when p_nik is null or length(p_nik) < 4 then '****'
    else repeat('*', greatest(length(p_nik) - 4, 0)) || right(p_nik, 4)
  end;
$$;

create or replace function public.today_wita()
returns date
language sql
stable
as $$
  select (now() at time zone 'Asia/Makassar')::date;
$$;

-- Jatah anggota: dari jatah_anggota, jika kosong floor(total kg RDKK / kg_per_karung)
create or replace function public.hitung_jatah_anggota(
  p_tahun integer,
  p_anggota_id uuid,
  p_jenis text
)
returns integer
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_override integer;
  v_kg_per_karung integer;
  v_total_kg integer;
begin
  select case when p_jenis = 'UREA' then urea_karung else npk_karung end
  into v_override
  from public.jatah_anggota
  where tahun = p_tahun and anggota_id = p_anggota_id;

  if found then
    return v_override;
  end if;

  select coalesce(kg_per_karung, 50)
  into v_kg_per_karung
  from public.pengaturan
  where tahun = p_tahun;

  if v_kg_per_karung is null or v_kg_per_karung <= 0 then
    v_kg_per_karung := 50;
  end if;

  select case
    when p_jenis = 'UREA' then (urea_mt1_kg + urea_mt2_kg + urea_mt3_kg)
    else (npk_mt1_kg + npk_mt2_kg + npk_mt3_kg)
  end
  into v_total_kg
  from public.rdkk
  where tahun = p_tahun and anggota_id = p_anggota_id;

  return floor(coalesce(v_total_kg, 0)::numeric / v_kg_per_karung)::integer;
end;
$$;

-- Saldo kas per pos untuk tahun tertentu
create or replace function public.saldo_kas_pos(p_tahun integer, p_pos text)
returns bigint
language sql
stable
security definer
set search_path = public
as $$
  with trx_masuk as (
    select coalesce(sum(case when p_pos = 'Pupuk' then harga_pupuk else tambahan end), 0)::bigint as nilai
    from public.transaksi
    where tahun = p_tahun
      and status_bayar = 'Sudah'
      and dibatalkan_pada is null
  ),
  kas_manual as (
    select
      coalesce(sum(case when tipe in ('masuk', 'saldo_awal') then jumlah else 0 end), 0)::bigint as masuk,
      coalesce(sum(case when tipe = 'keluar' then jumlah else 0 end), 0)::bigint as keluar
    from public.kas
    where tahun = p_tahun
      and pos = p_pos
      and dibatalkan_pada is null
      and transaksi_id is null
  )
  select (trx_masuk.nilai + kas_manual.masuk - kas_manual.keluar)::bigint
  from trx_masuk, kas_manual;
$$;

-- Stok pupuk tersedia = stok_masuk - transaksi sudah diserahkan (tidak dibatalkan)
create or replace function public.stok_tersedia(p_tahun integer, p_jenis text)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select (
    coalesce((
      select sum(karung) from public.stok_masuk
      where tahun = p_tahun and jenis = p_jenis
    ), 0)
    -
    coalesce((
      select sum(karung) from public.transaksi
      where tahun = p_tahun
        and jenis = p_jenis
        and status_terima = 'Sudah'
        and dibatalkan_pada is null
    ), 0)
  )::integer;
$$;

-- =========================================================
-- 4. TRIGGER AUDIT LOG (APPEND-ONLY & SAMARKAN NIK)
-- =========================================================

create or replace function public.sanitize_audit_json(p_data jsonb)
returns jsonb
language sql
immutable
as $$
  select case
    when p_data is null then null
    when p_data ? 'nik' then jsonb_set(p_data, '{nik}', to_jsonb(public.mask_nik(p_data->>'nik')))
    else p_data
  end;
$$;

create or replace function public.audit_trigger_fn()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_record_id text;
begin
  if (TG_OP = 'DELETE') then
    v_record_id := coalesce(to_jsonb(OLD)->>'id', to_jsonb(OLD)->>'tahun', '');
    insert into public.audit_log (user_id, aksi, tabel, record_id, data_lama, data_baru)
    values (auth.uid(), 'DELETE', TG_TABLE_NAME, v_record_id, public.sanitize_audit_json(to_jsonb(OLD)), null);
    return OLD;
  elsif (TG_OP = 'UPDATE') then
    v_record_id := coalesce(to_jsonb(NEW)->>'id', to_jsonb(NEW)->>'tahun', '');
    insert into public.audit_log (user_id, aksi, tabel, record_id, data_lama, data_baru)
    values (auth.uid(), 'UPDATE', TG_TABLE_NAME, v_record_id, public.sanitize_audit_json(to_jsonb(OLD)), public.sanitize_audit_json(to_jsonb(NEW)));
    return NEW;
  elsif (TG_OP = 'INSERT') then
    v_record_id := coalesce(to_jsonb(NEW)->>'id', to_jsonb(NEW)->>'tahun', '');
    insert into public.audit_log (user_id, aksi, tabel, record_id, data_lama, data_baru)
    values (auth.uid(), 'INSERT', TG_TABLE_NAME, v_record_id, null, public.sanitize_audit_json(to_jsonb(NEW)));
    return NEW;
  end if;
  return null;
end;
$$;

-- Blokir UPDATE dan DELETE pada audit_log
create or replace function public.prevent_audit_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'audit_log tidak boleh diubah atau dihapus.';
end;
$$;

drop trigger if exists trg_audit_immutable on public.audit_log;
create trigger trg_audit_immutable
  before update or delete on public.audit_log
  for each row execute function public.prevent_audit_mutation();

-- Pasang audit trigger ke tabel-tabel utama
do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'musim', 'pengaturan', 'anggota', 'rdkk',
    'jatah_anggota', 'jatah_kelompok', 'transaksi', 'kas', 'stok_masuk', 'backup_log'
  ] loop
    execute format('drop trigger if exists trg_audit_%I on public.%I', t, t);
    execute format(
      'create trigger trg_audit_%I after insert or update or delete on public.%I for each row execute function public.audit_trigger_fn()',
      t, t
    );
  end loop;
end;
$$;

-- Auto-update updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  NEW.updated_at = now();
  return NEW;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array['profiles', 'pengaturan', 'anggota', 'rdkk', 'jatah_anggota', 'jatah_kelompok'] loop
    execute format('drop trigger if exists trg_updated_at_%I on public.%I', t, t);
    execute format(
      'create trigger trg_updated_at_%I before update on public.%I for each row execute function public.set_updated_at()',
      t, t
    );
  end loop;
end;
$$;

-- =========================================================
-- 5. VIEWS (NIK DISAMARKAN DI DATABASE UNTUK NON-ADMIN)
-- =========================================================

create or replace view public.v_anggota_safe
with (security_invoker = false)
as
select
  a.id,
  case
    when public.has_role(array['admin']) then a.nik::text
    else public.mask_nik(a.nik::text)
  end as nik_tampil,
  a.nama,
  a.no_hp,
  a.alamat,
  a.aktif,
  a.perlu_cek_jatah,
  a.catatan_cek,
  a.created_at,
  a.updated_at
from public.anggota a
where public.is_active_user();

create or replace view public.v_transaksi_detail
with (security_invoker = false)
as
select
  t.id,
  t.no_kuitansi,
  t.tahun,
  t.tanggal,
  t.anggota_id,
  a.nama as anggota_nama,
  case
    when public.has_role(array['admin']) then a.nik::text
    else public.mask_nik(a.nik::text)
  end as anggota_nik,
  a.no_hp as anggota_no_hp,
  r.no_anggota,
  t.mt,
  t.jenis,
  t.karung,
  t.kg,
  t.harga_pupuk,
  t.tambahan,
  t.total,
  t.status_bayar,
  t.tgl_bayar,
  t.status_terima,
  t.tgl_terima,
  t.keterangan,
  t.foto_path,
  t.dibatalkan_pada,
  t.dibatalkan_oleh,
  pb.nama as dibatalkan_oleh_nama,
  t.alasan_batal,
  t.pengembalian_uang_dikonfirmasi,
  t.barang_kembali_dikonfirmasi,
  t.dibuat_oleh,
  pd.nama as dibuat_oleh_nama,
  t.created_at
from public.transaksi t
join public.anggota a on a.id = t.anggota_id
left join public.rdkk r on r.tahun = t.tahun and r.anggota_id = t.anggota_id
left join public.profiles pd on pd.id = t.dibuat_oleh
left join public.profiles pb on pb.id = t.dibatalkan_oleh
where public.is_active_user();

-- =========================================================
-- 6. ROW LEVEL SECURITY (RLS) DI SEMUA TABEL
-- =========================================================

alter table public.profiles enable row level security;
alter table public.login_attempts enable row level security;
alter table public.musim enable row level security;
alter table public.pengaturan enable row level security;
alter table public.anggota enable row level security;
alter table public.rdkk enable row level security;
alter table public.jatah_anggota enable row level security;
alter table public.jatah_kelompok enable row level security;
alter table public.kuitansi_counter enable row level security;
alter table public.transaksi enable row level security;
alter table public.kas enable row level security;
alter table public.stok_masuk enable row level security;
alter table public.audit_log enable row level security;
alter table public.backup_log enable row level security;

-- profiles
create policy "profiles_select_self_or_admin" on public.profiles
  for select using (
    (id = auth.uid() and aktif = true) or public.has_role(array['admin'])
  );
create policy "profiles_update_admin" on public.profiles
  for update using (public.has_role(array['admin']))
  with check (public.has_role(array['admin']));

-- login_attempts: tidak bisa diakses langsung oleh client (hanya service_role / server)
create policy "login_attempts_deny_all" on public.login_attempts
  for all using (false) with check (false);

-- musim
create policy "musim_select_active" on public.musim
  for select using (public.is_active_user());
create policy "musim_write_admin" on public.musim
  for all using (public.has_role(array['admin']))
  with check (public.has_role(array['admin']));

-- pengaturan
create policy "pengaturan_select_active" on public.pengaturan
  for select using (public.is_active_user());
create policy "pengaturan_write_admin" on public.pengaturan
  for all using (public.has_role(array['admin']))
  with check (public.has_role(array['admin']));

-- anggota: SELECT penuh hanya untuk admin (non-admin baca lewat view v_anggota_safe agar NIK tersamar)
create policy "anggota_select_admin" on public.anggota
  for select using (public.has_role(array['admin']));
create policy "anggota_write_admin" on public.anggota
  for all using (public.has_role(array['admin']))
  with check (public.has_role(array['admin']));

-- rdkk
create policy "rdkk_select_active" on public.rdkk
  for select using (public.is_active_user());
create policy "rdkk_write_admin" on public.rdkk
  for all using (public.has_role(array['admin']))
  with check (public.has_role(array['admin']));

-- jatah_anggota
create policy "jatah_anggota_select_active" on public.jatah_anggota
  for select using (public.is_active_user());
create policy "jatah_anggota_write_admin" on public.jatah_anggota
  for all using (public.has_role(array['admin']))
  with check (public.has_role(array['admin']));

-- jatah_kelompok
create policy "jatah_kelompok_select_active" on public.jatah_kelompok
  for select using (public.is_active_user());
create policy "jatah_kelompok_write_admin" on public.jatah_kelompok
  for all using (public.has_role(array['admin']))
  with check (public.has_role(array['admin']));

-- kuitansi_counter: hanya lewat RPC definer
create policy "kuitansi_counter_deny_client" on public.kuitansi_counter
  for all using (false) with check (false);

-- transaksi: client HANYA boleh SELECT; INSERT/UPDATE/DELETE wajib lewat RPC
create policy "transaksi_select_active" on public.transaksi
  for select using (public.is_active_user());
create policy "transaksi_deny_direct_insert" on public.transaksi
  for insert with check (false);
create policy "transaksi_deny_direct_update" on public.transaksi
  for update using (false) with check (false);
create policy "transaksi_deny_direct_delete" on public.transaksi
  for delete using (false);

-- kas: client boleh SELECT; mutasi lewat RPC
create policy "kas_select_active" on public.kas
  for select using (public.is_active_user());
create policy "kas_deny_direct_write" on public.kas
  for all using (false) with check (false);

-- stok_masuk: client boleh SELECT; mutasi lewat RPC
create policy "stok_masuk_select_active" on public.stok_masuk
  for select using (public.is_active_user());
create policy "stok_masuk_deny_direct_write" on public.stok_masuk
  for all using (false) with check (false);

-- audit_log: hanya admin bisa SELECT; insert/update/delete ditolak untuk client
create policy "audit_log_select_admin" on public.audit_log
  for select using (public.has_role(array['admin']));
create policy "audit_log_deny_insert" on public.audit_log
  for insert with check (false);
create policy "audit_log_deny_update" on public.audit_log
  for update using (false);
create policy "audit_log_deny_delete" on public.audit_log
  for delete using (false);

-- backup_log: hanya admin
create policy "backup_log_select_admin" on public.backup_log
  for select using (public.has_role(array['admin']));
create policy "backup_log_write_admin" on public.backup_log
  for all using (public.has_role(array['admin']))
  with check (public.has_role(array['admin']));

-- Grant select on views to authenticated
grant select on public.v_anggota_safe to authenticated;
grant select on public.v_transaksi_detail to authenticated;

-- =========================================================
-- 7. STORAGE BUCKETS PRIVAT
-- =========================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('foto-serah-terima', 'foto-serah-terima', false, 2097152, array['image/jpeg']),
  ('backups', 'backups', false, 52428800, array['application/json', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do nothing;

-- Storage policies: foto serah terima
create policy "foto_read_active" on storage.objects
  for select using (
    bucket_id = 'foto-serah-terima' and public.is_active_user()
  );
create policy "foto_upload_petugas_admin" on storage.objects
  for insert with check (
    bucket_id = 'foto-serah-terima' and public.has_role(array['admin', 'petugas'])
  );

-- Storage policies: backups (hanya admin)
create policy "backup_storage_admin" on storage.objects
  for all using (
    bucket_id = 'backups' and public.has_role(array['admin'])
  ) with check (
    bucket_id = 'backups' and public.has_role(array['admin'])
  );
