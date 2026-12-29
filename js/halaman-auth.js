// Masuk (nama, NIK, atau email), pendaftaran peserta, lupa dan ganti kata sandi.
import { F, S, $, esc, toast, pesanError, kerangka, auth, db, logoUrl, pasangSandi, kekuatanSandi, NIK_OK, namaRanting, rd, tglPanjang, gambarAman, optSabukKini, galatHtml, modal, TINGKATAN, PEMULA } from './state.js';
import { masukDengan, cariEmail, daftarMandiri, SANDI_PESERTA } from './akun.js';
import { bioHtml, pasangBio, bacaBio, simpanPeserta } from './bio.js';

const { doc, getDoc, updateDoc, serverTimestamp } = F;
export const pesanMasuk = { teks: '', err: false };
let isianAwal = '';
const kepala = (sub) => `<div class="kepala"><img src="${esc(logoUrl())}" alt=""><h1>${esc(S.ujian && S.ujian.nama ? S.ujian.nama : 'Ujian ' + (S.web.namaTim || 'MS CLUB'))}</h1><p class="muted">${sub}</p></div>`;
const persetujuan = '<label class="centang"><input type="checkbox" id="setuju"> Data ini benar dan boleh dipakai untuk keperluan ujian. Peserta di bawah 18 tahun mendaftar dengan izin orang tua/wali.</label>';

export function halamanMasuk() {
  const info = S.ujian ? [S.ujian.tanggal ? tglPanjang(S.ujian.tanggal) : '', S.ujian.lokasi].filter(Boolean).map(esc).join(' · ') : '';
  kerangka(`<div class="kotak"><div class="kotak-auth">${kepala(info || 'Masuk atau daftar ujian')}
    ${pesanMasuk.teks ? `<div class="ban ${pesanMasuk.err ? 'err' : ''}">${esc(pesanMasuk.teks)}</div>` : ''}
    <form id="fm" novalidate><label for="id">Nama, NIK, atau email</label><input id="id" autocomplete="username" autocapitalize="none" value="${esc(isianAwal)}">
      <label for="pw">Kata sandi</label><input id="pw" type="password" autocomplete="current-password"><button type="submit" class="penuh">Masuk</button></form>
    <p class="muted">Anggota ${esc(S.web.namaTim)}: pakai akun dan kata sandi ${esc(S.web.namaTim)}. Peserta yang didaftarkan panitia: pakai nama lengkap dan kata sandi dari panitia.</p>
    <p class="tengah"><a href="#/lupa">Lupa kata sandi?</a></p><hr><p class="tengah">Belum punya akun ${esc(S.web.namaTim)} dan belum didaftarkan?</p><a class="btn alt penuh" href="#/daftar">Daftar sebagai peserta</a></div></div>`);
  pasangSandi('pw', { meter: false });
  $('#fm').addEventListener('submit', async (e) => {
    e.preventDefault(); const id = $('#id').value.trim(), pw = $('#pw').value, b = $('#fm button[type=submit]'); if (!id || !pw) { toast('Isi nama dan kata sandi.', true); return; }
    isianAwal = id; b.disabled = true; try { await masukDengan(id, pw); } catch (err) { toast(pesanError(err), true); b.disabled = false; }
  });
}

// Peserta tanpa akun MS CLUB. Akunnya role "peserta" dan tidak bisa dipakai di MS CLUB.
export function halamanDaftar() {
  const sudahMasuk = !!S.user;
  if (!S.ujian || !S.ujian.pendaftaran) { kerangka(`<div class="kotak"><div class="card"><h2>Pendaftaran belum dibuka</h2><p>Hubungi panitia untuk informasi jadwal pendaftaran.</p><a class="btn alt" href="#/${sudahMasuk ? 'keluar' : 'masuk'}">${sudahMasuk ? 'Keluar' : 'Kembali'}</a></div></div>`); return; }
  kerangka(`<div class="kotak lebar"><div class="kotak-auth">${kepala('Pendaftaran peserta')}${sudahMasuk ? '' : `<div class="ban">Sudah punya akun ${esc(S.web.namaTim)}? <a href="#/masuk">Masuk dengan akun itu</a>, biodata Anda terisi otomatis.</div>`}
    <form id="fd" novalidate>${bioHtml({ nama: sudahMasuk ? S.prof.nama : '' })}${persetujuan}<button type="submit" class="penuh">Daftar ujian</button></form></div></div>`);
  const f = pasangBio();
  $('#fd').addEventListener('submit', async (e) => {
    e.preventDefault(); const b = $('#fd button[type=submit]'); let cred = null;
    try {
      const d = bacaBio(f.foto(), 'penuh'); if (!$('#setuju').checked) throw new Error('Centang pernyataan persetujuan dahulu.'); b.disabled = true; S.sibuk = true;
      let user = S.user, login = '';
      if (!user) { ({ cred, login } = await daftarMandiri(d.nama)); user = cred.user; }
      await simpanPeserta(user.uid, { nama: d.nama, ranting: d.ranting, sabuk: d.sabuk, naikKe: d.naikKe, lunas: false, nomor: 0, daftarPada: serverTimestamp(), asal: 'mandiri', ...(login ? { login } : {}) }, d, f.foto(), { baru: true });
      S.sibuk = false; location.hash = '#/a/profil'; await S.mulai(user);
      if (login) { const m = modal(`<h3>Pendaftaran berhasil</h3><p>Catat akun ini untuk masuk lagi:</p><dl class="data"><dt>Nama</dt><dd>${esc(login)}</dd><dt>Kata sandi</dt><dd>${SANDI_PESERTA}</dd></dl><button type="button" id="ok">Sudah saya catat</button>`, { lebar: 420 }); $('#ok', m.kotak).onclick = m.tutup; }
    } catch (err) { S.sibuk = false; toast(pesanError(err), true); b.disabled = false; if (cred) await S.mulai(cred.user); }
  });
}

// Anggota MS CLUB: biodata, sabuk, dan "naik ke" terisi otomatis, tinggal menekan Daftar. Yang diminta hanya data yang memang kosong di MS CLUB.
const tingkatBerikut = (sabuk) => { const i = TINGKATAN.indexOf(sabuk); return !sabuk ? '' : i < 0 ? TINGKATAN[0] : TINGKATAN[Math.min(i + 1, TINGKATAN.length - 1)]; };
export async function halamanDaftarUjian() {
  kerangka('<p class="loading">Memuat...</p>');
  try {
    const a = S.atlet, u = S.ujian, ps = await getDoc(doc(db, 'anggota', a.id, 'pribadi', 'data')), p = ps.exists() ? ps.data() : {}, lama = S.peserta;
    const d = { nama: a.nama, tempatLahir: p.tempatLahir || '', tglLahir: a.tglLahir || '', noWa: p.noWa || '', alamat: p.alamat || '', ranting: a.ranting, sabuk: (lama && lama.sabuk) || a.sabuk || '' }, asal = d.sabuk;
    if (!lama && !u.pendaftaran) { $('#main').innerHTML = '<div class="kotak"><div class="card"><h2>Pendaftaran sudah ditutup</h2><p>Hubungi panitia bila Anda belum terdaftar.</p></div></div>'; return; }
    const isian = (k, l, x = '') => (d[k] ? '' : `<label for="t_${k}">${l}</label><input id="t_${k}" ${x}>`);
    $('#main').innerHTML = `<div class="kotak lebar"><div class="card"><h2>${esc(u.nama)}</h2><p class="muted">${[u.tanggal ? tglPanjang(u.tanggal) : '', u.lokasi].filter(Boolean).map(esc).join(' · ')}</p>
      <div class="profil">${gambarAman(p.foto) ? `<img class="foto" src="${gambarAman(p.foto)}" alt="Foto ${esc(a.nama)}">` : ''}<dl class="data"><dt>Nama</dt><dd>${esc(d.nama)}</dd><dt>Lahir</dt><dd>${esc([d.tempatLahir, d.tglLahir ? tglPanjang(d.tglLahir) : ''].filter(Boolean).join(', ') || '-')}</dd><dt>WhatsApp</dt><dd>${esc(d.noWa || '-')}</dd><dt>Alamat</dt><dd>${esc(d.alamat || '-')}</dd><dt>Ranting</dt><dd>${esc(namaRanting(d.ranting))}</dd><dt>Sabuk sekarang</dt><dd id="d_sabuk"></dd><dt>Naik ke</dt><dd id="d_naik"></dd></dl></div>
      <form id="fu" novalidate>${isian('tempatLahir', 'Tempat lahir', 'maxlength="60"')}${isian('tglLahir', 'Tanggal lahir', 'type="date"')}${isian('noWa', 'No. WhatsApp', 'inputmode="tel" maxlength="20"')}${isian('alamat', 'Alamat', 'maxlength="200"')}
        ${asal ? '' : `<label for="t_sabuk">Sabuk sekarang</label><select id="t_sabuk"><option value="">-- pilih --</option>${optSabukKini()}</select>`}
        ${!lama && asal === 'Dasar' ? '<label class="centang"><input type="checkbox" id="t_pemula"> Saya belum punya sabuk (ikut ujian pengambilan sabuk Dasar)</label>' : ''}
        <button type="submit" class="penuh">${lama ? 'Simpan' : 'Daftar ujian'}</button></form>${lama ? '' : '<p class="muted">Nama Anda baru masuk daftar peserta setelah tombol ini ditekan. Bila data di atas keliru, hubungi panitia.</p><p class="tengah"><a href="#/keluar">Tidak ikut, keluar</a></p>'}</div></div>`;
    const tampil = () => { $('#d_sabuk').textContent = d.sabuk === PEMULA ? 'Pemula (belum bersabuk)' : d.sabuk || '-'; $('#d_naik').textContent = tingkatBerikut(d.sabuk) || '-'; }; tampil();
    if ($('#t_sabuk')) $('#t_sabuk').onchange = () => { d.sabuk = $('#t_sabuk').value; tampil(); };
    if ($('#t_pemula')) $('#t_pemula').onchange = () => { d.sabuk = $('#t_pemula').checked ? PEMULA : asal; tampil(); };
    $('#fu').addEventListener('submit', async (e) => {
      e.preventDefault(); const b = $('#fu button');
      ['tempatLahir', 'tglLahir', 'noWa', 'alamat'].forEach((k) => { const el = $('#t_' + k); if (el) d[k] = el.value.trim(); });
      if (!d.sabuk) { toast('Pilih sabuk sekarang dahulu.', true); return; } if (!d.tempatLahir || !d.tglLahir) { toast('Tempat dan tanggal lahir wajib diisi.', true); return; } b.disabled = true;
      try {
        const naikKe = tingkatBerikut(d.sabuk);
        await simpanPeserta(a.id, lama ? { naikKe } : { nama: a.nama, ranting: a.ranting, sabuk: d.sabuk, naikKe, lunas: false, nomor: 0, daftarPada: serverTimestamp(), asal: 'ms' }, d, gambarAman(p.foto), { baru: !lama });
        toast('Anda terdaftar sebagai peserta ujian.'); location.hash = '#/a/profil'; await S.mulai(S.user);
      } catch (er) { toast(pesanError(er), true); b.disabled = false; }
    });
  } catch (e) { $('#main').innerHTML = galatHtml(e); }
}

export function halamanLupa() {
  kerangka(`<div class="kotak"><div class="kotak-auth">${kepala('Lupa kata sandi')}<div class="ban">Peserta yang masuk dengan nama: minta panitia mengatur ulang akun Anda.</div><form id="fl" novalidate><label for="le">Anggota ${esc(S.web.namaTim)}: isi email atau NIK</label><input id="le" autocomplete="username"><button type="submit" class="penuh">Kirim tautan</button></form><div id="hasil" class="mt"></div><p class="tengah"><a href="#/masuk">Kembali ke halaman masuk</a></p></div></div>`);
  $('#fl').addEventListener('submit', async (e) => {
    e.preventDefault(); const id = $('#le').value.trim().toLowerCase(), b = $('#fl button'), em1 = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(id); if (!em1 && !NIK_OK(id)) { toast('Isi email atau NIK 16 digit.', true); return; }
    b.disabled = true;
    try {
      const em = em1 ? id : await cariEmail('n', id);
      if (!em || em.endsWith('.invalid')) { $('#hasil').innerHTML = '<div class="ban err">Akun tidak ditemukan atau tidak punya email aktif. Hubungi pelatih atau admin.</div>'; b.disabled = false; return; }
      await F.sendPasswordResetEmail(auth, em); $('#hasil').innerHTML = '<div class="sukses">Tautan sudah dikirim ke email akun. Periksa juga folder Spam.</div>';
    } catch (err) { toast(pesanError(err), true); b.disabled = false; }
  });
}
const isianSandi = '<label for="g1">Kata sandi baru</label><input id="g1" type="password" autocomplete="new-password"><label for="g2">Ulangi kata sandi baru</label><input id="g2" type="password" autocomplete="new-password">';
async function simpanSandi() {
  const pw = $('#g1').value; if (!kekuatanSandi(pw).ok) throw new Error('Kata sandi minimal 8 karakter, berisi huruf dan angka, dan bukan kata sandi awal.'); if (pw !== $('#g2').value) throw new Error('Pengulangan kata sandi tidak sama.');
  await F.updatePassword(auth.currentUser, pw);
}
export function dialogSandi() {
  const m = modal(`<h3>Ganti kata sandi</h3><form id="fs" novalidate>${isianSandi}<div class="aksi"><button type="submit">Simpan</button><button type="button" class="alt" id="gb">Batal</button></div></form>`, { lebar: 420 }); pasangSandi('g1'); pasangSandi('g2', { meter: false });
  $('#gb', m.kotak).onclick = m.tutup; $('#fs', m.kotak).onsubmit = async (e) => { e.preventDefault(); try { await simpanSandi(); m.tutup(); toast('Kata sandi diganti.'); } catch (er) { toast(pesanError(er), true); } };
}
export function halamanGantiSandi() {
  kerangka(`<div class="kotak"><div class="kotak-auth">${kepala('Buat kata sandi baru')}<div class="ban">Akun MS CLUB Anda memakai kata sandi awal dari pelatih. Ganti dahulu sebelum melanjutkan.</div><form id="fg" novalidate>${isianSandi}<button type="submit" class="penuh">Simpan dan lanjut</button></form></div></div>`); pasangSandi('g1'); pasangSandi('g2', { meter: false });
  $('#fg').onsubmit = async (e) => { e.preventDefault(); try { await simpanSandi(); await updateDoc(doc(db, 'users', S.user.uid), { wajibGantiSandi: false }); S.prof.wajibGantiSandi = false; toast('Kata sandi diperbarui.'); S.rute(); } catch (er) { toast(pesanError(er), true); } };
}
