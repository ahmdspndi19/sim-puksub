-- Penebusan ringkas. Semua aturan (hak akses, jatah, batas harian, stok) tetap
-- diperiksa fungsi lama; satu baris gagal = seluruhnya batal.
begin;

create or replace function public.rpc_tebus_gabungan(
  p_tahun integer, p_tanggal date, p_anggota_id uuid, p_mt text,
  p_urea integer, p_npk integer, p_keterangan text default null, p_lunas boolean default false
) returns jsonb
language plpgsql set search_path = public
as $$
declare
  v_jenis text; v_karung integer; v_trx jsonb; v_hasil jsonb := '[]'::jsonb;
begin
  if coalesce(p_urea, 0) < 0 or coalesce(p_npk, 0) < 0 or coalesce(p_urea, 0) + coalesce(p_npk, 0) = 0 then
    raise exception 'Isi jumlah karung UREA atau NPK.';
  end if;

  for v_jenis, v_karung in values ('UREA', p_urea), ('NPK', p_npk) loop
    continue when coalesce(v_karung, 0) = 0;
    v_trx := public.rpc_simpan_penebusan(p_tahun, p_tanggal, p_anggota_id, p_mt, v_jenis, v_karung, p_keterangan);
    if p_lunas then
      v_trx := public.rpc_terima_uang((v_trx->>'id')::uuid, null);
    end if;
    v_hasil := v_hasil || jsonb_build_array(v_trx);
  end loop;

  return v_hasil;
end;
$$;

create or replace function public.rpc_serah_gabungan(
  p_ids uuid[], p_keterangan text default null, p_foto_path text default null
) returns integer
language plpgsql set search_path = public
as $$
declare
  v_id uuid; v_jumlah integer := 0;
begin
  if coalesce(cardinality(p_ids), 0) = 0 then
    raise exception 'Tidak ada transaksi yang dipilih.';
  end if;
  foreach v_id in array p_ids loop
    perform public.rpc_serah_terima(v_id, p_keterangan, p_foto_path, null);
    v_jumlah := v_jumlah + 1;
  end loop;
  return v_jumlah;
end;
$$;

revoke execute on function public.rpc_tebus_gabungan(integer, date, uuid, text, integer, integer, text, boolean) from public, anon;
revoke execute on function public.rpc_serah_gabungan(uuid[], text, text) from public, anon;
grant execute on function public.rpc_tebus_gabungan(integer, date, uuid, text, integer, integer, text, boolean) to authenticated;
grant execute on function public.rpc_serah_gabungan(uuid[], text, text) to authenticated;

commit;
