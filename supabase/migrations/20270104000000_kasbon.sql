-- Kasbon: pupuk boleh diserahkan sebelum dibayar.
begin;

alter table public.transaksi drop constraint if exists transaksi_terima_harus_bayar;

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

  -- 4. Kasbon: diterima, belum bayar
  for r in
    select no_kuitansi from public.transaksi
    where kelompok_id = public.current_kelompok_id() and tahun = p_tahun and dibatalkan_pada is null and status_terima = 'Sudah' and status_bayar <> 'Sudah'
  loop
    v_temuan := v_temuan || jsonb_build_object('tipe', 'info', 'pesan',
      r.no_kuitansi || ' kasbon: pupuk sudah diambil, belum dibayar');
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

commit;
