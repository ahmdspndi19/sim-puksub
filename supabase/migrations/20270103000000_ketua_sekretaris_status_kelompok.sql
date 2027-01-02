-- Peran ketua & sekretaris, serta status aktif per kelompok tani.
-- Jalankan SETELAH 20270102000000_multi_kelompok.sql, SEBELUM deploy kode baru.
begin;

-- =========================================================
-- 1. PERAN BARU
-- =========================================================
alter table public.profiles drop constraint profiles_peran_check,
  add constraint profiles_peran_check
  check (peran in ('admin', 'ketua', 'sekretaris', 'bendahara', 'petugas', 'viewer'));

-- =========================================================
-- 2. STATUS AKTIF KELOMPOK
-- Semua kelompok yang sudah ada langsung aktif. Pengguna kelompok nonaktif
-- tidak bisa membaca atau menulis apa pun (super admin tetap bisa).
-- =========================================================
alter table public.kelompok add column aktif boolean not null default true;

create or replace function public.current_kelompok_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select p.kelompok_id
  from public.profiles p
  join public.kelompok k on k.id = p.kelompok_id
  where p.id = auth.uid() and p.aktif
    and (k.aktif or (p.super_admin and p.peran = 'admin'));
$$;

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_kelompok_id() is not null;
$$;

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select peran from public.profiles
  where id = auth.uid() and public.current_kelompok_id() is not null;
$$;

-- p_id null = semua kelompok
create or replace function public.rpc_atur_status_kelompok(p_aktif boolean, p_id uuid default null)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jumlah integer;
begin
  if not public.is_super_admin() then
    raise exception 'Hanya super admin yang dapat mengaktifkan atau menonaktifkan kelompok.';
  end if;
  if p_aktif is null then
    raise exception 'Status kelompok wajib diisi.';
  end if;
  if p_id is null and not p_aktif then
    raise exception 'Nonaktifkan kelompok satu per satu.';
  end if;

  update public.kelompok set aktif = p_aktif where p_id is null or id = p_id;
  get diagnostics v_jumlah = row_count;
  if p_id is not null and v_jumlah = 0 then
    raise exception 'Kelompok tidak ditemukan.';
  end if;
  return v_jumlah;
end;
$$;

revoke execute on function public.rpc_atur_status_kelompok(boolean, uuid) from public, anon;
grant execute on function public.rpc_atur_status_kelompok(boolean, uuid) to authenticated;

-- =========================================================
-- 3. HAK INPUT KETUA & SEKRETARIS
-- Boleh: penebusan, terima uang, kas, stok masuk, serah terima.
-- Tetap tidak boleh: batalkan transaksi, anggota/jatah, harga, musim,
-- pengguna, kelompok, backup, reset, audit.
-- =========================================================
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
  if not public.has_role(array['admin', 'ketua', 'sekretaris', 'bendahara', 'petugas']) then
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
  if not public.has_role(array['admin', 'ketua', 'sekretaris', 'bendahara']) then
    raise exception 'Anda tidak memiliki hak akses untuk menerima pembayaran.';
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
  if not public.has_role(array['admin', 'ketua', 'sekretaris', 'petugas']) then
    raise exception 'Anda tidak memiliki hak akses untuk menyerahkan pupuk.';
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

create or replace function public.rpc_simpan_kas(
  p_tahun integer,
  p_tanggal date,
  p_pos text,
  p_tipe text,
  p_jumlah bigint,
  p_keterangan text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_saldo bigint;
  v_row public.kas%rowtype;
begin
  if not public.has_role(array['admin', 'ketua', 'sekretaris', 'bendahara']) then
    raise exception 'Anda tidak memiliki hak akses untuk mencatat kas.';
  end if;

  if p_pos not in ('Pupuk', 'Tambahan') then
    raise exception 'Pos kas harus Pupuk atau Tambahan.';
  end if;
  if p_tipe not in ('masuk', 'keluar', 'saldo_awal') then
    raise exception 'Tipe kas tidak valid.';
  end if;
  if p_jumlah is null or p_jumlah <= 0 then
    raise exception 'Jumlah harus lebih dari 0.';
  end if;
  if length(trim(coalesce(p_keterangan, ''))) < 1 then
    raise exception 'Keterangan wajib diisi.';
  end if;

  perform public.lock_tahun(p_tahun);
  perform public.assert_musim_terbuka(p_tahun);

  if p_tipe = 'keluar' then
    v_saldo := public.saldo_kas_pos(p_tahun, p_pos);
    if p_jumlah > v_saldo then
      raise exception 'Pengeluaran melebihi saldo pos %. Saldo tersedia Rp%.', p_pos, v_saldo;
    end if;
  end if;

  insert into public.kas (tahun, tanggal, pos, tipe, jumlah, keterangan, dibuat_oleh)
  values (p_tahun, p_tanggal, p_pos, p_tipe, p_jumlah, trim(p_keterangan), auth.uid())
  returning * into v_row;

  return to_jsonb(v_row);
end;
$$;

create or replace function public.rpc_simpan_stok_masuk(
  p_tahun integer,
  p_tanggal date,
  p_jenis text,
  p_karung integer,
  p_pemasok text,
  p_no_dokumen text default null,
  p_keterangan text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.stok_masuk%rowtype;
begin
  if not public.has_role(array['admin', 'ketua', 'sekretaris', 'petugas']) then
    raise exception 'Anda tidak memiliki hak akses untuk mencatat stok masuk.';
  end if;

  if p_jenis not in ('UREA', 'NPK') then
    raise exception 'Jenis pupuk harus UREA atau NPK.';
  end if;
  if p_karung is null or p_karung <= 0 then
    raise exception 'Jumlah karung harus lebih dari 0.';
  end if;
  if length(trim(coalesce(p_pemasok, ''))) < 1 then
    raise exception 'Nama pemasok/kios wajib diisi.';
  end if;

  perform public.lock_tahun(p_tahun);
  perform public.assert_musim_terbuka(p_tahun);

  insert into public.stok_masuk (tahun, tanggal, jenis, karung, pemasok, no_dokumen, keterangan, dibuat_oleh)
  values (
    p_tahun, p_tanggal, p_jenis, p_karung, trim(p_pemasok),
    nullif(trim(coalesce(p_no_dokumen, '')), ''),
    nullif(trim(coalesce(p_keterangan, '')), ''),
    auth.uid()
  )
  returning * into v_row;

  return to_jsonb(v_row);
end;
$$;

drop policy "foto_upload_petugas_admin" on storage.objects;
create policy "foto_upload_petugas_admin" on storage.objects
  for insert with check (
    bucket_id = 'foto-serah-terima' and public.has_role(array['admin', 'ketua', 'sekretaris', 'petugas'])
    and (storage.foldername(name))[1] = public.current_kelompok_id()::text
  );

commit;
