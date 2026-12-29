/**
 * Jatah 2026 dalam karung. Jalankan isiJatahTulisan() setelah imporRDKK2026().
 * Sumber: tulisan tangan. Kolom pertama = Urea, kolom kedua = NPK. Angka kg RDKK tidak dipakai.
 * Kolom: No anggota, Nama, Urea, NPK.
 * PERLU DICEK: NPK No 27 (tidak terbaca jelas, diisi 3) dan No 28 (terbaca 1).
 */
function isiJatahTulisan() {
  const DATA = [
  [1, "Abd. Gani", 2, 2],
  [2, "Abdullah Suci", 2, 2],
  [3, "Ali Agus", 4, 4],
  [4, "Amir.DM", 4, 4],
  [5, "Ansa", 5, 5],
  [6, "Arman Tompo", 2, 2],
  [7, "Armin", 6, 6],
  [8, "Ashar", 1, 1],
  [9, "Bacce", 2, 2],
  [10, "Basri", 5, 5],
  [11, "Erwin", 3, 3],
  [12, "Hania", 1, 1],
  [13, "Ismail Bin Saju", 5, 5],
  [14, "Juma'", 1, 1],
  [15, "Mattula", 3, 3],
  [16, "Mudatsir", 4, 4],
  [17, "Muh. Ansar", 1, 1],
  [18, "Namiruddin", 2, 2],
  [19, "Nembong", 1, 1],
  [20, "Nuralam", 3, 3],
  [21, "Nur Idayanti", 5, 5],
  [22, "Nursyamsul", 3, 3],
  [23, "Rostina", 1, 1],
  [24, "Rusling", 5, 5],
  [25, "Syahrir", 2, 2],
  [26, "Syahruddin", 5, 5],
  [27, "Syamsuddin Satjan", 5, 3],
  [28, "Tahniar Syah", 3, 1],
  [29, "Upardi", 4, 4],
  [30, "Zaenal Abidin", 2, 2]
  ];
  hanyaPemilik_();
  buatLembar_();
  kunci_(() => {
    const rdkk = rows_('RDKK').filter(r => r[0] === 2026), trx = rows_('Transaksi').filter(r => r[1] === 2026);
    DATA.forEach(([no, nama, urea, npk]) => {
      const a = rdkk.find(r => r[1] === no);
      if (!a || String(a[3]).replace(/^'/, '') !== nama) throw new Error('No ' + no + ' bukan ' + nama + '. Jalankan imporRDKK2026() dulu.');
      [['UREA', urea], ['NPK', npk]].forEach(([p, jatah]) => {
        const ditebus = trx.filter(r => r[3] === no && r[6] === p).reduce((s, r) => s + r[7], 0);
        if (ditebus > jatah) throw new Error(nama + ': ' + p + ' sudah ditebus ' + ditebus + ' karung, jatah baru ' + jatah + '.');
      });
    });
    DATA.forEach(([no, , urea, npk]) => upsert_('Jatah', r => r[0] === 2026 && r[1] === no, [2026, no, urea, npk]));
    upsert_('JatahKelompok', r => r[0] === 2026, [2026, 92, 92]);
  });
  Logger.log('Jatah 2026 diisi: Urea 92 karung, NPK 88 karung.');
}