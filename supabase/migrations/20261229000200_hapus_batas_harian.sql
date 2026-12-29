-- Menghapus batas karung per anggota per hari. Jatah anggota dan kelompok tetap diperiksa.
begin;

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

  select * into v_cfg from public.pengaturan where tahun = p_tahun;
  if not found then
    raise exception 'Pengaturan untuk tahun % belum tersedia.', p_tahun;
  end if;

  if p_karung is null or p_karung < v_cfg.min_karung then
    raise exception 'Jumlah karung minimal %.', v_cfg.min_karung;
  end if;

  select * into v_anggota from public.anggota where id = p_anggota_id;
  if not found or not v_anggota.aktif then
    raise exception 'Anggota tidak ditemukan atau sudah dinonaktifkan.';
  end if;

  if not exists (select 1 from public.rdkk where tahun = p_tahun and anggota_id = p_anggota_id) then
    raise exception 'Anggota tidak terdaftar di RDKK tahun %.', p_tahun;
  end if;

  -- Sisa jatah anggota per jenis
  v_jatah_anggota := public.hitung_jatah_anggota(p_tahun, p_anggota_id, p_jenis);
  select coalesce(sum(karung), 0)::integer
  into v_sudah_tebus_anggota
  from public.transaksi
  where tahun = p_tahun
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
  where tahun = p_tahun;

  if found then
    select coalesce(sum(karung), 0)::integer
    into v_sudah_tebus_kelompok
    from public.transaksi
    where tahun = p_tahun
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
  on conflict (tahun)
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

alter table public.pengaturan drop constraint if exists pengaturan_min_le_maks;

commit;
