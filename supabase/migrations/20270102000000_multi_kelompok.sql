-- Multi kelompok tani: setiap data dimiliki satu kelompok dan tidak terlihat oleh kelompok lain.
-- Semua data yang sudah ada otomatis masuk ke "Kelompok Tani 1".
-- BACKUP database dulu sebelum menjalankan migrasi ini.
begin;

-- =========================================================
-- 1. TABEL KELOMPOK DAN KOLOM kelompok_id
-- =========================================================
create table public.kelompok (
  id uuid primary key default gen_random_uuid(),
  nama text not null unique check (length(trim(nama)) >= 1),
  desa text,
  created_at timestamptz not null default now()
);

insert into public.kelompok (id, nama) values ('00000000-0000-4000-8000-000000000001', 'Kelompok Tani 1');

-- Super admin: boleh menambah kelompok dan berpindah antar kelompok.
alter table public.profiles add column super_admin boolean not null default false;

-- Default konstan mengisi data lama tanpa memicu trigger (audit_log tidak boleh di-UPDATE).
alter table public.profiles add column kelompok_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.kelompok(id);
alter table public.musim add column kelompok_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.kelompok(id);
alter table public.pengaturan add column kelompok_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.kelompok(id);
alter table public.anggota add column kelompok_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.kelompok(id);
alter table public.rdkk add column kelompok_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.kelompok(id);
alter table public.jatah_anggota add column kelompok_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.kelompok(id);
alter table public.jatah_kelompok add column kelompok_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.kelompok(id);
alter table public.kuitansi_counter add column kelompok_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.kelompok(id);
alter table public.transaksi add column kelompok_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.kelompok(id);
alter table public.kas add column kelompok_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.kelompok(id);
alter table public.stok_masuk add column kelompok_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.kelompok(id);
alter table public.audit_log add column kelompok_id uuid default '00000000-0000-4000-8000-000000000001' references public.kelompok(id);
alter table public.backup_log add column kelompok_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.kelompok(id);

-- kelompok_id milik pengguna yang sedang login (kelompok aktif untuk super admin)
create or replace function public.current_kelompok_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select kelompok_id from public.profiles
  where id = auth.uid() and aktif = true;
$$;

-- Data baru otomatis milik kelompok pengguna yang login.
-- Server dengan service_role WAJIB mengisi kelompok_id sendiri.
alter table public.profiles alter column kelompok_id set default public.current_kelompok_id();
alter table public.musim alter column kelompok_id set default public.current_kelompok_id();
alter table public.pengaturan alter column kelompok_id set default public.current_kelompok_id();
alter table public.anggota alter column kelompok_id set default public.current_kelompok_id();
alter table public.rdkk alter column kelompok_id set default public.current_kelompok_id();
alter table public.jatah_anggota alter column kelompok_id set default public.current_kelompok_id();
alter table public.jatah_kelompok alter column kelompok_id set default public.current_kelompok_id();
alter table public.kuitansi_counter alter column kelompok_id set default public.current_kelompok_id();
alter table public.transaksi alter column kelompok_id set default public.current_kelompok_id();
alter table public.kas alter column kelompok_id set default public.current_kelompok_id();
alter table public.stok_masuk alter column kelompok_id set default public.current_kelompok_id();
alter table public.audit_log alter column kelompok_id set default public.current_kelompok_id();
alter table public.backup_log alter column kelompok_id set default public.current_kelompok_id();

-- =========================================================
-- 2. KUNCI DAN RELASI PER KELOMPOK
-- =========================================================
alter table public.pengaturan       drop constraint pengaturan_tahun_fkey;
alter table public.rdkk             drop constraint rdkk_tahun_fkey;
alter table public.jatah_anggota    drop constraint jatah_anggota_tahun_fkey;
alter table public.jatah_kelompok   drop constraint jatah_kelompok_tahun_fkey;
alter table public.kuitansi_counter drop constraint kuitansi_counter_tahun_fkey;
alter table public.transaksi        drop constraint transaksi_tahun_fkey;
alter table public.kas              drop constraint kas_tahun_fkey;
alter table public.stok_masuk       drop constraint stok_masuk_tahun_fkey;

alter table public.musim            drop constraint musim_pkey, add primary key (kelompok_id, tahun);
alter table public.pengaturan       drop constraint pengaturan_pkey, add primary key (kelompok_id, tahun);
alter table public.jatah_kelompok   drop constraint jatah_kelompok_pkey, add primary key (kelompok_id, tahun);
alter table public.kuitansi_counter drop constraint kuitansi_counter_pkey, add primary key (kelompok_id, tahun);

alter table public.pengaturan add constraint pengaturan_musim_fkey
  foreign key (kelompok_id, tahun) references public.musim(kelompok_id, tahun) on delete cascade;
alter table public.rdkk add constraint rdkk_musim_fkey
  foreign key (kelompok_id, tahun) references public.musim(kelompok_id, tahun) on delete cascade;
alter table public.jatah_anggota add constraint jatah_anggota_musim_fkey
  foreign key (kelompok_id, tahun) references public.musim(kelompok_id, tahun) on delete cascade;
alter table public.jatah_kelompok add constraint jatah_kelompok_musim_fkey
  foreign key (kelompok_id, tahun) references public.musim(kelompok_id, tahun) on delete cascade;
alter table public.kuitansi_counter add constraint kuitansi_counter_musim_fkey
  foreign key (kelompok_id, tahun) references public.musim(kelompok_id, tahun) on delete cascade;
alter table public.transaksi add constraint transaksi_musim_fkey
  foreign key (kelompok_id, tahun) references public.musim(kelompok_id, tahun) on delete restrict;
alter table public.kas add constraint kas_musim_fkey
  foreign key (kelompok_id, tahun) references public.musim(kelompok_id, tahun) on delete restrict;
alter table public.stok_masuk add constraint stok_masuk_musim_fkey
  foreign key (kelompok_id, tahun) references public.musim(kelompok_id, tahun) on delete restrict;

-- NIK, nomor anggota, dan nomor kuitansi unik di dalam satu kelompok
alter table public.anggota drop constraint anggota_nik_key,
  add constraint anggota_kelompok_nik_key unique (kelompok_id, nik),
  add constraint anggota_kelompok_id_key unique (kelompok_id, id);
alter table public.rdkk drop constraint rdkk_tahun_no_anggota_key,
  add constraint rdkk_kelompok_tahun_no_key unique (kelompok_id, tahun, no_anggota);
alter table public.transaksi drop constraint transaksi_no_kuitansi_key,
  add constraint transaksi_kelompok_kuitansi_key unique (kelompok_id, no_kuitansi);

-- Anggota tidak bisa dipakai oleh kelompok lain
alter table public.rdkk drop constraint rdkk_anggota_id_fkey,
  add constraint rdkk_anggota_fkey foreign key (kelompok_id, anggota_id)
  references public.anggota(kelompok_id, id) on delete restrict;
alter table public.jatah_anggota drop constraint jatah_anggota_anggota_id_fkey,
  add constraint jatah_anggota_anggota_fkey foreign key (kelompok_id, anggota_id)
  references public.anggota(kelompok_id, id) on delete restrict;
alter table public.transaksi drop constraint transaksi_anggota_id_fkey,
  add constraint transaksi_anggota_fkey foreign key (kelompok_id, anggota_id)
  references public.anggota(kelompok_id, id) on delete restrict;

create index idx_profiles_kelompok on public.profiles(kelompok_id);
create index idx_audit_log_kelompok on public.audit_log(kelompok_id, waktu desc);
create index idx_backup_log_kelompok on public.backup_log(kelompok_id, created_at desc);

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and aktif = true and super_admin and peran = 'admin'
  );
$$;

-- =========================================================
-- 3. FUNGSI LAMA, KINI DIBATASI PER KELOMPOK
-- =========================================================
create or replace function public.lock_tahun(p_tahun integer)
returns void
language plpgsql
as $$
begin
  perform pg_advisory_xact_lock(hashtext('pupuktani_' || coalesce(public.current_kelompok_id()::text, '') || '_' || p_tahun::text));
end;
$$;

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
  where kelompok_id = public.current_kelompok_id() and tahun = p_tahun and anggota_id = p_anggota_id;

  if found then
    return v_override;
  end if;

  select coalesce(kg_per_karung, 50)
  into v_kg_per_karung
  from public.pengaturan
  where kelompok_id = public.current_kelompok_id() and tahun = p_tahun;

  if v_kg_per_karung is null or v_kg_per_karung <= 0 then
    v_kg_per_karung := 50;
  end if;

  select case
    when p_jenis = 'UREA' then (urea_mt1_kg + urea_mt2_kg + urea_mt3_kg)
    else (npk_mt1_kg + npk_mt2_kg + npk_mt3_kg)
  end
  into v_total_kg
  from public.rdkk
  where kelompok_id = public.current_kelompok_id() and tahun = p_tahun and anggota_id = p_anggota_id;

  return floor(coalesce(v_total_kg, 0)::numeric / v_kg_per_karung)::integer;
end;
$$;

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
    where kelompok_id = public.current_kelompok_id() and tahun = p_tahun
      and status_bayar = 'Sudah'
      and dibatalkan_pada is null
  ),
  kas_manual as (
    select
      coalesce(sum(case when tipe in ('masuk', 'saldo_awal') then jumlah else 0 end), 0)::bigint as masuk,
      coalesce(sum(case when tipe = 'keluar' then jumlah else 0 end), 0)::bigint as keluar
    from public.kas
    where kelompok_id = public.current_kelompok_id() and tahun = p_tahun
      and pos = p_pos
      and dibatalkan_pada is null
      and transaksi_id is null
  )
  select (trx_masuk.nilai + kas_manual.masuk - kas_manual.keluar)::bigint
  from trx_masuk, kas_manual;
$$;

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
      where kelompok_id = public.current_kelompok_id() and tahun = p_tahun and jenis = p_jenis
    ), 0)
    -
    coalesce((
      select sum(karung) from public.transaksi
      where kelompok_id = public.current_kelompok_id() and tahun = p_tahun
        and jenis = p_jenis
        and status_terima = 'Sudah'
        and dibatalkan_pada is null
    ), 0)
  )::integer;
$$;

create or replace function public.assert_musim_terbuka(p_tahun integer)
returns void
language plpgsql
as $$
declare
  v_terkunci boolean;
begin
  select terkunci into v_terkunci from public.musim where kelompok_id = public.current_kelompok_id() and tahun = p_tahun;
  if not found then
    raise exception 'Musim tahun % belum terdaftar.', p_tahun;
  end if;
  if v_terkunci then
    raise exception 'Musim tahun % sudah terkunci dan tidak dapat diubah.', p_tahun;
  end if;
end;
$$;

create or replace function public.rpc_simpan_penebusan(
  p_tahun integer,
  p_tanggal date,
  p_anggota_id uuid,
  p_mt text,
  p_jenis text,
  p_karung integer,
  p_keterangan text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cfg public.pengaturan%rowtype;
  v_anggota public.anggota%rowtype;
  v_sudah_tebus_anggota integer;
  v_jatah_anggota integer;
  v_sudah_tebus_kelompok integer;
  v_jatah_kelompok integer;
  v_next_no integer;
  v_no_kuitansi text;
  v_harga_pupuk bigint;
  v_tambahan bigint;
  v_total bigint;
  v_trx public.transaksi%rowtype;
begin
  if not public.has_role(array['admin', 'bendahara', 'petugas']) then
    raise exception 'Anda tidak memiliki hak akses untuk mencatat penebusan.';
  end if;

  perform public.lock_tahun(p_tahun);
  perform public.assert_musim_terbuka(p_tahun);

  if extract(year from p_tanggal)::integer <> p_tahun then
    raise exception 'Tanggal penebusan harus berada di tahun %.', p_tahun;
  end if;

  if p_jenis not in ('UREA', 'NPK') then
    raise exception 'Jenis pupuk harus UREA atau NPK.';
  end if;

  if p_mt not in ('MT 1', 'MT 2', 'MT 3') then
    raise exception 'Musim tanam harus MT 1, MT 2, atau MT 3.';
  end if;

  select * into v_cfg from public.pengaturan where kelompok_id = public.current_kelompok_id() and tahun = p_tahun;
  if not found then
    raise exception 'Pengaturan untuk tahun % belum tersedia.', p_tahun;
  end if;

  if p_karung is null or p_karung < v_cfg.min_karung then
    raise exception 'Jumlah karung minimal %.', v_cfg.min_karung;
  end if;

  select * into v_anggota from public.anggota where kelompok_id = public.current_kelompok_id() and id = p_anggota_id;
  if not found or not v_anggota.aktif then
    raise exception 'Anggota tidak ditemukan atau sudah dinonaktifkan.';
  end if;

  if not exists (select 1 from public.rdkk where kelompok_id = public.current_kelompok_id() and tahun = p_tahun and anggota_id = p_anggota_id) then
    raise exception 'Anggota tidak terdaftar di RDKK tahun %.', p_tahun;
  end if;

  -- Sisa jatah anggota per jenis
  v_jatah_anggota := public.hitung_jatah_anggota(p_tahun, p_anggota_id, p_jenis);
  select coalesce(sum(karung), 0)::integer
  into v_sudah_tebus_anggota
  from public.transaksi
  where kelompok_id = public.current_kelompok_id() and tahun = p_tahun
    and anggota_id = p_anggota_id
    and jenis = p_jenis
    and dibatalkan_pada is null;

  if v_sudah_tebus_anggota + p_karung > v_jatah_anggota then
    raise exception 'Melebihi jatah anggota. Sisa % adalah % karung.',
      p_jenis, greatest(v_jatah_anggota - v_sudah_tebus_anggota, 0);
  end if;

  -- Sisa jatah kelompok per jenis
  select case when p_jenis = 'UREA' then urea_karung else npk_karung end
  into v_jatah_kelompok
  from public.jatah_kelompok
  where kelompok_id = public.current_kelompok_id() and tahun = p_tahun;

  if found then
    select coalesce(sum(karung), 0)::integer
    into v_sudah_tebus_kelompok
    from public.transaksi
    where kelompok_id = public.current_kelompok_id() and tahun = p_tahun
      and jenis = p_jenis
      and dibatalkan_pada is null;

    if v_sudah_tebus_kelompok + p_karung > v_jatah_kelompok then
      raise exception 'Melebihi jatah kelompok. Sisa % kelompok adalah % karung.',
        p_jenis, greatest(v_jatah_kelompok - v_sudah_tebus_kelompok, 0);
    end if;
  end if;

  -- Hitung harga di server (anti-manipulasi client)
  v_harga_pupuk := p_karung::bigint * (case when p_jenis = 'UREA' then v_cfg.het_urea else v_cfg.het_npk end);
  v_tambahan := p_karung::bigint * v_cfg.tambahan;
  v_total := v_harga_pupuk + v_tambahan;

  -- Nomor kuitansi urut per tahun, tidak pernah dipakai ulang
  insert into public.kuitansi_counter (tahun, last_number)
  values (p_tahun, 1)
  on conflict (kelompok_id, tahun)
  do update set last_number = public.kuitansi_counter.last_number + 1
  returning last_number into v_next_no;

  v_no_kuitansi := 'KW-' || p_tahun::text || '-' || lpad(v_next_no::text, 4, '0');

  insert into public.transaksi (
    no_kuitansi, tahun, tanggal, anggota_id, mt, jenis, karung, kg,
    harga_pupuk, tambahan, total, status_bayar, status_terima, keterangan, dibuat_oleh
  ) values (
    v_no_kuitansi, p_tahun, p_tanggal, p_anggota_id, p_mt, p_jenis, p_karung,
    p_karung * v_cfg.kg_per_karung, v_harga_pupuk, v_tambahan, v_total,
    'Belum', 'Belum', nullif(trim(coalesce(p_keterangan, '')), ''), auth.uid()
  )
  returning * into v_trx;

  return to_jsonb(v_trx);
end;
$$;

create or replace function public.rpc_terima_uang(
  p_transaksi_id uuid,
  p_tgl_bayar date default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trx public.transaksi%rowtype;
  v_tgl date;
begin
  if not public.has_role(array['admin', 'bendahara']) then
    raise exception 'Hanya admin atau bendahara yang dapat menerima pembayaran.';
  end if;

  select * into v_trx from public.transaksi where kelompok_id = public.current_kelompok_id() and id = p_transaksi_id;
  if not found then
    raise exception 'Transaksi tidak ditemukan.';
  end if;

  perform public.lock_tahun(v_trx.tahun);
  perform public.assert_musim_terbuka(v_trx.tahun);

  if v_trx.dibatalkan_pada is not null then
    raise exception 'Transaksi sudah dibatalkan.';
  end if;

  if v_trx.status_bayar = 'Sudah' then
    raise exception 'Transaksi % sudah dibayar sebelumnya.', v_trx.no_kuitansi;
  end if;

  v_tgl := coalesce(p_tgl_bayar, public.today_wita());

  update public.transaksi
  set status_bayar = 'Sudah', tgl_bayar = v_tgl
  where kelompok_id = public.current_kelompok_id() and id = p_transaksi_id
  returning * into v_trx;

  return to_jsonb(v_trx);
end;
$$;

create or replace function public.rpc_serah_terima(
  p_transaksi_id uuid,
  p_keterangan text default null,
  p_foto_path text default null,
  p_tgl_terima date default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trx public.transaksi%rowtype;
  v_stok integer;
  v_tgl date;
begin
  if not public.has_role(array['admin', 'petugas']) then
    raise exception 'Hanya admin atau petugas yang dapat menyerahkan pupuk.';
  end if;

  select * into v_trx from public.transaksi where kelompok_id = public.current_kelompok_id() and id = p_transaksi_id;
  if not found then
    raise exception 'Transaksi tidak ditemukan.';
  end if;

  perform public.lock_tahun(v_trx.tahun);
  perform public.assert_musim_terbuka(v_trx.tahun);

  if v_trx.dibatalkan_pada is not null then
    raise exception 'Transaksi sudah dibatalkan.';
  end if;

  if v_trx.status_bayar <> 'Sudah' then
    raise exception 'Belum bayar, pupuk belum bisa diserahkan.';
  end if;

  if v_trx.status_terima = 'Sudah' then
    raise exception 'Pupuk sudah pernah diserahkan.';
  end if;

  -- Foto wajib berada di folder kelompok sendiri
  if nullif(trim(coalesce(p_foto_path, '')), '') is not null
     and not starts_with(trim(p_foto_path), public.current_kelompok_id()::text || '/') then
    raise exception 'Lokasi foto tidak valid.';
  end if;

  -- Cek ketersediaan stok
  v_stok := public.stok_tersedia(v_trx.tahun, v_trx.jenis);
  if v_stok < v_trx.karung then
    raise exception 'Stok % tidak mencukupi. Tersedia % karung, dibutuhkan % karung.',
      v_trx.jenis, v_stok, v_trx.karung;
  end if;

  v_tgl := coalesce(p_tgl_terima, public.today_wita());

  update public.transaksi
  set
    status_terima = 'Sudah',
    tgl_terima = v_tgl,
    keterangan = coalesce(nullif(trim(coalesce(p_keterangan, '')), ''), keterangan),
    foto_path = coalesce(nullif(trim(coalesce(p_foto_path, '')), ''), foto_path)
  where kelompok_id = public.current_kelompok_id() and id = p_transaksi_id
  returning * into v_trx;

  return to_jsonb(v_trx);
end;
$$;

create or replace function public.rpc_batalkan_transaksi(
  p_transaksi_id uuid,
  p_alasan text,
  p_konfirmasi_pengembalian_uang boolean default false,
  p_konfirmasi_barang_kembali boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trx public.transaksi%rowtype;
begin
  if not public.has_role(array['admin', 'bendahara']) then
    raise exception 'Hanya admin atau bendahara yang dapat membatalkan transaksi.';
  end if;

  if length(trim(coalesce(p_alasan, ''))) < 3 then
    raise exception 'Alasan pembatalan wajib diisi (minimal 3 karakter).';
  end if;

  select * into v_trx from public.transaksi where kelompok_id = public.current_kelompok_id() and id = p_transaksi_id;
  if not found then
    raise exception 'Transaksi tidak ditemukan.';
  end if;

  perform public.lock_tahun(v_trx.tahun);
  perform public.assert_musim_terbuka(v_trx.tahun);

  if v_trx.dibatalkan_pada is not null then
    raise exception 'Transaksi sudah pernah dibatalkan.';
  end if;

  if v_trx.status_bayar = 'Sudah' and not coalesce(p_konfirmasi_pengembalian_uang, false) then
    raise exception 'Transaksi sudah dibayar. Harap konfirmasi pengembalian uang.';
  end if;

  if v_trx.status_terima = 'Sudah' then
    if not public.has_role(array['admin']) then
      raise exception 'Pupuk sudah diserahkan. Hanya admin yang dapat membatalkan transaksi ini.';
    end if;
    if not coalesce(p_konfirmasi_barang_kembali, false) then
      raise exception 'Pupuk sudah diserahkan. Barang harus dinyatakan telah dikembalikan.';
    end if;
  end if;

  update public.transaksi
  set
    dibatalkan_pada = now(),
    dibatalkan_oleh = auth.uid(),
    alasan_batal = trim(p_alasan),
    pengembalian_uang_dikonfirmasi = coalesce(p_konfirmasi_pengembalian_uang, false),
    barang_kembali_dikonfirmasi = coalesce(p_konfirmasi_barang_kembali, false)
  where kelompok_id = public.current_kelompok_id() and id = p_transaksi_id
  returning * into v_trx;

  return to_jsonb(v_trx);
end;
$$;

create or replace function public.rpc_simpan_jatah_anggota(
  p_tahun integer,
  p_anggota_id uuid,
  p_urea integer,
  p_npk integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kel public.jatah_kelompok%rowtype;
  v_ditebus_urea integer;
  v_ditebus_npk integer;
  v_lain_urea integer;
  v_lain_npk integer;
begin
  if not public.has_role(array['admin']) then
    raise exception 'Hanya admin yang dapat mengubah jatah anggota.';
  end if;

  if p_urea < 0 or p_npk < 0 then
    raise exception 'Jatah tidak boleh negatif.';
  end if;

  perform public.lock_tahun(p_tahun);
  perform public.assert_musim_terbuka(p_tahun);

  if not exists (select 1 from public.anggota where kelompok_id = public.current_kelompok_id() and id = p_anggota_id) then
    raise exception 'Anggota tidak ditemukan.';
  end if;

  select coalesce(sum(karung), 0)::integer into v_ditebus_urea
  from public.transaksi
  where kelompok_id = public.current_kelompok_id() and tahun = p_tahun and anggota_id = p_anggota_id and jenis = 'UREA' and dibatalkan_pada is null;

  select coalesce(sum(karung), 0)::integer into v_ditebus_npk
  from public.transaksi
  where kelompok_id = public.current_kelompok_id() and tahun = p_tahun and anggota_id = p_anggota_id and jenis = 'NPK' and dibatalkan_pada is null;

  if p_urea < v_ditebus_urea then
    raise exception 'Jatah UREA tidak boleh di bawah yang sudah ditebus (% karung).', v_ditebus_urea;
  end if;
  if p_npk < v_ditebus_npk then
    raise exception 'Jatah NPK tidak boleh di bawah yang sudah ditebus (% karung).', v_ditebus_npk;
  end if;

  select * into v_kel from public.jatah_kelompok where kelompok_id = public.current_kelompok_id() and tahun = p_tahun;
  if found then
    select coalesce(sum(public.hitung_jatah_anggota(p_tahun, r.anggota_id, 'UREA')), 0)::integer
    into v_lain_urea
    from public.rdkk r
    where r.kelompok_id = public.current_kelompok_id() and r.tahun = p_tahun and r.anggota_id <> p_anggota_id;

    select coalesce(sum(public.hitung_jatah_anggota(p_tahun, r.anggota_id, 'NPK')), 0)::integer
    into v_lain_npk
    from public.rdkk r
    where r.kelompok_id = public.current_kelompok_id() and r.tahun = p_tahun and r.anggota_id <> p_anggota_id;

    if v_lain_urea + p_urea > v_kel.urea_karung then
      raise exception 'Total jatah UREA anggota melebihi jatah kelompok. Tersedia % karung.',
        greatest(v_kel.urea_karung - v_lain_urea, 0);
    end if;
    if v_lain_npk + p_npk > v_kel.npk_karung then
      raise exception 'Total jatah NPK anggota melebihi jatah kelompok. Tersedia % karung.',
        greatest(v_kel.npk_karung - v_lain_npk, 0);
    end if;
  end if;

  insert into public.jatah_anggota (tahun, anggota_id, urea_karung, npk_karung)
  values (p_tahun, p_anggota_id, p_urea, p_npk)
  on conflict (tahun, anggota_id)
  do update set urea_karung = excluded.urea_karung, npk_karung = excluded.npk_karung;

  -- Hapus penanda perlu cek bila admin sudah mengonfirmasi
  update public.anggota set perlu_cek_jatah = false, catatan_cek = null
  where kelompok_id = public.current_kelompok_id() and id = p_anggota_id and perlu_cek_jatah = true;

  return jsonb_build_object('tahun', p_tahun, 'anggota_id', p_anggota_id, 'urea', p_urea, 'npk', p_npk);
end;
$$;

create or replace function public.rpc_simpan_jatah_kelompok(
  p_tahun integer,
  p_urea integer,
  p_npk integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_dibagi_urea integer;
  v_dibagi_npk integer;
begin
  if not public.has_role(array['admin']) then
    raise exception 'Hanya admin yang dapat mengubah jatah kelompok.';
  end if;

  if p_urea < 0 or p_npk < 0 then
    raise exception 'Jatah kelompok harus 0 atau lebih.';
  end if;

  perform public.lock_tahun(p_tahun);
  perform public.assert_musim_terbuka(p_tahun);

  select
    coalesce(sum(public.hitung_jatah_anggota(p_tahun, r.anggota_id, 'UREA')), 0)::integer,
    coalesce(sum(public.hitung_jatah_anggota(p_tahun, r.anggota_id, 'NPK')), 0)::integer
  into v_dibagi_urea, v_dibagi_npk
  from public.rdkk r
  where r.kelompok_id = public.current_kelompok_id() and r.tahun = p_tahun;

  if p_urea < v_dibagi_urea then
    raise exception 'Jatah UREA anggota sudah % karung. Kurangi dulu jatah anggota.', v_dibagi_urea;
  end if;
  if p_npk < v_dibagi_npk then
    raise exception 'Jatah NPK anggota sudah % karung. Kurangi dulu jatah anggota.', v_dibagi_npk;
  end if;

  insert into public.jatah_kelompok (tahun, urea_karung, npk_karung)
  values (p_tahun, p_urea, p_npk)
  on conflict (kelompok_id, tahun)
  do update set urea_karung = excluded.urea_karung, npk_karung = excluded.npk_karung;

  return jsonb_build_object('tahun', p_tahun, 'urea', p_urea, 'npk', p_npk);
end;
$$;

create or replace function public.rpc_buka_musim_baru(
  p_tahun_baru integer,
  p_salin_dari_tahun integer default null,
  p_bawa_saldo_kas boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sumber public.pengaturan%rowtype;
  v_saldo_pupuk bigint := 0;
  v_saldo_tambahan bigint := 0;
  v_jumlah_anggota integer := 0;
begin
  if not public.has_role(array['admin']) then
    raise exception 'Hanya admin yang dapat membuka musim baru.';
  end if;

  perform public.lock_tahun(p_tahun_baru);

  if exists (select 1 from public.musim where kelompok_id = public.current_kelompok_id() and tahun = p_tahun_baru) then
    raise exception 'Musim tahun % sudah ada.', p_tahun_baru;
  end if;

  insert into public.musim (tahun, aktif, terkunci)
  values (p_tahun_baru, true, false);

  if p_salin_dari_tahun is not null then
    select * into v_sumber from public.pengaturan where kelompok_id = public.current_kelompok_id() and tahun = p_salin_dari_tahun;
    if found then
      insert into public.pengaturan (tahun, kg_per_karung, het_urea, het_npk, tambahan, min_karung, maks_karung_per_hari)
      values (
        p_tahun_baru, v_sumber.kg_per_karung, v_sumber.het_urea, v_sumber.het_npk,
        v_sumber.tambahan, v_sumber.min_karung, v_sumber.maks_karung_per_hari
      );
    else
      insert into public.pengaturan (tahun) values (p_tahun_baru);
    end if;

    insert into public.rdkk (
      tahun, anggota_id, no_anggota, luas_ha,
      urea_mt1_kg, urea_mt2_kg, urea_mt3_kg,
      npk_mt1_kg, npk_mt2_kg, npk_mt3_kg
    )
    select
      p_tahun_baru, r.anggota_id, r.no_anggota, r.luas_ha,
      r.urea_mt1_kg, r.urea_mt2_kg, r.urea_mt3_kg,
      r.npk_mt1_kg, r.npk_mt2_kg, r.npk_mt3_kg
    from public.rdkk r
    join public.anggota a on a.id = r.anggota_id
    where r.kelompok_id = public.current_kelompok_id() and r.tahun = p_salin_dari_tahun and a.aktif = true;

    get diagnostics v_jumlah_anggota = row_count;

    if p_bawa_saldo_kas then
      v_saldo_pupuk := public.saldo_kas_pos(p_salin_dari_tahun, 'Pupuk');
      v_saldo_tambahan := public.saldo_kas_pos(p_salin_dari_tahun, 'Tambahan');

      if v_saldo_pupuk > 0 then
        insert into public.kas (tahun, tanggal, pos, tipe, jumlah, keterangan, dibuat_oleh)
        values (p_tahun_baru, make_date(p_tahun_baru, 1, 1), 'Pupuk', 'saldo_awal', v_saldo_pupuk,
          'Saldo awal dibawa dari tahun ' || p_salin_dari_tahun::text, auth.uid());
      end if;
      if v_saldo_tambahan > 0 then
        insert into public.kas (tahun, tanggal, pos, tipe, jumlah, keterangan, dibuat_oleh)
        values (p_tahun_baru, make_date(p_tahun_baru, 1, 1), 'Tambahan', 'saldo_awal', v_saldo_tambahan,
          'Saldo awal dibawa dari tahun ' || p_salin_dari_tahun::text, auth.uid());
      end if;
    end if;
  else
    insert into public.pengaturan (tahun) values (p_tahun_baru);
  end if;

  return jsonb_build_object(
    'tahun', p_tahun_baru,
    'anggota_disalin', v_jumlah_anggota,
    'saldo_awal_pupuk', v_saldo_pupuk,
    'saldo_awal_tambahan', v_saldo_tambahan
  );
end;
$$;

create or replace function public.rpc_periksa_data(p_tahun integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_temuan jsonb := '[]'::jsonb;
  r record;
  v_stok_urea integer;
  v_stok_npk integer;
begin
  if not public.has_role(array['admin']) then
    raise exception 'Hanya admin yang dapat menjalankan pemeriksaan data.';
  end if;

  -- 1. NIK ganda (guard tambahan selain constraint)
  for r in
    select count(*) as jml, public.mask_nik(nik::text) as nik_mask
    from public.anggota
    where kelompok_id = public.current_kelompok_id()
    group by nik
    having count(*) > 1
  loop
    v_temuan := v_temuan || jsonb_build_object('tipe', 'kritis', 'pesan', 'NIK ganda ditemukan (' || r.nik_mask || ', ' || r.jml || ' baris)');
  end loop;

  -- 2. Jatah anggota terlampaui
  for r in
    select a.nama, t.jenis, sum(t.karung) as ditebus, public.hitung_jatah_anggota(p_tahun, t.anggota_id, t.jenis) as jatah
    from public.transaksi t
    join public.anggota a on a.id = t.anggota_id
    where t.kelompok_id = public.current_kelompok_id() and t.tahun = p_tahun and t.dibatalkan_pada is null
    group by a.nama, t.anggota_id, t.jenis
    having sum(t.karung) > public.hitung_jatah_anggota(p_tahun, t.anggota_id, t.jenis)
  loop
    v_temuan := v_temuan || jsonb_build_object('tipe', 'kritis', 'pesan',
      'Jatah ' || r.jenis || ' terlampaui: ' || r.nama || ' (' || r.ditebus || '/' || r.jatah || ' karung)');
  end loop;

  -- 3. Transaksi tanpa anggota di RDKK tahun tsb
  for r in
    select t.no_kuitansi
    from public.transaksi t
    where t.kelompok_id = public.current_kelompok_id() and t.tahun = p_tahun and t.dibatalkan_pada is null
      and not exists (select 1 from public.rdkk rd where rd.tahun = p_tahun and rd.anggota_id = t.anggota_id)
  loop
    v_temuan := v_temuan || jsonb_build_object('tipe', 'peringatan', 'pesan',
      r.no_kuitansi || ' anggota tidak terdaftar di RDKK ' || p_tahun);
  end loop;

  -- 4. Diterima tapi belum bayar
  for r in
    select no_kuitansi from public.transaksi
    where kelompok_id = public.current_kelompok_id() and tahun = p_tahun and dibatalkan_pada is null and status_terima = 'Sudah' and status_bayar <> 'Sudah'
  loop
    v_temuan := v_temuan || jsonb_build_object('tipe', 'kritis', 'pesan',
      r.no_kuitansi || ' sudah diterima tetapi belum dibayar');
  end loop;

  -- 5. Sudah bayar belum diterima
  for r in
    select no_kuitansi from public.transaksi
    where kelompok_id = public.current_kelompok_id() and tahun = p_tahun and dibatalkan_pada is null and status_bayar = 'Sudah' and status_terima <> 'Sudah'
  loop
    v_temuan := v_temuan || jsonb_build_object('tipe', 'info', 'pesan',
      r.no_kuitansi || ' sudah bayar, pupuk belum diterima');
  end loop;

  -- 6. Stok negatif
  v_stok_urea := public.stok_tersedia(p_tahun, 'UREA');
  v_stok_npk := public.stok_tersedia(p_tahun, 'NPK');
  if v_stok_urea < 0 then
    v_temuan := v_temuan || jsonb_build_object('tipe', 'kritis', 'pesan', 'Stok UREA negatif (' || v_stok_urea || ' karung)');
  end if;
  if v_stok_npk < 0 then
    v_temuan := v_temuan || jsonb_build_object('tipe', 'kritis', 'pesan', 'Stok NPK negatif (' || v_stok_npk || ' karung)');
  end if;

  return jsonb_build_object('tahun', p_tahun, 'jumlah_temuan', jsonb_array_length(v_temuan), 'temuan', v_temuan);
end;
$$;

create or replace function public.rpc_reset_tahun(
  p_tahun integer,
  p_mode text,
  p_konfirmasi text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_role(array['admin']) then
    raise exception 'Hanya admin yang dapat mereset data.';
  end if;

  if p_konfirmasi <> 'HAPUS' then
    raise exception 'Ketik HAPUS (huruf besar) untuk melanjutkan.';
  end if;

  if p_mode not in ('transaksi', 'semua') then
    raise exception 'Mode reset tidak valid.';
  end if;

  perform public.lock_tahun(p_tahun);
  perform public.assert_musim_terbuka(p_tahun);

  delete from public.kas where kelompok_id = public.current_kelompok_id() and tahun = p_tahun;
  delete from public.stok_masuk where kelompok_id = public.current_kelompok_id() and tahun = p_tahun;
  delete from public.transaksi where kelompok_id = public.current_kelompok_id() and tahun = p_tahun;

  if p_mode = 'semua' then
    delete from public.jatah_anggota where kelompok_id = public.current_kelompok_id() and tahun = p_tahun;
    delete from public.jatah_kelompok where kelompok_id = public.current_kelompok_id() and tahun = p_tahun;
    delete from public.rdkk where kelompok_id = public.current_kelompok_id() and tahun = p_tahun;
  end if;

  return jsonb_build_object('tahun', p_tahun, 'mode', p_mode, 'status', 'ok');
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
    insert into public.audit_log (kelompok_id, user_id, aksi, tabel, record_id, data_lama, data_baru)
    values ((to_jsonb(OLD)->>'kelompok_id')::uuid, auth.uid(), 'DELETE', TG_TABLE_NAME, v_record_id, public.sanitize_audit_json(to_jsonb(OLD)), null);
    return OLD;
  elsif (TG_OP = 'UPDATE') then
    v_record_id := coalesce(to_jsonb(NEW)->>'id', to_jsonb(NEW)->>'tahun', '');
    insert into public.audit_log (kelompok_id, user_id, aksi, tabel, record_id, data_lama, data_baru)
    values ((to_jsonb(NEW)->>'kelompok_id')::uuid, auth.uid(), 'UPDATE', TG_TABLE_NAME, v_record_id, public.sanitize_audit_json(to_jsonb(OLD)), public.sanitize_audit_json(to_jsonb(NEW)));
    return NEW;
  elsif (TG_OP = 'INSERT') then
    v_record_id := coalesce(to_jsonb(NEW)->>'id', to_jsonb(NEW)->>'tahun', '');
    insert into public.audit_log (kelompok_id, user_id, aksi, tabel, record_id, data_lama, data_baru)
    values ((to_jsonb(NEW)->>'kelompok_id')::uuid, auth.uid(), 'INSERT', TG_TABLE_NAME, v_record_id, null, public.sanitize_audit_json(to_jsonb(NEW)));
    return NEW;
  end if;
  return null;
end;
$$;

-- =========================================================
-- 4. VIEWS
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
where public.is_active_user()
  and a.kelompok_id = public.current_kelompok_id();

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
where public.is_active_user()
  and t.kelompok_id = public.current_kelompok_id();

-- View hanya untuk dibaca; tanpa ini perubahan lewat view melewati RLS
revoke insert, update, delete on public.v_anggota_safe from anon, authenticated;
revoke insert, update, delete on public.v_transaksi_detail from anon, authenticated;

-- =========================================================
-- 5. ROW LEVEL SECURITY PER KELOMPOK
-- =========================================================
alter table public.kelompok enable row level security;
-- Perubahan kelompok hanya lewat RPC
create policy "kelompok_select" on public.kelompok
  for select using (
    id = public.current_kelompok_id() or public.is_super_admin()
  );

-- profiles diubah hanya oleh server (service_role). Tanpa ini admin bisa
-- menjadikan dirinya super admin atau pindah kelompok lewat REST API.
drop policy "profiles_update_admin" on public.profiles;
drop policy "profiles_select_self_or_admin" on public.profiles;
create policy "profiles_select_self_or_admin" on public.profiles
  for select using (
    (id = auth.uid() and aktif = true)
    or (public.has_role(array['admin']) and kelompok_id = public.current_kelompok_id() and not super_admin)
  );

drop policy "musim_select_active" on public.musim;
create policy "musim_select_active" on public.musim
  for select using (public.is_active_user() and kelompok_id = public.current_kelompok_id());
drop policy "musim_write_admin" on public.musim;
create policy "musim_write_admin" on public.musim
  for all using (public.has_role(array['admin']) and kelompok_id = public.current_kelompok_id())
  with check (public.has_role(array['admin']) and kelompok_id = public.current_kelompok_id());
drop policy "pengaturan_select_active" on public.pengaturan;
create policy "pengaturan_select_active" on public.pengaturan
  for select using (public.is_active_user() and kelompok_id = public.current_kelompok_id());
drop policy "pengaturan_write_admin" on public.pengaturan;
create policy "pengaturan_write_admin" on public.pengaturan
  for all using (public.has_role(array['admin']) and kelompok_id = public.current_kelompok_id())
  with check (public.has_role(array['admin']) and kelompok_id = public.current_kelompok_id());
drop policy "rdkk_select_active" on public.rdkk;
create policy "rdkk_select_active" on public.rdkk
  for select using (public.is_active_user() and kelompok_id = public.current_kelompok_id());
drop policy "rdkk_write_admin" on public.rdkk;
create policy "rdkk_write_admin" on public.rdkk
  for all using (public.has_role(array['admin']) and kelompok_id = public.current_kelompok_id())
  with check (public.has_role(array['admin']) and kelompok_id = public.current_kelompok_id());
drop policy "jatah_anggota_select_active" on public.jatah_anggota;
create policy "jatah_anggota_select_active" on public.jatah_anggota
  for select using (public.is_active_user() and kelompok_id = public.current_kelompok_id());
drop policy "jatah_anggota_write_admin" on public.jatah_anggota;
create policy "jatah_anggota_write_admin" on public.jatah_anggota
  for all using (public.has_role(array['admin']) and kelompok_id = public.current_kelompok_id())
  with check (public.has_role(array['admin']) and kelompok_id = public.current_kelompok_id());
drop policy "jatah_kelompok_select_active" on public.jatah_kelompok;
create policy "jatah_kelompok_select_active" on public.jatah_kelompok
  for select using (public.is_active_user() and kelompok_id = public.current_kelompok_id());
drop policy "jatah_kelompok_write_admin" on public.jatah_kelompok;
create policy "jatah_kelompok_write_admin" on public.jatah_kelompok
  for all using (public.has_role(array['admin']) and kelompok_id = public.current_kelompok_id())
  with check (public.has_role(array['admin']) and kelompok_id = public.current_kelompok_id());
drop policy "anggota_select_admin" on public.anggota;
create policy "anggota_select_admin" on public.anggota
  for select using (public.has_role(array['admin']) and kelompok_id = public.current_kelompok_id());
drop policy "anggota_write_admin" on public.anggota;
create policy "anggota_write_admin" on public.anggota
  for all using (public.has_role(array['admin']) and kelompok_id = public.current_kelompok_id())
  with check (public.has_role(array['admin']) and kelompok_id = public.current_kelompok_id());
drop policy "transaksi_select_active" on public.transaksi;
create policy "transaksi_select_active" on public.transaksi
  for select using (public.is_active_user() and kelompok_id = public.current_kelompok_id());
drop policy "kas_select_active" on public.kas;
create policy "kas_select_active" on public.kas
  for select using (public.is_active_user() and kelompok_id = public.current_kelompok_id());
drop policy "stok_masuk_select_active" on public.stok_masuk;
create policy "stok_masuk_select_active" on public.stok_masuk
  for select using (public.is_active_user() and kelompok_id = public.current_kelompok_id());
drop policy "audit_log_select_admin" on public.audit_log;
create policy "audit_log_select_admin" on public.audit_log
  for select using (public.has_role(array['admin']) and kelompok_id = public.current_kelompok_id());
drop policy "backup_log_select_admin" on public.backup_log;
create policy "backup_log_select_admin" on public.backup_log
  for select using (public.has_role(array['admin']) and kelompok_id = public.current_kelompok_id());
-- Riwayat dan file backup hanya ditulis/diunduh lewat server
drop policy "backup_log_write_admin" on public.backup_log;
drop policy "backup_storage_admin" on storage.objects;

-- Foto disimpan di folder <kelompok_id>/<tahun>/...
drop policy "foto_read_active" on storage.objects;
create policy "foto_read_active" on storage.objects
  for select using (
    bucket_id = 'foto-serah-terima' and public.is_active_user()
    and (storage.foldername(name))[1] = public.current_kelompok_id()::text
  );
drop policy "foto_upload_petugas_admin" on storage.objects;
create policy "foto_upload_petugas_admin" on storage.objects
  for insert with check (
    bucket_id = 'foto-serah-terima' and public.has_role(array['admin', 'petugas'])
    and (storage.foldername(name))[1] = public.current_kelompok_id()::text
  );

-- =========================================================
-- 6. RPC KELOLA KELOMPOK (khusus super admin)
-- =========================================================
create or replace function public.rpc_simpan_kelompok(
  p_nama text,
  p_desa text default null,
  p_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_tahun integer := extract(year from public.today_wita())::integer;
begin
  if not public.is_super_admin() then
    raise exception 'Hanya super admin yang dapat mengelola kelompok.';
  end if;
  if length(trim(coalesce(p_nama, ''))) < 1 then
    raise exception 'Nama kelompok wajib diisi.';
  end if;
  if exists (
    select 1 from public.kelompok
    where lower(nama) = lower(trim(p_nama)) and id is distinct from p_id
  ) then
    raise exception 'Nama kelompok sudah dipakai.';
  end if;

  if p_id is not null then
    update public.kelompok
    set nama = trim(p_nama), desa = nullif(trim(coalesce(p_desa, '')), '')
    where id = p_id
    returning id into v_id;
    if v_id is null then
      raise exception 'Kelompok tidak ditemukan.';
    end if;
    return v_id;
  end if;

  insert into public.kelompok (nama, desa)
  values (trim(p_nama), nullif(trim(coalesce(p_desa, '')), ''))
  returning id into v_id;

  -- Musim dan pengaturan awal agar kelompok langsung bisa dipakai
  insert into public.musim (kelompok_id, tahun, aktif) values (v_id, v_tahun, true);
  insert into public.pengaturan (kelompok_id, tahun) values (v_id, v_tahun);
  return v_id;
end;
$$;

create or replace function public.rpc_pilih_kelompok(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_super_admin() then
    raise exception 'Hanya super admin yang dapat berpindah kelompok.';
  end if;
  if not exists (select 1 from public.kelompok where id = p_id) then
    raise exception 'Kelompok tidak ditemukan.';
  end if;
  update public.profiles set kelompok_id = p_id where id = auth.uid();
end;
$$;

grant execute on function public.current_kelompok_id() to authenticated;
grant execute on function public.is_super_admin() to authenticated;
grant execute on function public.rpc_simpan_kelompok(text, text, uuid) to authenticated;
grant execute on function public.rpc_pilih_kelompok(uuid) to authenticated;

-- Admin pertama menjadi super admin
update public.profiles set super_admin = true
where id = (
  select id from public.profiles
  where peran = 'admin' and aktif = true
  order by created_at
  limit 1
);

commit;
