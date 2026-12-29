 Sistem pupuk subsidi kelompok tani. Jalankan setup() lalu buatAkunAdmin() dari editor. 
const SHEETS = {
  Pengaturan ['Kunci', 'Nilai'],
  RDKK ['Tahun','No Anggota','NIK','Nama','Luas (Ha)','Urea MT1','Urea MT2','Urea MT3','Urea JML','NPK MT1','NPK MT2','NPK MT3','NPK JML'],
  Transaksi ['No Kuitansi','Tahun','Tanggal','No Anggota','Nama','MT','Jenis','Karung','Kg','Harga Pupuk','Tambahan','Total','Status Bayar','Tgl Bayar','Status Terima','Tgl Terima','Bukti','Foto'],
  Kas ['Tanggal','Keterangan','Pos','Keluar'],
  Jatah ['Tahun','No Anggota','Urea (karung)','NPK (karung)'],
  JatahKelompok ['Tahun','Urea (karung)','NPK (karung)'],
  Pengguna ['Username','Nama','Salt','Hash','Aktif']
};
const DEFAULTS = [['tahun',2026],['kgKarung',50],['hetUrea',90000],['hetNPK',92000],['tambahan',20000],
  ['minKarung',1],['maksKarung',5]];

function setup() {
  hanyaPemilik_();
  buatLembar_();
  siapkanFoto_();
  siapkanBackup_();
}

function buatLembar_() {
  const ss = SpreadsheetApp.getActive();
  Object.keys(SHEETS).forEach(name = {
    let sh = ss.getSheetByName(name);
    if (sh) return;                        data yang sudah ada tidak ditimpa
    sh = ss.insertSheet(name);
    sh.appendRow(SHEETS[name]);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, SHEETS[name].length).setFontWeight('bold').setBackground('#d9ead3');
    if (name === 'Pengaturan') sh.getRange(2, 1, DEFAULTS.length, 2).setValues(DEFAULTS);
    if (name === 'RDKK') {
      sh.getRange('CC').setNumberFormat('@');    NIK sebagai teks
      const nama = ['Ahmad Syarif','Baharuddin','Cahaya Ningsih','Daeng Ngalle','Erna Wati'];
      const luas = [0.5, 1, 0.75, 1.5, 0.4];
      nama.forEach((n, i) = {
        const r = i + 2, u = Math.round(luas[i]  250), p = Math.round(luas[i]  300);
        sh.getRange(r, 1, 1, 13).setValues([[2026, i + 1, '000000000000000' + (i + 1), n, luas[i],
          u, u, u, `=SUM(F${r}H${r})`, p, p, p, `=SUM(J${r}L${r})`]]);
      });
    }
  });
}

 Dijalankan oleh setup kolom Foto dan folder Drive untuk foto bukti.
function siapkanFoto_() {
  sheet_('Transaksi').getRange(1, 18, 1, 1).setValues([['Foto']]);
  const sh = sheet_('Pengaturan');
  if (!sh.getDataRange().getValues().some(r = r[0] === 'folderFoto')) {
    sh.appendRow(['folderFoto', DriveApp.createFolder('Foto Serah Terima Pupuk').getId()]);
  }
}

function simpanFoto_(data, nomor) {
  const m = ^dataimagejpeg;base64,([A-Za-z0-9+=]+)$.exec(data);
  if (!m  m[1].length  3000000) throw new Error('Foto tidak valid atau terlalu besar.');
  const id = config_().folderFoto;
  if (!id) throw new Error('Folder foto belum ada. Jalankan setup.');
  const blob = Utilities.newBlob(Utilities.base64Decode(m[1]), 'imagejpeg', nomor + '-' + Date.now() + '.jpg');
  return DriveApp.getFolderById(id).createFile(blob).getUrl();
}

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('PupukTani')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

 ---------- pembantu ----------
function sheet_(n) { return SpreadsheetApp.getActive().getSheetByName(n); }
function rows_(n) {
  if (!sheet_(n)) buatLembar_();    buat tab yang belum ada
  return sheet_(n).getDataRange().getValues().slice(1).filter(r = r[0] !== '');
}
function config_() { return Object.fromEntries(rows_('Pengaturan')); }
function tgl_(v) { return v instanceof Date  Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd')  String(v  ''); }
function hariIni_() { return tgl_(new Date()); }
function teks_(v) { const s = String(v  '').trim(); return ^[=+-@].test(s)  ' + s  s; }

 Jatah dalam karung. Anggota yang belum diisi memakai angka RDKK (kg dibagi berat karung).
function jatah_(tahun, no, baris, kg) {
  const j = rows_('Jatah').find(r = r[0] === tahun && r[1] === no);
  return j  { UREA j[2], NPK j[3] }  { UREA Math.floor(baris[8]  kg), NPK Math.floor(baris[12]  kg) };
}
function kelompok_(tahun) {
  const k = rows_('JatahKelompok').find(r = r[0] === tahun);
  return k  { UREA k[1], NPK k[2] }  null;
}
function upsert_(nama, cocok, nilai) {
  const sh = sheet_(nama), data = sh.getDataRange().getValues();
  const i = data.findIndex((r, x) = x  0 && cocok(r));
  sh.getRange(i  0  i + 1  data.length + 1, 1, 1, nilai.length).setValues([nilai]);
}

 ---------- login ----------
const LAMA_SESI = 21600;    6 jam, batas maksimal CacheService
let AKUN = null;            pengguna pada pemanggilan yang sedang berjalan

function hanyaPemilik_() {
  const aktif = Session.getActiveUser().getEmail();
  if (!aktif  aktif !== Session.getEffectiveUser().getEmail()) throw new Error('Hanya pemilik skrip yang boleh menjalankan ini.');
}
function hash_(sandi, salt) {
  const prop = PropertiesService.getScriptProperties();
  let pepper = prop.getProperty('pepper');
  if (!pepper) { pepper = Utilities.getUuid(); prop.setProperty('pepper', pepper); }
  let h = salt + sandi;
  for (let i = 0; i  1000; i++) h = Utilities.base64Encode(Utilities.computeHmacSha256Signature(h, pepper + salt));
  return 'h' + h;
}
function akun_(username) {
  const r = rows_('Pengguna').find(x = String(x[0]) === username);
  return r  { username, nama r[1], salt r[2], hash r[3], aktif r[4] === 'Ya' }  null;
}
function cekSandi_(sandi) {
  if (String(sandi  '').length  8) throw new Error('Password minimal 8 karakter.');
}
function setSandi_(username, nama, sandi, aktif) {
  const salt = Utilities.getUuid();
  upsert_('Pengguna', r = String(r[0]) === username, [username, teks_(nama), salt, hash_(sandi, salt), aktif]);
}
function buatSesi_(a) {
  const token = Utilities.getUuid() + Utilities.getUuid();
  CacheService.getScriptCache().put('S_' + token, JSON.stringify([a.username, a.salt]), LAMA_SESI);
  return token;
}
 Wajib dipanggil di awal setiap fungsi yang bisa diakses dari halaman web.
function masuk_(token) {
  const s = CacheService.getScriptCache().get('S_' + token);
  const [username, salt] = s  JSON.parse(s)  [];
  const a = s  akun_(username)  null;
  if (!a  !a.aktif  a.salt !== salt) throw new Error('Sesi berakhir. Silakan masuk lagi.');
  AKUN = a;
}

 Jalankan dari editor membuat akun 'admin', atau mereset password-nya bila lupa.
function buatAkunAdmin() {
  hanyaPemilik_();
  buatLembar_();
  const sandi = 'admin';    SEMENTARA untuk uji coba, ganti sebelum dipakai dengan data asli
  setSandi_('admin', 'Admin', sandi, 'Ya');
  CacheService.getScriptCache().remove('G_admin');    buka kunci akibat gagal login
  Logger.log('Username admin  Password awal ' + sandi + ' (segera ganti)');
}

function login(username, sandi) {
  username = String(username  '').trim().toLowerCase();
  return kunci_(() = {
    const cache = CacheService.getScriptCache(), kunciGagal = 'G_' + username.slice(0, 30);
    const gagal = Number(cache.get(kunciGagal)  0);
    if (gagal = 5) throw new Error('Terlalu banyak percobaan. Coba lagi dalam 15 menit.');
    const a = akun_(username);
    if (!a  !a.aktif  hash_(String(sandi), a.salt) !== a.hash) {
      cache.put(kunciGagal, String(gagal + 1), 900);
      throw new Error('Username atau password salah.');
    }
    cache.remove(kunciGagal);
    return { token buatSesi_(a), nama a.nama };
  });
}
function logout(token) { CacheService.getScriptCache().remove('S_' + token); }

function gantiPassword(token, lama, baru) {
  masuk_(token);
  cekSandi_(baru);
  return kunci_(() = {
    if (hash_(String(lama), AKUN.salt) !== AKUN.hash) throw new Error('Password lama salah.');
    setSandi_(AKUN.username, AKUN.nama, baru, 'Ya');
    CacheService.getScriptCache().put('S_' + token, JSON.stringify([AKUN.username, akun_(AKUN.username).salt]), LAMA_SESI);
  });
}

function daftarPengguna(token) {
  masuk_(token);  return rows_('Pengguna').map(r = ({ username String(r[0]), nama r[1], aktif r[4] }));
}

function simpanPengguna(token, f) {
  masuk_(token);  const username = String(f.username  '').trim().toLowerCase();
  if (!^[a-z][a-z0-9._]{2,29}$.test(username)) throw new Error('Username 3 sampai 30 karakter, diawali huruf.');
  if (!f.nama  !['Ya', 'Tidak'].includes(f.aktif)) throw new Error('Lengkapi data pengguna.');
  if (username === AKUN.username && f.aktif !== 'Ya') throw new Error('Akun Anda sendiri harus tetap aktif.');
  return kunci_(() = {
    const lama = akun_(username);
    if (f.sandi) {
      cekSandi_(f.sandi);
      setSandi_(username, f.nama, f.sandi, f.aktif);
      if (username === AKUN.username) throw new Error('Password diganti. Silakan masuk lagi.');
    } else {
      if (!lama) throw new Error('Password wajib diisi untuk pengguna baru.');
      upsert_('Pengguna', r = String(r[0]) === username, [username, teks_(f.nama), lama.salt, lama.hash, f.aktif]);
    }
  });
}

function kunci_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { SpreadsheetApp.flush(); lock.releaseLock(); }
}

 ---------- dipanggil dari halaman web ----------
function getData(token, tahun) {
  masuk_(token);
  return data_(tahun);
}

function data_(tahun) {
  const c = config_();
  tahun = Number(tahun  c.tahun);
  const trx = rows_('Transaksi').filter(r = r[1] === tahun).map(r = ({
    no r[0], tanggal tgl_(r[2]), anggota r[3], nama r[4], mt r[5], jenis r[6], karung r[7], kg r[8],
    harga r[9], tambahan r[10], total r[11], setor r[12], terima r[14], bukti r[16], foto r[17]  ''
  }));
  const anggota = rows_('RDKK').filter(r = r[0] === tahun).map(r = {
    const j = jatah_(tahun, r[1], r, c.kgKarung);
    const pakai = p = trx.filter(t = t.anggota === r[1] && t.jenis === p).reduce((a, t) = a + t.karung, 0);
    return { no r[1], nik String(r[2]), nama r[3],
      urea j.UREA, sisaUrea j.UREA - pakai('UREA'), npk j.NPK, sisaNPK j.NPK - pakai('NPK') };
  });
  const kas = {};
  ['Pupuk', 'Tambahan'].forEach(pos = {
    const masuk = trx.filter(t = t.setor === 'Sudah').reduce((a, t) = a + (pos === 'Pupuk'  t.harga  t.tambahan), 0);
    const keluar = rows_('Kas').filter(r = r[2] === pos && tgl_(r[0]).startsWith(String(tahun))).reduce((a, r) = a + Number(r[3]), 0);
    kas[pos] = { masuk, keluar, saldo masuk - keluar };
  });
  return { tahun, config { kg c.kgKarung, urea c.hetUrea, npk c.hetNPK, tambahan c.tambahan, min c.minKarung, maks c.maksKarung },
    kelompok kelompok_(tahun), anggota, trx, kas };
}

function simpanPenebusan(token, f) {
  masuk_(token);
  return kunci_(() = {
    const c = config_(), karung = Number(f.karung), tahun = Number(f.tahun), no = Number(f.anggota);
    if (!^d{4}-d{2}-d{2}$.test(f.tanggal)  Number(f.tanggal.slice(0, 4)) !== tahun) throw new Error('Tanggal harus di tahun ' + tahun + '.');
    if (!['UREA', 'NPK'].includes(f.jenis)  !['MT 1', 'MT 2', 'MT 3'].includes(f.mt)) throw new Error('Jenis pupuk atau musim tanam salah.');
    if (!Number.isInteger(karung)  karung  c.minKarung) throw new Error('Jumlah karung minimal ' + c.minKarung + '.');
    const a = rows_('RDKK').find(r = r[0] === tahun && r[1] === no);
    if (!a) throw new Error('Anggota tidak terdaftar di RDKK ' + tahun + '.');
    const semua = rows_('Transaksi');
    const hariItu = semua.filter(r = r[3] === no && tgl_(r[2]) === f.tanggal).reduce((s, r) = s + r[7], 0);
    if (hariItu + karung  c.maksKarung) throw new Error(`Maksimal ${c.maksKarung} karung per NIK per hari. Sudah tercatat ${hariItu}.`);
    const jumlah = x = x.filter(r = r[1] === tahun && r[6] === f.jenis).reduce((s, r) = s + r[7], 0);
    const sisa = jatah_(tahun, no, a, c.kgKarung)[f.jenis] - jumlah(semua.filter(r = r[3] === no));
    if (karung  sisa) throw new Error(`Melebihi jatah anggota. Sisa ${f.jenis} ${sisa} karung.`);
    const kel = kelompok_(tahun);
    if (kel && karung  kel[f.jenis] - jumlah(semua)) throw new Error(`Melebihi jatah kelompok. Sisa ${f.jenis} ${kel[f.jenis] - jumlah(semua)} karung.`);
    const harga = karung  (f.jenis === 'UREA'  c.hetUrea  c.hetNPK), tambahan = karung  c.tambahan;
    const nomor = 'KW-' + String(semua.length + 1).padStart(4, '0');
    sheet_('Transaksi').appendRow([nomor, tahun, f.tanggal, no, a[3], f.mt, f.jenis, karung, karung  c.kgKarung,
      harga, tambahan, harga + tambahan, 'Belum', '', 'Belum', '', '']);
    return nomor;
  });
}

function tandai(token, nomor, jenis, bukti, foto) {
  masuk_(token);
  return kunci_(() = {
    const sh = sheet_('Transaksi');
    const i = sh.getDataRange().getValues().findIndex(r = r[0] === nomor);
    if (i  1) throw new Error('Kuitansi tidak ditemukan.');
    const baris = i + 1;
    if (jenis === 'setor') {
      sh.getRange(baris, 13, 1, 2).setValues([['Sudah', hariIni_()]]);
    } else {
      if (sh.getRange(baris, 13).getValue() !== 'Sudah') throw new Error('Belum bayar, pupuk belum bisa diserahkan.');
      if (sh.getRange(baris, 15).getValue() === 'Sudah') throw new Error('Pupuk sudah diserahkan.');
      const url = foto  simpanFoto_(foto, nomor)  '';
      sh.getRange(baris, 15, 1, 4).setValues([['Sudah', hariIni_(), teks_(bukti), url]]);
    }
  });
}

function tambahKas(token, f) {
  masuk_(token);
  const jumlah = Number(f.jumlah);
  if (!(jumlah  0)  !['Pupuk', 'Tambahan'].includes(f.pos)  !f.keterangan) throw new Error('Lengkapi pos, keterangan, dan jumlah.');
  return kunci_(() = sheet_('Kas').appendRow([hariIni_(), teks_(f.keterangan), f.pos, jumlah]));
}

function simpanAnggota(token, f) {
  masuk_(token);
  const tahun = Number(f.tahun), no = Number(f.no), urea = Number(f.urea), npk = Number(f.npk);
  if (!Number.isInteger(no)  no  1  !f.nama  [urea, npk].some(x = !Number.isInteger(x)  x  0)) throw new Error('Lengkapi data anggota dengan benar.');
  if (f.nik && !^d{16}$.test(f.nik)) throw new Error('NIK harus 16 digit.');
  return kunci_(() = {
    const sh = sheet_('RDKK'), data = sh.getDataRange().getValues(), c = config_();
    const i = data.findIndex(r = r[0] === tahun && r[1] === no);
    const nik = f.nik  (i  0  data[i][2]  '');
    if (!nik) throw new Error('NIK wajib diisi untuk anggota baru.');
    if (data.some(r = r[0] === tahun && r[1] !== no && String(r[2]) === String(nik))) throw new Error('NIK sudah terdaftar.');
    const kel = kelompok_(tahun);
    [['UREA', urea], ['NPK', npk]].forEach(([p, baru]) = {
      const ditebus = rows_('Transaksi').filter(r = r[1] === tahun && r[3] === no && r[6] === p).reduce((s, r) = s + r[7], 0);
      if (baru  ditebus) throw new Error(`Jatah ${p} tidak boleh di bawah yang sudah ditebus (${ditebus} karung).`);
      const lain = data.slice(1).filter(r = r[0] === tahun && r[1] !== no).reduce((s, r) = s + jatah_(tahun, r[1], r, c.kgKarung)[p], 0);
      if (kel && lain + baru  kel[p]) throw new Error(`Total jatah ${p} anggota melebihi jatah kelompok. Tersedia ${kel[p] - lain} karung.`);
    });
    const b = i  0  i + 1  data.length + 1;
    sh.getRange(b, 3).setNumberFormat('@');
    sh.getRange(b, 1, 1, 4).setValues([[tahun, no, nik, teks_(f.nama)]]);
    upsert_('Jatah', r = r[0] === tahun && r[1] === no, [tahun, no, urea, npk]);
  });
}

function simpanJatahKelompok(token, f) {
  masuk_(token);
  const tahun = Number(f.tahun), urea = Number(f.urea), npk = Number(f.npk);
  if (f.urea === ''  f.npk === ''  [urea, npk].some(x = !Number.isInteger(x)  x  0)) throw new Error('Jatah kelompok harus angka karung 0 atau lebih.');
  return kunci_(() = {
    const kg = config_().kgKarung, anggota = rows_('RDKK').filter(r = r[0] === tahun);
    [['UREA', urea], ['NPK', npk]].forEach(([p, baru]) = {
      const dibagi = anggota.reduce((s, r) = s + jatah_(tahun, r[1], r, kg)[p], 0);
      if (baru  dibagi) throw new Error(`Jatah ${p} anggota sudah ${dibagi} karung. Kurangi dulu jatah anggota.`);
    });
    upsert_('JatahKelompok', r = r[0] === tahun, [tahun, urea, npk]);
  });
}

function simpanPengaturan(token, f) {
  masuk_(token);
  const kunci = ['hetUrea', 'hetNPK', 'tambahan'];
  if (kunci.some(k = f[k] === ''  !(Number(f[k]) = 0))) throw new Error('Harga harus angka 0 atau lebih.');
  return kunci_(() = {
    const sh = sheet_('Pengaturan'), data = sh.getDataRange().getValues();
    kunci.forEach(k = sh.getRange(data.findIndex(r = r[0] === k) + 1, 2).setValues([[Number(f[k])]]));
  });
}

 ---------- backup, perawatan, reset ----------
function siapkanBackup_() {
  const sh = sheet_('Pengaturan');
  if (!sh.getDataRange().getValues().some(r = r[0] === 'folderBackup')) {
    sh.appendRow(['folderBackup', DriveApp.createFolder('Backup PupukTani').getId()]);
  }
  ScriptApp.getProjectTriggers().filter(t = t.getHandlerFunction() === 'backupOtomatis').forEach(t = ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('backupOtomatis').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(20).create();
}

function backup_(label) {
  const id = config_().folderBackup;
  if (!id) throw new Error('Folder backup belum ada. Jalankan setup.');
  SpreadsheetApp.flush();
  const waktu = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd_HHmm');
  const nama = `Backup ${label} ${waktu}`;
  DriveApp.getFileById(SpreadsheetApp.getActive().getId()).makeCopy(nama, DriveApp.getFolderById(id));
  PropertiesService.getScriptProperties().setProperty('backupTerakhir', waktu);
  return nama;
}
function backupOtomatis(e) {
   hanya pemicu waktu ID pemicu tidak diketahui oleh browser
  if (!e  !ScriptApp.getProjectTriggers().some(t = t.getUniqueId() === e.triggerUid)) return;
  kunci_(() = backup_('mingguan'));
}
function backupManual(token) { masuk_(token); return kunci_(() = backup_('manual')); }

function periksaData(token, tahun) {
  masuk_(token);
  const d = data_(tahun), temuan = [];
  const rdkk = rows_('RDKK').filter(r = r[0] === d.tahun);
  rdkk.forEach((r, i) = {
    if (rdkk.findIndex(x = String(x[2]) === String(r[2])) !== i) temuan.push('NIK ganda pada anggota ' + r[3]);
  });
  d.anggota.forEach(a = {
    if (a.sisaUrea  0  a.sisaNPK  0) temuan.push('Penebusan melebihi jatah ' + a.nama);
  });
  d.trx.forEach(t = {
    if (!d.anggota.some(a = a.no === t.anggota)) temuan.push(t.no + ' anggota tidak ada di RDKK');
    if (t.terima === 'Sudah' && t.setor !== 'Sudah') temuan.push(t.no + ' diterima tetapi belum bayar');
    if (t.setor === 'Sudah' && t.terima !== 'Sudah') temuan.push(t.no + ' sudah bayar, pupuk belum diterima');
  });
  return { temuan, backup PropertiesService.getScriptProperties().getProperty('backupTerakhir')  'belum pernah' };
}

function resetData(token, jenis, konfirmasi) {
  masuk_(token);
  const daftar = { transaksi ['Transaksi', 'Kas'], database ['Transaksi', 'Kas', 'RDKK', 'Jatah', 'JatahKelompok'] };
  if (!daftar[jenis]) throw new Error('Pilih jenis reset.');
  if (konfirmasi !== 'HAPUS') throw new Error('Ketik HAPUS (huruf besar) untuk melanjutkan.');
  return kunci_(() = {
    const nama = backup_('sebelum-reset');      bila backup gagal, tidak ada yang dihapus
    daftar[jenis].forEach(n = {
      const sh = sheet_(n), akhir = sh.getLastRow();
      if (akhir  1) sh.getRange(2, 1, akhir - 1, sh.getLastColumn()).clearContent();
    });
    return nama;
  });
}