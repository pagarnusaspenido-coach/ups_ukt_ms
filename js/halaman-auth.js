// Masuk dua langkah (NIK/email, lalu kata sandi), daftar akun baru, lupa sandi, ganti sandi, biodata, dan daftar ujian.
import { F, S, $, esc, toast, pesanError, kerangka, auth, db, logoUrl, pasangSandi, kekuatanSandi, pasangUnggahFoto, NIK_OK, namaRanting, rd, isi, tglPanjang } from './state.js';
import { masukDengan, tulisPeta, klaimNik, cariEmail } from './akun.js';
import { formAtletHtml, bacaFormAtlet, pasangAsuransi } from './form.js';

const { doc, getDoc, setDoc, updateDoc, serverTimestamp } = F;
export const pesanMasuk = { teks: '', err: false };
let isianAwal = '';
const EMAIL_OK = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const kepala = (sub) => `<div class="kepala"><img src="${esc(logoUrl())}" alt=""><h1>${esc(S.ujian && S.ujian.nama ? S.ujian.nama : 'Ujian ' + (S.web.namaTim || 'MS CLUB'))}</h1><p class="muted">${sub}</p></div>`;

export function halamanMasuk() {
  const info = S.ujian ? [S.ujian.tanggal ? tglPanjang(S.ujian.tanggal) : '', S.ujian.lokasi].filter(Boolean).map(esc).join(' · ') : 'Masuk atau daftar ujian';
  kerangka(`<div class="kotak"><div class="kotak-auth">${kepala(info || 'Masuk atau daftar ujian')}
    ${pesanMasuk.teks ? `<div class="${pesanMasuk.err ? 'ban err' : 'ban'}">${esc(pesanMasuk.teks)}</div>` : ''}
    <form id="f1" novalidate><label for="id">NIK atau email</label><input id="id" autocomplete="username" autocapitalize="none" placeholder="16 digit NIK atau email" value="${esc(isianAwal)}">
      <p class="muted">Sudah punya akun ${esc(S.web.namaTim)}? Pakai akun yang sama, tidak perlu daftar lagi.</p>
      <button type="submit" class="penuh">Lanjut</button></form>
    <form id="f2" hidden novalidate><p id="siapa" class="ban"></p><label for="pw">Kata sandi ${esc(S.web.namaTim)}</label><input id="pw" type="password" autocomplete="current-password">
      <button type="submit" class="penuh">Masuk</button><p class="tengah"><a href="#/lupa">Lupa kata sandi?</a> · <a href="#" id="ganti">Ganti akun</a></p></form>
    <div id="takAda" hidden><div class="ban"><b>Belum terdaftar.</b> NIK atau email ini belum ditemukan di ${esc(S.web.namaTim)}. Isi biodata untuk membuat akun.</div>
      <a class="btn penuh tengah" href="#/daftar">Isi biodata dan daftar</a><p class="tengah"><a href="#" id="paksa">Saya sudah punya akun, lanjut isi kata sandi</a></p></div>
  </div></div>`);
  pasangSandi('pw', { meter: false });
  const keSandi = (id) => { $('#f1').hidden = true; $('#takAda').hidden = true; $('#f2').hidden = false; $('#siapa').textContent = id; $('#pw').focus(); };
  $('#f1').addEventListener('submit', async (e) => {
    e.preventDefault(); const id = $('#id').value.trim(); if (!id) { toast('Isi NIK atau email.', true); return; }
    isianAwal = id; const b = $('#f1 button'); b.disabled = true;
    // Nama pengguna (admin) langsung ke kata sandi; NIK/email dicek dahulu.
    const jenis = NIK_OK(id) ? 'n' : id.includes('@') ? 'e' : ''; const ada = !jenis || await cariEmail(jenis, id);
    b.disabled = false;
    if (ada) keSandi(id); else $('#takAda').hidden = false;
  });
  $('#paksa').onclick = (e) => { e.preventDefault(); keSandi(isianAwal); };
  $('#ganti').onclick = (e) => { e.preventDefault(); $('#f2').hidden = true; $('#f1').hidden = false; $('#id').focus(); };
  $('#f2').addEventListener('submit', async (e) => {
    e.preventDefault(); const b = $('#f2 button[type=submit]'); if (!$('#pw').value) { toast('Isi kata sandi.', true); return; } b.disabled = true;
    try { await masukDengan(isianAwal, $('#pw').value); } catch (err) { toast(pesanError(err), true); b.disabled = false; }
  });
}

const persetujuan = '<label class="centang"><input type="checkbox" id="setuju"> Data di atas benar dan boleh dipakai untuk keperluan ujian. Peserta di bawah 18 tahun mendaftar dengan izin orang tua/wali.</label>';
// Menyimpan biodata dengan bentuk yang sama persis dengan MS CLUB.
async function simpanBiodata(uid, email, d, foto, { adaUser, atlet, nikLama = '' }) {
  if (!adaUser) await setDoc(doc(db, 'users', uid), { nama: d.nama, email, role: 'anggota', dibuatPada: serverTimestamp() });
  else if (S.prof && S.prof.nama !== d.nama) await updateDoc(doc(db, 'users', uid), { nama: d.nama });
  await klaimNik(db, uid, d.nik, nikLama);
  const dasar = { nama: d.nama, tglLahir: d.tglLahir, jk: d.jk, sabuk: d.sabuk, profilLengkap: true };
  if (atlet) await updateDoc(doc(db, 'anggota', uid), dasar);
  else await setDoc(doc(db, 'anggota', uid), { ...dasar, ranting: d.ranting, uid, status: 'pending', dibuatOleh: uid, dibuatPada: serverTimestamp() });
  await setDoc(doc(db, 'anggota', uid, 'pribadi', 'data'), {
    nik: d.nik, nia: d.nia, tempatLahir: d.tempatLahir, noWa: d.noWa, tinggi: d.tinggi, berat: d.berat, alamat: d.alamat, namaOrtu: d.namaOrtu, noWaOrtu: d.noWaOrtu, asuransi: d.asuransi, foto, email, diperbarui: serverTimestamp(),
  });
  await tulisPeta(db, uid, email, { nama: d.nama, nik: d.nik });
}
async function daftarkan(uid, a) {
  await setDoc(rd('peserta', uid), { nama: a.nama, ranting: a.ranting, sabuk: a.sabuk, jk: a.jk, lunas: false, nomor: 0, daftarPada: serverTimestamp() });
}

export function halamanDaftar() {
  const v = { email: isianAwal.includes('@') ? isianAwal : '', nik: NIK_OK(isianAwal) ? isianAwal : '' };
  kerangka(`<div class="kotak lebar"><div class="kotak-auth">${kepala('Daftar akun baru dan ujian')}
    <p class="muted">Biodata ini juga menjadi data Anda di ${esc(S.web.namaTim)}. Semua kolom wajib diisi kecuali NIA.</p>
    <form id="fd" novalidate>${formAtletHtml('r', v, { rantingList: S.ranting })}
      <div class="row"><div><label for="r_pw">Buat kata sandi</label><input id="r_pw" type="password" autocomplete="new-password"></div><div><label for="r_pw2">Ulangi kata sandi</label><input id="r_pw2" type="password" autocomplete="new-password"></div></div>
      ${persetujuan}<button type="submit" class="penuh">Daftar</button></form>
    <p class="tengah"><a href="#/masuk">Sudah punya akun? Masuk</a></p></div></div>`);
  pasangAsuransi('r'); pasangSandi('r_pw'); pasangSandi('r_pw2', { meter: false });
  const foto = pasangUnggahFoto('r_foto', 'r_prev', '', { maxDim: 360, maksChar: 90000 });
  $('#fd').addEventListener('submit', async (e) => {
    e.preventDefault();
    const h = bacaFormAtlet('r', { perluEmail: true, perluRanting: true, lengkapSemua: true }); if (h.error) { toast(h.error, true); return; }
    const pw = $('#r_pw').value;
    if (!foto.ambil()) { toast('Foto wajib diunggah (dipakai untuk ID card).', true); return; }
    if (!kekuatanSandi(pw).ok) { toast('Kata sandi minimal 8 karakter, berisi huruf dan angka.', true); return; }
    if (pw !== $('#r_pw2').value) { toast('Pengulangan kata sandi tidak sama.', true); return; }
    if (!$('#setuju').checked) { toast('Centang pernyataan persetujuan dahulu.', true); return; }
    const b = $('#fd button[type=submit]'); b.disabled = true; S.sibuk = true; let cred = null;
    try {
      cred = await F.createUserWithEmailAndPassword(auth, h.data.email, pw);
      // NIK dicek paling awal supaya akun ganda tidak sempat terbentuk.
      try { await klaimNik(db, cred.user.uid, h.data.nik); } catch (er) { try { await cred.user.delete(); } catch (x) { /* abaikan */ } cred = null; throw er; }
      await simpanBiodata(cred.user.uid, h.data.email, h.data, foto.ambil(), { adaUser: false });
      if (S.pid && S.ujian.pendaftaran) await daftarkan(cred.user.uid, h.data);
      S.sibuk = false; toast('Pendaftaran berhasil.'); location.hash = '#/a/profil'; await S.mulai(cred.user);
    } catch (err) {
      S.sibuk = false; toast(pesanError(err) + (String(err.code).includes('email-already') ? ' Silakan masuk dengan email itu.' : ''), true); b.disabled = false;
      if (cred) await S.mulai(cred.user); // akun sudah jadi: lanjutkan dari biodata
    }
  });
}

// Anggota lama yang biodata/tingkatannya belum lengkap.
export async function halamanLengkapi() {
  kerangka('<p class="loading">Memuat...</p>');
  const uid = S.user.uid; const a = S.atlet || {};
  const ps = S.atlet ? await getDoc(doc(db, 'anggota', uid, 'pribadi', 'data')) : null; const p = ps && ps.exists() ? ps.data() : {};
  const email = S.prof.email || S.user.email;
  $('#main').innerHTML = `<div class="kotak lebar"><div class="card"><h2>Lengkapi biodata</h2><p class="muted">Data dari ${esc(S.web.namaTim)} belum lengkap. Isi kolom yang kosong untuk mendaftar ujian.</p>
    <form id="fl" novalidate>${formAtletHtml('l', { ...p, ...a, nama: S.prof.baru ? '' : S.prof.nama, email }, { rantingList: S.ranting, kunciRanting: !!S.atlet, emailBaca: true })}${persetujuan}<button type="submit">Simpan dan lanjut</button></form></div></div>`;
  pasangAsuransi('l'); const foto = pasangUnggahFoto('l_foto', 'l_prev', p.foto || '', { maxDim: 360, maksChar: 90000 });
  $('#fl').addEventListener('submit', async (e) => {
    e.preventDefault(); const h = bacaFormAtlet('l', { perluRanting: !S.atlet, lengkapSemua: true }); if (h.error) { toast(h.error, true); return; }
    if (!foto.ambil()) { toast('Foto wajib diunggah.', true); return; } if (!$('#setuju').checked) { toast('Centang pernyataan persetujuan dahulu.', true); return; }
    const b = $('#fl button[type=submit]'); b.disabled = true;
    try { await simpanBiodata(uid, email, h.data, foto.ambil(), { adaUser: !S.prof.baru, atlet: !!S.atlet, nikLama: p.nik }); toast('Biodata tersimpan.'); await S.mulai(S.user); } catch (err) { toast(pesanError(err), true); b.disabled = false; }
  });
}

// Anggota MS CLUB cukup menekan satu tombol; datanya disalin otomatis.
export function halamanDaftarUjian() {
  const a = S.atlet, u = S.ujian;
  kerangka(`<div class="kotak"><div class="card"><h2>${esc(u.nama)}</h2><p class="muted">${[u.tanggal ? tglPanjang(u.tanggal) : '', u.lokasi].filter(Boolean).map(esc).join(' · ')}</p>
    <dl class="data"><dt>Nama</dt><dd>${esc(a.nama)}</dd><dt>Ranting</dt><dd>${esc(namaRanting(a.ranting))}</dd><dt>Tingkatan sekarang</dt><dd>${esc(a.sabuk)}</dd></dl>
    ${u.pendaftaran ? '<p class="muted">Soal dan target nilai mengikuti tingkatan ini. Setelah mendaftar, hanya admin yang bisa mengubahnya.</p><button id="df" class="penuh">Daftar ujian</button>' : '<div class="ban">Pendaftaran sudah ditutup. Hubungi panitia.</div>'}</div></div>`);
  const b = $('#df'); if (!b) return;
  b.addEventListener('click', async () => {
    b.disabled = true;
    try { await daftarkan(a.id, a); S.peserta = isi(await getDoc(rd('peserta', a.id))); toast('Anda terdaftar sebagai peserta ujian.'); location.hash = '#/a/profil'; S.rute(); } catch (e) { toast(pesanError(e), true); b.disabled = false; }
  });
}

export function halamanLupa() {
  kerangka(`<div class="kotak"><div class="kotak-auth">${kepala('Atur ulang kata sandi')}<form id="fl" novalidate><label for="le">Email atau NIK</label><input id="le" autocomplete="username" value="${esc(isianAwal)}"><button type="submit" class="penuh">Kirim tautan</button></form><div id="hasil" class="mt"></div><p class="tengah"><a href="#/masuk">Kembali ke halaman masuk</a></p></div></div>`);
  $('#fl').addEventListener('submit', async (e) => {
    e.preventDefault(); const id = $('#le').value.trim().toLowerCase(), b = $('#fl button'); if (!EMAIL_OK(id) && !NIK_OK(id)) { toast('Isi email atau NIK 16 digit.', true); return; }
    b.disabled = true;
    try {
      const em = EMAIL_OK(id) ? id : await cariEmail('n', id);
      if (!em || em.endsWith('@msclub.invalid')) { $('#hasil').innerHTML = '<div class="ban err">Akun tidak ditemukan atau tidak punya email aktif. Hubungi pelatih atau admin.</div>'; b.disabled = false; return; }
      await F.sendPasswordResetEmail(auth, em);
      $('#hasil').innerHTML = '<div class="sukses">Tautan sudah dikirim ke email akun. Periksa juga folder Spam.</div>';
    } catch (err) { toast(pesanError(err), true); b.disabled = false; }
  });
}
export function halamanGantiSandi() {
  kerangka(`<div class="kotak"><div class="kotak-auth">${kepala('Buat kata sandi baru')}<div class="ban">Akun Anda memakai kata sandi awal dari pelatih. Ganti dahulu sebelum melanjutkan.</div>
    <form id="fg" novalidate><label for="g1">Kata sandi baru</label><input id="g1" type="password" autocomplete="new-password"><label for="g2">Ulangi kata sandi baru</label><input id="g2" type="password" autocomplete="new-password"><button type="submit" class="penuh">Simpan dan lanjut</button></form></div></div>`);
  pasangSandi('g1'); pasangSandi('g2', { meter: false });
  $('#fg').addEventListener('submit', async (e) => {
    e.preventDefault(); const pw = $('#g1').value, b = $('#fg button[type=submit]');
    if (!kekuatanSandi(pw).ok) { toast('Kata sandi minimal 8 karakter, berisi huruf dan angka, dan bukan kata sandi awal.', true); return; }
    if (pw !== $('#g2').value) { toast('Pengulangan kata sandi tidak sama.', true); return; }
    b.disabled = true;
    try { await F.updatePassword(auth.currentUser, pw); await updateDoc(doc(db, 'users', S.user.uid), { wajibGantiSandi: false }); S.prof.wajibGantiSandi = false; toast('Kata sandi diperbarui.'); S.rute(); } catch (err) { toast(pesanError(err), true); b.disabled = false; }
  });
}
