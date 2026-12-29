-- PupukTani: Fungsi RPC Transaksional dengan pg_advisory_xact_lock

-- Helper internal untuk mengunci musim per tahun (mencegah race condition)
create or replace function public.lock_tahun(p_tahun integer)
returns void
language plpgsql
as $$
begin
  perform pg_advisory_xact_lock(hashtext('pupuktani_tahun_' || p_tahun::text));
end;
$$;

-- Helper internal untuk memastikan musim tidak terkunci
create or replace function public.assert_musim_terbuka(p_tahun integer)
returns void
language plpgsql
as $$
declare
  v_terkunci boolean;
begin
  select terkunci into v_terkunci from public.musim where tahun = p_tahun;
  if not found then
    raise exception 'Musim tahun % belum terdaftar.', p_tahun;
  end if;
  if v_terkunci then
    raise exception 'Musim tahun % sudah terkunci dan tidak dapat diubah.', p_tahun;
  end if;
end;
$$;

-- 1. Simpan Penebusan (atomic, hitung harga di server, cek jatah & batas harian)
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
  v_hari_ini integer;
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

  -- Batas harian per anggota (semua jenis pupuk)
  select coalesce(sum(karung), 0)::integer
  into v_hari_ini
  from public.transaksi
  where tahun = p_tahun
    and anggota_id = p_anggota_id
    and tanggal = p_tanggal
    and dibatalkan_pada is null;

  if v_hari_ini + p_karung > v_cfg.maks_karung_per_hari then
    raise exception 'Maksimal % karung per anggota per hari. Sudah tercatat % karung pada tanggal ini.',
      v_cfg.maks_karung_per_hari, v_hari_ini;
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

-- 2. Terima Pembayaran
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

  select * into v_trx from public.transaksi where id = p_transaksi_id;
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
  where id = p_transaksi_id
  returning * into v_trx;

  return to_jsonb(v_trx);
end;
$$;

-- 3. Serah Terima Pupuk (wajib sudah bayar, sekali saja, stok harus cukup)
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

  select * into v_trx from public.transaksi where id = p_transaksi_id;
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
  where id = p_transaksi_id
  returning * into v_trx;

  return to_jsonb(v_trx);
end;
$$;

-- 4. Batalkan Transaksi (soft cancel, alasan wajib, konfirmasi refund/barang kembali)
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

  select * into v_trx from public.transaksi where id = p_transaksi_id;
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
  where id = p_transaksi_id
  returning * into v_trx;

  return to_jsonb(v_trx);
end;
$$;

-- 5. Simpan Jatah Anggota (validasi >= sudah ditebus, total <= jatah kelompok)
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

  select coalesce(sum(karung), 0)::integer into v_ditebus_urea
  from public.transaksi
  where tahun = p_tahun and anggota_id = p_anggota_id and jenis = 'UREA' and dibatalkan_pada is null;

  select coalesce(sum(karung), 0)::integer into v_ditebus_npk
  from public.transaksi
  where tahun = p_tahun and anggota_id = p_anggota_id and jenis = 'NPK' and dibatalkan_pada is null;

  if p_urea < v_ditebus_urea then
    raise exception 'Jatah UREA tidak boleh di bawah yang sudah ditebus (% karung).', v_ditebus_urea;
  end if;
  if p_npk < v_ditebus_npk then
    raise exception 'Jatah NPK tidak boleh di bawah yang sudah ditebus (% karung).', v_ditebus_npk;
  end if;

  select * into v_kel from public.jatah_kelompok where tahun = p_tahun;
  if found then
    select coalesce(sum(public.hitung_jatah_anggota(p_tahun, r.anggota_id, 'UREA')), 0)::integer
    into v_lain_urea
    from public.rdkk r
    where r.tahun = p_tahun and r.anggota_id <> p_anggota_id;

    select coalesce(sum(public.hitung_jatah_anggota(p_tahun, r.anggota_id, 'NPK')), 0)::integer
    into v_lain_npk
    from public.rdkk r
    where r.tahun = p_tahun and r.anggota_id <> p_anggota_id;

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
  where id = p_anggota_id and perlu_cek_jatah = true;

  return jsonb_build_object('tahun', p_tahun, 'anggota_id', p_anggota_id, 'urea', p_urea, 'npk', p_npk);
end;
$$;

-- 6. Simpan Jatah Kelompok (validasi >= total jatah anggota)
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
  where r.tahun = p_tahun;

  if p_urea < v_dibagi_urea then
    raise exception 'Jatah UREA anggota sudah % karung. Kurangi dulu jatah anggota.', v_dibagi_urea;
  end if;
  if p_npk < v_dibagi_npk then
    raise exception 'Jatah NPK anggota sudah % karung. Kurangi dulu jatah anggota.', v_dibagi_npk;
  end if;

  insert into public.jatah_kelompok (tahun, urea_karung, npk_karung)
  values (p_tahun, p_urea, p_npk)
  on conflict (tahun)
  do update set urea_karung = excluded.urea_karung, npk_karung = excluded.npk_karung;

  return jsonb_build_object('tahun', p_tahun, 'urea', p_urea, 'npk', p_npk);
end;
$$;

-- 7. Catat Kas (masuk manual, keluar, saldo_awal) dengan cek saldo pos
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
  if not public.has_role(array['admin', 'bendahara']) then
    raise exception 'Hanya admin atau bendahara yang dapat mencatat kas.';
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

-- 8. Catat Stok Masuk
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
  if not public.has_role(array['admin', 'petugas']) then
    raise exception 'Hanya admin atau petugas yang dapat mencatat stok masuk.';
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

-- 9. Buka Musim Baru (salin anggota RDKK dan harga dari tahun sebelumnya)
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

  if exists (select 1 from public.musim where tahun = p_tahun_baru) then
    raise exception 'Musim tahun % sudah ada.', p_tahun_baru;
  end if;

  insert into public.musim (tahun, aktif, terkunci)
  values (p_tahun_baru, true, false);

  if p_salin_dari_tahun is not null then
    select * into v_sumber from public.pengaturan where tahun = p_salin_dari_tahun;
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
    where r.tahun = p_salin_dari_tahun and a.aktif = true;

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

-- 10. Periksa Integritas Data per Tahun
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
    where t.tahun = p_tahun and t.dibatalkan_pada is null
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
    where t.tahun = p_tahun and t.dibatalkan_pada is null
      and not exists (select 1 from public.rdkk rd where rd.tahun = p_tahun and rd.anggota_id = t.anggota_id)
  loop
    v_temuan := v_temuan || jsonb_build_object('tipe', 'peringatan', 'pesan',
      r.no_kuitansi || ' anggota tidak terdaftar di RDKK ' || p_tahun);
  end loop;

  -- 4. Diterima tapi belum bayar
  for r in
    select no_kuitansi from public.transaksi
    where tahun = p_tahun and dibatalkan_pada is null and status_terima = 'Sudah' and status_bayar <> 'Sudah'
  loop
    v_temuan := v_temuan || jsonb_build_object('tipe', 'kritis', 'pesan',
      r.no_kuitansi || ' sudah diterima tetapi belum dibayar');
  end loop;

  -- 5. Sudah bayar belum diterima
  for r in
    select no_kuitansi from public.transaksi
    where tahun = p_tahun and dibatalkan_pada is null and status_bayar = 'Sudah' and status_terima <> 'Sudah'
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

-- 11. Reset Tahun Terpilih (dipanggil server SETELAH backup berhasil dibuat)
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

  delete from public.kas where tahun = p_tahun;
  delete from public.stok_masuk where tahun = p_tahun;
  delete from public.transaksi where tahun = p_tahun;

  if p_mode = 'semua' then
    delete from public.jatah_anggota where tahun = p_tahun;
    delete from public.jatah_kelompok where tahun = p_tahun;
    delete from public.rdkk where tahun = p_tahun;
  end if;

  return jsonb_build_object('tahun', p_tahun, 'mode', p_mode, 'status', 'ok');
end;
$$;

-- Beri akses eksekusi RPC ke authenticated (otorisasi dicek di dalam masing-masing fungsi)
grant execute on function public.rpc_simpan_penebusan(integer, date, uuid, text, text, integer, text) to authenticated;
grant execute on function public.rpc_terima_uang(uuid, date) to authenticated;
grant execute on function public.rpc_serah_terima(uuid, text, text, date) to authenticated;
grant execute on function public.rpc_batalkan_transaksi(uuid, text, boolean, boolean) to authenticated;
grant execute on function public.rpc_simpan_jatah_anggota(integer, uuid, integer, integer) to authenticated;
grant execute on function public.rpc_simpan_jatah_kelompok(integer, integer, integer) to authenticated;
grant execute on function public.rpc_simpan_kas(integer, date, text, text, bigint, text) to authenticated;
grant execute on function public.rpc_simpan_stok_masuk(integer, date, text, integer, text, text, text) to authenticated;
grant execute on function public.rpc_buka_musim_baru(integer, integer, boolean) to authenticated;
grant execute on function public.rpc_periksa_data(integer) to authenticated;
grant execute on function public.rpc_reset_tahun(integer, text, text) to authenticated;
grant execute on function public.hitung_jatah_anggota(integer, uuid, text) to authenticated;
grant execute on function public.saldo_kas_pos(integer, text) to authenticated;
grant execute on function public.stok_tersedia(integer, text) to authenticated;
grant execute on function public.is_active_user() to authenticated;
grant execute on function public.current_user_role() to authenticated;
grant execute on function public.has_role(text[]) to authenticated;
