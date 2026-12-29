<!DOCTYPE html>
<html lang="id"><head><base target="_top"><meta name="viewport" content="width=device-width, initial-scale=1">
<style>
*{box-sizing:border-box}body{margin:0;background:#f4f6f1;color:#1d2a1a;font:14px system-ui,sans-serif}
nav{position:fixed;top:0;bottom:0;left:0;width:200px;background:#1f4d2e;padding:16px 10px;display:flex;flex-direction:column;gap:4px;z-index:2}
nav b{color:#fff;font-size:18px;padding:0 10px 14px}
nav button{background:none;text-align:left}nav button.aktif{background:#3f7a4c}
main{margin-left:200px;padding:20px}
.atas{display:flex;justify-content:space-between;align-items:center;gap:10px}h1{font-size:22px;margin:0}
.kartu{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:14px}
.kartu div,section{background:#fff;border:1px solid #dfe5dc;border-radius:10px;padding:14px}
.kartu strong{display:block;font-size:24px;margin-top:6px}
section{margin-bottom:14px;overflow-x:auto}h2{margin:0 0 10px;font-size:16px}
form{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;align-items:end}
label{display:flex;flex-direction:column;gap:4px}
input,select,button{font:inherit;min-height:44px;padding:0 10px;border:1px solid #b9c4b3;border-radius:8px;width:100%}
button{background:#1f4d2e;color:#fff;border:0;cursor:pointer}td button,.atas select{width:auto}
table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:8px;border-bottom:1px solid #e8ede5;white-space:nowrap}
.bar{height:14px;background:#e8ede5;border-radius:7px;margin:6px 0 14px}.bar i{display:block;height:100%;background:#3f7a4c;border-radius:7px}
#masuk{max-width:340px;margin:12vh auto;padding:0 16px}#masuk form{grid-template-columns:1fr}#galat{color:#a12622;min-height:20px}
.akun{display:flex;gap:6px;align-items:center}.akun button{width:auto}
dialog{width:min(420px,92vw);border:1px solid #dfe5dc;border-radius:10px}dialog form{grid-template-columns:1fr}
[hidden]{display:none!important}
#pesan{font-weight:700;min-height:20px;margin:8px 0}
.hal{display:none}.hal.aktif{display:block}#kuitansi{display:none}
@media (max-width:760px){
input,select,button{font-size:16px;min-height:48px}
nav{top:auto;right:0;width:auto;flex-direction:row;gap:2px;padding:6px 4px calc(6px + env(safe-area-inset-bottom))}
nav b{display:none}nav button{flex:1;min-width:0;text-align:center;font-size:11px;padding:0}
main{margin:0;padding:12px 12px calc(88px + env(safe-area-inset-bottom))}
.atas{flex-wrap:wrap;margin-bottom:4px}h1{font-size:20px}.atas select{margin-left:auto;min-height:44px}
.akun{width:100%}.akun span{margin-right:auto;font-weight:600}.akun button{font-size:14px;min-height:44px}
.kartu{grid-template-columns:repeat(2,1fr);gap:8px}.kartu strong{font-size:19px;overflow-wrap:anywhere}
section{padding:12px}form{grid-template-columns:1fr}
table,tbody,tr,td{display:block;width:100%}.kepala{display:none}
tr{border:1px solid #dfe5dc;border-radius:10px;padding:6px 12px;margin-bottom:10px}
td{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:6px 0;white-space:normal;text-align:right;overflow-wrap:anywhere}
td:last-child{border-bottom:0}td::before{content:attr(data-l);color:#5b6b56;text-align:left;flex-shrink:0}
td button{min-width:130px}
/* 30 anggota: kartu dibuat ringkas, angka berdampingan */
#tAnggota tr:not(.kepala){display:grid;grid-template-columns:1fr 1fr;column-gap:16px}
#tAnggota td:nth-child(-n+2),#tAnggota td:last-child{grid-column:1/-1}
#tAnggota td:first-child{font-weight:700}td[data-l=""] button{width:100%}td.kosong{justify-content:center}
}
@media print{#app,#masuk{display:none!important}#kuitansi{display:block;padding:24px}}
</style></head><body>
<div id="masuk" hidden><section><h1>PupukTani</h1><p>Masuk sebagai admin.</p><form id="fMasuk">
<label>Username<input name="username" autocomplete="username" autocapitalize="none" required></label>
<label>Password<input type="password" name="sandi" autocomplete="current-password" required></label>
<button>Masuk</button></form><p id="galat" role="alert"></p></section></div>
<div id="app" hidden>
<nav><b>PupukTani</b><button data-h="Beranda" class=aktif>Beranda</button><button data-h="Penebusan">Penebusan</button><button data-h="Anggota">Anggota</button><button data-h="Kas">Kas</button><button data-h="Atur">Atur</button><button data-h="Perawatan">Perawatan</button></nav><main>
<div class="atas"><h1 id="judul">Beranda</h1><select id="tahun" aria-label="Tahun" onchange="muat()"><option>2026</option><option>2027</option></select><div class="akun"><span id="siapa"></span><button type="button" id="bSandi">Ganti password</button><button type="button" id="bKeluar">Keluar</button></div></div>
<div id="pesan" role="status">Memuat...</div>
<div class="hal aktif" id="Beranda"><div class="kartu" id="kartu"></div>
<section><h2>Realisasi terhadap jatah</h2><div id="grafik"></div></section>
<section><h2>Perlu ditindaklanjuti</h2><table id="tTindak"></table></section></div>
<div class="hal" id="Penebusan"><section><h2>Catat penebusan</h2><form id="fTebus">
<label>Anggota<select name="anggota" required></select></label>
<label>Tanggal<input type="date" name="tanggal" required></label>
<label>Musim tanam<select name="mt"><option>MT 1</option><option>MT 2</option><option>MT 3</option></select></label>
<label>Jenis<select name="jenis"><option>UREA</option><option>NPK</option></select></label>
<label>Karung<input type="number" name="karung" min="1" max="5" value="1" required></label>
<button>Simpan</button></form>
<p id="total"></p></section>
<section><h2>Transaksi, pembayaran, serah terima</h2><table id="tTrx"></table></section></div>
<div class="hal" id="Anggota"><section><h2>Jatah kelompok tani</h2><form id="fKelompok">
<label>Urea (karung)<input type="number" name="urea" min="0" required></label><label>NPK (karung)<input type="number" name="npk" min="0" required></label>
<button>Simpan jatah kelompok</button></form></section><section><h2>Jatah anggota (karung)</h2><table id="tAnggota"></table></section>
<section><h2>Tambah atau ubah anggota</h2><form id="fAnggota">
<label>No anggota<input type="number" name="no" min="1" required></label><label>Nama<input name="nama" required></label>
<label>NIK (kosongkan jika tetap)<input name="nik" inputmode="numeric" maxlength="16"></label><label>Jatah Urea (karung)<input type="number" name="urea" min="0" required></label><label>Jatah NPK (karung)<input type="number" name="npk" min="0" required></label>
<button>Simpan anggota</button></form></section></div>
<div class="hal" id="Kas"><section><h2>Kas kelompok</h2><table id="tKas"></table></section><section><h2>Catat pengeluaran</h2><form id="fKas">
<label>Pos<select name="pos"><option>Pupuk</option><option>Tambahan</option></select></label>
<label>Keterangan<input name="keterangan" required></label>
<label>Keluar (Rp)<input type="number" name="jumlah" min="1" required></label>
<button>Catat pengeluaran</button></form></section></div>
<div class="hal" id="Atur"><section><h2>Harga per karung</h2><form id="fAtur"><label>HET Urea<input type="number" name="hetUrea" min="0" required></label><label>HET NPK<input type="number" name="hetNPK" min="0" required></label><label>Tambahan kelompok<input type="number" name="tambahan" min="0" required></label><button>Simpan harga</button></form></section>
<section><h2>Pengguna</h2><table id="tPengguna"></table><form id="fPengguna">
<label>Username<input name="username" autocapitalize="none" required></label><label>Nama<input name="nama" required></label>
<label>Aktif<select name="aktif"><option>Ya</option><option>Tidak</option></select></label>
<label>Password (kosong jika tetap)<input type="password" name="sandi" minlength="8" autocomplete="new-password"></label>
<button>Simpan pengguna</button></form></section></div>
<div class="hal" id="Perawatan">
<section><h2>Backup</h2><p>Otomatis setiap Minggu malam. Buat backup manual sebelum perubahan besar.</p><button id="bBackup" type="button">Backup sekarang</button></section>
<section><h2>Perawatan data</h2><button id="bPeriksa" type="button">Periksa data</button><p id="backupAkhir"></p><ul id="temuan"></ul></section>
<section><h2>Reset</h2><p>Backup dibuat dulu secara otomatis.</p><form id="fReset">
<label>Jenis reset<select name="jenis"><option value="transaksi">Reset data: transaksi dan kas</option><option value="database">Reset database: transaksi, kas, anggota, jatah</option></select></label>
<label>Ketik HAPUS<input name="konfirmasi" autocomplete="off" required></label>
<button style="background:#a12622">Reset</button></form></section></div>
</main></div>
<dialog id="dSandi"><h2>Ganti password</h2><form id="fSandi">
<label>Password lama<input type="password" name="lama" autocomplete="current-password" required></label>
<label>Password baru (minimal 8 karakter)<input type="password" name="baru" minlength="8" autocomplete="new-password" required></label>
<p id="galatSandi" role="alert"></p><button>Simpan password</button><button type="button" onclick="$('#dSandi').close()">Batal</button></form></dialog>
<div id="kuitansi"></div>
<dialog id="dTerima">
<h2>Serah terima pupuk</h2><form id="fTerima">
<label>Foto bukti<input type="file" name="foto" accept="image/*" capture="environment"></label>
<label>Keterangan<input name="bukti" placeholder="Diterima oleh..."></label>
<button>Simpan serah terima</button><button type="button" onclick="$('#dTerima').close()">Batal</button></form></dialog>
<script>
// Mode contoh: dipakai bila berkas dibuka di luar Apps Script
const CONTOH = {tahun:2026, config:{kg:50,urea:90000,npk:92000,tambahan:20000,min:1,maks:5},
  kelompok:{UREA:40,NPK:50},
  anggota:[{no:1,nik:'0000000000000001',nama:'Ahmad Syarif',urea:7,sisaUrea:5,npk:9,sisaNPK:9},
    {no:2,nik:'0000000000000002',nama:'Baharuddin',urea:15,sisaUrea:15,npk:18,sisaNPK:15}],
  trx:[{no:'KW-0001',tanggal:'2026-01-10',anggota:1,nama:'Ahmad Syarif',jenis:'UREA',karung:2,kg:100,harga:180000,tambahan:40000,total:220000,setor:'Sudah',terima:'Sudah'},
    {no:'KW-0002',tanggal:'2026-01-11',anggota:2,nama:'Baharuddin',jenis:'NPK',karung:3,kg:150,harga:276000,tambahan:60000,total:336000,setor:'Belum',terima:'Belum'}],
  kas:{Pupuk:{masuk:180000,keluar:0,saldo:180000},Tambahan:{masuk:40000,keluar:0,saldo:40000}}};

let D;
const $ = s => document.querySelector(s);
const rp = n => 'Rp' + Number(n).toLocaleString('id-ID');
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const pesan = t => $('#pesan').textContent = t;
const panggil = (nama, ...args) => new Promise((ok, gagal) => {
  if (typeof google === 'undefined') return nama === 'getData' ? ok(CONTOH) : gagal(new Error('Mode contoh: data tidak disimpan.'));
  const isi = nama === 'login' ? args : [TOKEN, ...args];
  google.script.run.withSuccessHandler(ok).withFailureHandler(e => {
    if (e.message.includes('Sesi berakhir') || e.message.includes('masuk lagi')) keluar(e.message);
    gagal(e);
  })[nama](...isi);
});

// ---------- login ----------
let TOKEN = '', SAYA = null;
const simpanSesi = s => { try { s ? sessionStorage.setItem('sesi', JSON.stringify(s)) : sessionStorage.removeItem('sesi'); } catch (e) {} };
function mulai(s) {
  SAYA = s; TOKEN = s.token; simpanSesi(s);
  $('#masuk').hidden = true; $('#app').hidden = false;
  $('#siapa').textContent = s.nama;
  document.querySelector('[data-h=Beranda]').click();
  muat();
  muatPengguna();
}
function keluar(alasan) {
  TOKEN = ''; SAYA = D = null; simpanSesi(null);
  document.querySelectorAll('form').forEach(f => f.reset());
  document.querySelectorAll('table, #kartu, #grafik, #temuan, #kuitansi').forEach(x => x.innerHTML = '');
  document.querySelectorAll('dialog').forEach(d => d.close());
  $('#app').hidden = true; $('#masuk').hidden = false;
  $('#galat').textContent = alasan || '';
}
async function muatPengguna() {
  try {
    const u = await panggil('daftarPengguna');
    tabel('#tPengguna', ['Username', 'Nama', 'Aktif'], u.map(x => [esc(x.username), esc(x.nama), esc(x.aktif)]));
  } catch (e) { pesan(e.message); }
}
$('#fMasuk').addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, tombol = e.submitter;
  tombol.disabled = true; $('#galat').textContent = '';
  try { const s = await panggil('login', f.username.value, f.sandi.value); f.reset(); mulai(s); }
  catch (err) { $('#galat').textContent = err.message; }
  tombol.disabled = false;
});
$('#bKeluar').addEventListener('click', () => { panggil('logout').catch(() => {}); keluar(); });
$('#bSandi').addEventListener('click', () => { $('#fSandi').reset(); $('#galatSandi').textContent = ''; $('#dSandi').showModal(); });
$('#fSandi').addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target;
  try { await panggil('gantiPassword', f.lama.value, f.baru.value); $('#dSandi').close(); pesan('Password diganti.'); }
  catch (err) { $('#galatSandi').textContent = err.message; }
});
$('#fPengguna').addEventListener('submit', e => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target));
  kirim(e.submitter, async () => { await panggil('simpanPengguna', data); e.target.reset(); await muatPengguna(); }, 'Pengguna disimpan.');
});
const tabel = (id, judul, baris) => $(id).innerHTML =
  '<tr class="kepala">' + judul.map(j => '<th>' + j + '</th>').join('') + '</tr>' +
  (baris.length ? baris.map(b => '<tr>' + b.map((x, i) => '<td data-l="' + judul[i] + '">' + x + '</td>').join('') + '</tr>').join('')
    : '<tr><td class="kosong" colspan="' + judul.length + '">Belum ada data.</td></tr>');

async function muat() {
  try { D = await panggil('getData', $('#tahun').value); render(); pesan(typeof google === 'undefined' ? 'Mode contoh (data dummy)' : ''); }
  catch (e) { pesan(e.message); }
}
function render() {
  const f = $('#fTebus'), pilih = f.anggota.value;
  f.anggota.innerHTML = D.anggota.map(a => `<option value="${esc(a.no)}">${esc(a.no)}. ${esc(a.nama)}</option>`).join('');
  if (D.anggota.some(a => String(a.no) === pilih)) f.anggota.value = pilih;
  f.karung.min = D.config.min; f.karung.max = D.config.maks;
  tabel('#tAnggota', ['Nama', 'NIK', 'Jatah Urea', 'Sisa Urea', 'Jatah NPK', 'Sisa NPK'],
    D.anggota.map(a => [esc(a.nama), esc(a.nik), a.urea, a.sisaUrea, a.npk, a.sisaNPK]));
  tabel('#tTrx', ['Kuitansi', 'Tanggal', 'Nama', 'Pupuk', 'Karung', 'Total bayar', 'Bayar', 'Terima', ''],
    D.trx.map((t, i) => [esc(t.no), esc(t.tanggal), esc(t.nama), esc(t.jenis), esc(t.karung), rp(t.total),
      t.setor === 'Sudah' ? 'Sudah' : `<button onclick="tandai(${i},'setor')">Terima uang</button>`,
      t.terima === 'Sudah' ? (t.foto ? `<a href="${esc(t.foto)}" target="_blank">Sudah, lihat foto</a>` : 'Sudah') : `<button onclick="tandai(${i},'terima')">Serahkan</button>`,
      `<button onclick="cetak(${i})">Cetak</button>`]).reverse());
  tabel('#tKas', ['Pos', 'Masuk', 'Keluar', 'Saldo'],
    Object.entries(D.kas).map(([p, k]) => [p, rp(k.masuk), rp(k.keluar), rp(k.saldo)]));
  beranda();
  tabel('#tAnggota', ['Nama', 'NIK', 'Jatah Urea', 'Sisa Urea', 'Jatah NPK', 'Sisa NPK', ''],
    D.anggota.map((a, i) => [esc(a.nama), esc(a.nik), a.urea, a.sisaUrea, a.npk, a.sisaNPK, `<button onclick="ubah(${i})">Ubah</button>`]));
  const k = $('#fKelompok'); k.urea.value = D.kelompok ? D.kelompok.UREA : ''; k.npk.value = D.kelompok ? D.kelompok.NPK : '';
  const h = $('#fAtur'); h.hetUrea.value = D.config.urea; h.hetNPK.value = D.config.npk; h.tambahan.value = D.config.tambahan;
  hitung();
}
function beranda() {
  const jumlah = (x, k) => x.reduce((s, o) => s + Number(o[k]), 0);
  const belum = D.trx.filter(t => t.setor !== 'Sudah');
  const sudahTebus = new Set(D.trx.map(t => t.anggota));
  $('#kartu').innerHTML = [['Anggota', D.anggota.length], ['Belum menebus', D.anggota.filter(a => !sudahTebus.has(a.no)).length],
    ['Pembayaran masuk', rp(jumlah(D.trx.filter(t => t.setor === 'Sudah'), 'total'))], ['Belum dibayar', rp(jumlah(belum, 'total'))]]
    .map(([l, v]) => `<div>${l}<strong>${v}</strong></div>`).join('');
  $('#grafik').innerHTML = [['Urea', 'UREA', 'urea'], ['NPK', 'NPK', 'npk']].map(([l, p, j]) => {
    const total = D.kelompok ? D.kelompok[p] : jumlah(D.anggota, j), dibagi = jumlah(D.anggota, j);
    const tebus = jumlah(D.trx.filter(t => t.jenis === p), 'karung'), persen = total ? Math.round(tebus / total * 100) : 0;
    return `<div>${l}: jatah kelompok ${D.kelompok ? total : 'belum diisi'}, dibagikan ${dibagi}, ditebus ${tebus}, sisa ${total - tebus} karung (${persen}% ditebus)</div><div class="bar"><i style="width:${Math.min(persen, 100)}%"></i></div>`;
  }).join('');
  tabel('#tTindak', ['Kuitansi', 'Nama', 'Status', 'Total'], D.trx.filter(t => t.setor !== 'Sudah' || t.terima !== 'Sudah')
    .map(t => [esc(t.no), esc(t.nama), t.setor !== 'Sudah' ? 'Belum bayar' : 'Belum terima pupuk', rp(t.total)]));
}
function ubah(i) {
  const a = D.anggota[i], f = $('#fAnggota');
  f.no.value = a.no; f.nama.value = a.nama; f.nik.value = ''; f.urea.value = a.urea; f.npk.value = a.npk;
  f.scrollIntoView();
}
function hitung() {
  if (!D) return;
  const f = $('#fTebus'), n = Number(f.karung.value) || 0;
  const het = f.jenis.value === 'UREA' ? D.config.urea : D.config.npk;
  $('#total').textContent = `${n * D.config.kg} kg. Harga pupuk ${rp(n * het)} + tambahan ${rp(n * D.config.tambahan)} = ${rp(n * (het + D.config.tambahan))}`;
}
async function kirim(tombol, kerja, sukses) {
  if (tombol) tombol.disabled = true;
  pesan('Menyimpan...');
  try { const hasil = await kerja(); await muat(); pesan(sukses + (hasil ? ' ' + hasil : '')); }
  catch (e) { pesan(e.message); }
  if (tombol) tombol.disabled = false;
}
let pilihan;
function tandai(i, jenis) {
  pilihan = D.trx[i].no;
  if (jenis === 'terima') { $('#fTerima').reset(); return $('#dTerima').showModal(); }
  const no = pilihan;
  kirim(null, () => panggil('tandai', no, jenis, ''), 'Status diperbarui.');
}
// Foto diperkecil dulu agar cepat dikirim dari HP
async function kecilkan(file) {
  const g = await createImageBitmap(file), s = Math.min(1, 1280 / Math.max(g.width, g.height));
  const k = document.createElement('canvas'); k.width = g.width * s; k.height = g.height * s;
  k.getContext('2d').drawImage(g, 0, 0, k.width, k.height);
  return k.toDataURL('image/jpeg', 0.7);
}
function cetak(i) {
  const t = D.trx[i], a = D.anggota.find(x => x.no === t.anggota) || { nik: '' };
  const baris = [['No', t.no], ['Tanggal', t.tanggal], ['Nama', t.nama], ['NIK', a.nik], ['Pupuk', t.jenis],
    ['Karung', t.karung], ['Harga pupuk', rp(t.harga)], ['Tambahan kelompok', rp(t.tambahan)], ['Total', rp(t.total)],
    ['Status bayar', t.setor], ['Status terima', t.terima]];
  $('#kuitansi').innerHTML = '<h2>Bukti Bayar Pupuk Subsidi</h2><table>' +
    baris.map(([k, v]) => `<tr><td>${k}</td><td>${esc(v)}</td></tr>`).join('') +
    '</table><p style="margin-top:40px">Pembayar: ______________ &nbsp; Admin: ______________</p>';
  window.print();
}
$('#fTebus').addEventListener('input', hitung);
$('#fTebus').addEventListener('submit', e => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target)); data.tahun = D.tahun;
  kirim(e.submitter, () => panggil('simpanPenebusan', data), 'Tersimpan');
});
$('#fTerima').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, file = f.foto.files[0], bukti = f.bukti.value, no = pilihan;
  $('#dTerima').close();
  kirim(null, async () => { await panggil('tandai', no, 'terima', bukti, file ? await kecilkan(file) : ''); }, 'Serah terima dicatat.');
});
$('#bBackup').addEventListener('click', e => kirim(e.target, () => panggil('backupManual'), 'Backup dibuat:'));
$('#bPeriksa').addEventListener('click', async () => {
  try {
    const r = await panggil('periksaData', D.tahun);
    $('#backupAkhir').textContent = 'Backup terakhir: ' + r.backup;
    $('#temuan').innerHTML = (r.temuan.length ? r.temuan : ['Tidak ada masalah.']).map(t => '<li>' + esc(t) + '</li>').join('');
    pesan('Pemeriksaan selesai.');
  } catch (err) { pesan(err.message); }
});
$('#fReset').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, jenis = f.jenis.value, kata = f.konfirmasi.value;
  if (!confirm('Data akan dihapus. Lanjutkan?')) return;
  kirim(e.submitter, async () => { const n = await panggil('resetData', jenis, kata); f.reset(); return n; }, 'Reset selesai. Cadangan:');
});
$('#fKas').addEventListener('submit', e => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target));
  kirim(e.submitter, async () => { await panggil('tambahKas', data); e.target.reset(); }, 'Pengeluaran dicatat.');
});

document.querySelectorAll('nav button').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('nav button, .hal').forEach(x => x.classList.remove('aktif'));
  b.classList.add('aktif'); $('#' + b.dataset.h).classList.add('aktif'); $('#judul').textContent = b.dataset.h; scrollTo(0, 0);
}));
[['#fAnggota', 'simpanAnggota', 'Anggota disimpan.'], ['#fAtur', 'simpanPengaturan', 'Harga disimpan.']].forEach(([id, fungsi, ok]) =>
  $(id).addEventListener('submit', e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target)); data.tahun = D.tahun;
    kirim(e.submitter, () => panggil(fungsi, data), ok);
  }));
if (typeof google === 'undefined') mulai({ token: '', nama: 'Contoh' });
else {
  let s = null;
  try { s = JSON.parse(sessionStorage.getItem('sesi')); } catch (e) {}
  s ? mulai(s) : keluar();
}
</script></body></html>