// Admin: pengaturan ujian, dibagi per submenu.
import { F, S, $, $$, esc, toast, pesanError, kerangka, judul, db, rd, muatUjian, KOMPONEN, FISIK, TEKNIK, SENI, TINGKATAN, UJIAN_BAWAAN, tanya, kompresGambar, gambarAman, unduhTeks, urutNama, modal } from './state.js';
import { mulaiPantau, sinkronJam } from './admin-tes.js';
import { mulaiSabuk } from './sabuk-ms.js';
import { muatSertifikat } from './sertifikat.js';
import { muatKartu, gambarKartu, templatContoh, bacaTemplat, UKURAN_KARTU, desainSama, latarKartu, tataSekarang, dataKartu, jumlahLogo } from './idcard.js';
import { bagianPosisi, unduhPanduan } from './tata.js';
import { aturSertifikat } from './admin-sertifikat.js';
import { buatAkunPanitia, loginRef } from './akun.js';

const { doc, collection, getDocs, setDoc, updateDoc, serverTimestamp, query, where, writeBatch } = F;
const SUB = [['', 'Pengaturan'], ['fisik', 'Fisik'], ['teknik', 'Teknik'], ['seni', 'Seni'], ['tulis', 'Tes tulis'], ['kraepelin', 'Kraepelin'], ['kartu', 'ID card'], ['sertifikat', 'Sertifikat'], ['panitia', 'Panitia dan penguji']];
async function aktifkan(pid) { await setDoc(doc(db, 'ujian_pengaturan', 'aktif'), { pid }); await muatUjian(pid); await sinkronJam(); mulaiPantau(); mulaiSabuk(); }
const num = (id, t, v, min, max, ket = '') => `<div><label for="${id}">${t}</label><input id="${id}" type="number" min="${min}" max="${max}" step="any" value="${v}">${ket ? `<span class="muted">${ket}</span>` : ''}</div>`;
async function simpan(data) { await updateDoc(doc(db, 'ujian', S.pid), data); await muatUjian(); toast('Pengaturan tersimpan.'); }
// Pasang tombol simpan dengan penanganan galat yang sama.
const saat = (id, f) => $(id).addEventListener('submit', async (e) => { e.preventDefault(); const b = $(`${id} button[type=submit]`); b.disabled = true; try { await f(); } catch (er) { toast(pesanError(er), true); } b.disabled = false; });

// Tabel target per tingkatan (fisik, teknik, seni, tulis, Kraepelin).
const tabelTarget = (kolom, nilai) => `<div class="gulir"><table class="tabel-tes"><thead><tr><th>Naik ke</th>${kolom.map(([, n]) => `<th>${n}</th>`).join('')}</tr></thead><tbody>${TINGKATAN.map((t) => `<tr><td class="nm">${t}</td>${kolom.map(([k, n]) => `<td><input type="number" min="1" max="10000" data-s="${t}" data-k="${k}" value="${nilai[t][k] ?? ''}" aria-label="${n} ${t}"></td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
function bacaTarget() { const h = {}; $$('[data-s]').forEach((i) => { const v = Number(i.value); if (!(v > 0 && v <= 10000)) { i.focus(); throw new Error('Semua target harus lebih dari 0.'); } (h[i.dataset.s] = h[i.dataset.s] || {})[i.dataset.k] = v; }); return h; }

export async function adminAtur(bagian = '') {
  if (!S.pid) bagian = ''; const isi = { '': umum, fisik, teknik, seni, tulis, kraepelin, kartu, sertifikat: aturSertifikat, panitia }[bagian] ? bagian : '';
  kerangka(`${judul('Pengaturan', S.ujian ? esc(S.ujian.nama) : '')}${S.pid ? `<div class="tab">${SUB.map(([k, n]) => `<a href="#/admin/atur${k ? '/' + k : ''}" class="${k === isi ? 'on' : ''}">${n}</a>`).join('')}</div>` : ''}<div id="isi"></div>`, 'admin/atur');
  await { '': umum, fisik, teknik, seni, tulis, kraepelin, kartu, sertifikat: aturSertifikat, panitia }[isi]();
}
const halamanTarget = (kunci, kolom, ket) => () => { $('#isi').innerHTML = `<form id="fa" class="card"><p>${ket}</p>${tabelTarget(kolom, S.ujian[kunci])}<button type="submit">Simpan target</button></form>`; saat('#fa', () => { const t = bacaTarget(); if (kunci === 'targetSeni' && Object.values(t).some((x) => x.tunggal > 14 || x.paket > 9)) throw new Error('Target seni tunggal paling banyak 14, jurus paket 9.'); return simpan({ [kunci]: t }); }); };
const fisik = halamanTarget('target', FISIK, 'Jumlah yang bernilai 100, menurut tingkatan "naik ke" peserta. Hasil di bawah target dinilai sebanding, misalnya 15 dari target 20 bernilai 75.');
const teknik = halamanTarget('targetTeknik', TEKNIK, 'Jumlah teknik yang harus bisa disebutkan dan diperagakan dengan benar untuk nilai 100, menurut tingkatan "naik ke" peserta.');
const seni = halamanTarget('targetSeni', SENI, 'Jumlah jurus yang harus benar untuk nilai 100. Baris yang dipakai adalah tingkatan "naik ke" peserta. Seni tunggal paling banyak 14 jurus, jurus paket 9 jurus.');
const tulis = () => {
  $('#isi').innerHTML = `<form id="fa" class="card"><p>Jumlah jawaban benar untuk nilai 100. Bila soal di sesi lebih sedikit dari target, yang dipakai jumlah soalnya.</p>${tabelTarget([['benar', 'Target jawaban benar']], S.ujian.targetTulis)}<div class="row">${num('bk', 'Batas keluar dari halaman tes (kali)', S.ujian.batasKeluar, 1, 10, 'Berlaku untuk tes tulis dan Kraepelin')}</div><button type="submit">Simpan target</button></form>`;
  saat('#fa', () => { const b = Number($('#bk').value); if (!Number.isInteger(b) || b < 1 || b > 10) throw new Error('Batas keluar 1 sampai 10 kali.'); return simpan({ targetTulis: bacaTarget(), batasKeluar: b }); });
};
const kraepelin = () => {
  const k = S.ujian.krp; $('#isi').innerHTML = `${S.ujian.krpAktif ? '' : '<div class="ban">Tes Kraepelin sedang tidak dipakai. Aktifkan lewat centang di submenu Pengaturan.</div>'}<form id="fa"><div class="card"><h2>Aturan</h2><div class="row">${num('lj', 'Jumlah lajur', k.lajur, 1, 60)}${num('dl', 'Detik per lajur', k.detik, 5, 120)}${num('pl', 'Target benar per lajur', k.perLajur, 1, 100)}</div><p id="tot"></p><p class="muted">Kategori SK sampai SB dihitung dari persen jawaban benar terhadap jumlah itu.</p></div>
    <div class="card"><h2>Batas lulus per tingkatan</h2><p>Jumlah jawaban benar minimal supaya dinyatakan lulus Kraepelin. Hasilnya tidak memengaruhi nilai akhir.</p>${tabelTarget([['benar', 'Minimal benar']], S.ujian.targetKrp)}<button type="submit">Simpan aturan</button></div></form>`;
  const t = () => { $('#tot').innerHTML = `Target penuh <b>${$('#lj').value * $('#pl').value} jawaban benar</b> dalam ${Math.round($('#lj').value * $('#dl').value / 6) / 10} menit.`; }; ['lj', 'dl', 'pl'].forEach((i) => { $('#' + i).oninput = t; }); t();
  saat('#fa', () => { const n = (i) => Number($('#' + i).value), h = { lajur: n('lj'), detik: n('dl'), perLajur: n('pl') }; if (Object.values(h).some((x) => !Number.isInteger(x) || x < 1) || h.lajur > 60 || h.detik < 5 || h.detik > 120) throw new Error('Jumlah lajur 1 sampai 60, detik 5 sampai 120, target berupa angka bulat.'); const tg = bacaTarget(); if (Object.values(tg).some((x) => x.benar > h.lajur * h.perLajur)) throw new Error(`Batas lulus tidak boleh lebih dari target penuh (${h.lajur * h.perLajur}).`); return simpan({ krp: h, targetKrp: tg }); });
};

async function umum() {
  const u = S.ujian; let semua = []; try { semua = (await getDocs(collection(db, 'ujian'))).docs.map((d) => ({ id: d.id, ...d.data() })).sort(urutNama); } catch (e) { toast(pesanError(e), true); }
  if (!$('#isi')) return; const cen = (id, n, t) => `<label class="centang"><input type="checkbox" id="${id}" ${n ? 'checked' : ''}> ${t}</label>`;
  $('#isi').innerHTML = `${u ? `<form id="fa"><div class="card"><h2>Ujian yang aktif</h2><div class="row"><div><label for="nm">Nama ujian</label><input id="nm" maxlength="80" value="${esc(u.nama)}"></div><div><label for="tgu">Tanggal</label><input id="tgu" type="date" value="${esc(u.tanggal)}"></div><div><label for="lk">Lokasi</label><input id="lk" maxlength="100" value="${esc(u.lokasi)}"></div></div>
      ${cen('pd', u.pendaftaran, 'Pendaftaran dibuka')}${cen('lr', u.lariAktif, 'Pakai tes lari (jarak dalam meter)')}${cen('kp', u.krpAktif, 'Pakai tes Kraepelin (hasil terpisah, tidak masuk nilai akhir)')}</div>
    <div class="card"><h2>Bobot nilai</h2><p>Bila kelimanya sama, nilai akhir adalah rata-rata biasa. Isi 0 untuk ujian yang tidak dipakai.</p><div class="row">${KOMPONEN.map(([k, n]) => num('b_' + k, n, u.bobot[k], 0, 100)).join('')}</div><button type="submit">Simpan pengaturan</button></div></form>` : '<div class="ban">Belum ada ujian. Buat ujian pertama supaya pendaftaran bisa dibuka.</div>'}
    <div class="card"><h2>${u ? 'Buat ujian baru' : 'Buat ujian pertama'}</h2><p class="muted">Peserta, nilai, dan keuangan setiap ujian tersimpan terpisah. Bank soal dipakai bersama, pengaturan disalin dari ujian yang aktif.</p><form id="fb" class="baris"><input id="nb" maxlength="80" placeholder="Contoh: Ujian Sabuk Januari 2027" aria-label="Nama ujian baru"><button>Buat ujian</button></form>
      ${semua.length > 1 ? `<h3 class="mt">Semua ujian</h3>${semua.map((x) => `<div class="baris butir"><b>${esc(x.nama)}</b>${x.id === S.pid ? '<span class="pill pill-hijau">Aktif</span>' : `<button class="kecil alt" data-ak="${esc(x.id)}">Aktifkan</button>`}</div>`).join('')}` : ''}</div>`;
  if (u) saat('#fa', async () => {
    const bobot = Object.fromEntries(KOMPONEN.map(([k]) => [k, Number($('#b_' + k).value)])); if (Object.values(bobot).some((x) => !(x >= 0)) || !Object.values(bobot).some((x) => x > 0)) throw new Error('Isi minimal satu bobot lebih dari 0.'); if (!$('#nm').value.trim()) throw new Error('Nama ujian wajib diisi.');
    await simpan({ nama: $('#nm').value.trim(), tanggal: $('#tgu').value, lokasi: $('#lk').value.trim(), pendaftaran: $('#pd').checked, lariAktif: $('#lr').checked, krpAktif: $('#kp').checked, bobot }); adminAtur();
  });
  $('#fb').addEventListener('submit', async (e) => {
    e.preventDefault(); const nama = $('#nb').value.trim(); if (!nama) { toast('Isi nama ujian.', true); return; }
    if (u && !await tanya(`<h3>Buat dan aktifkan "${esc(nama)}"?</h3><p>Peserta perlu didaftarkan lagi untuk ujian ini. Data ${esc(u.nama)} tetap tersimpan.</p>`, 'Buat ujian')) return;
    try {
      const r = doc(collection(db, 'ujian')), k = u ? await muatKartu() : null, sf = u ? await muatSertifikat() : null; await setDoc(r, { ...UJIAN_BAWAAN, ...(u || {}), nama, tanggal: '', pendaftaran: true, nomorAkhir: 0, dibuatPada: serverTimestamp() }); if (sf) await setDoc(doc(db, 'ujian', r.id, 'kartu', 'sertifikat'), sf); if (k) await setDoc(doc(db, 'ujian', r.id, 'kartu', 'desain'), k);
      await aktifkan(r.id); toast('Ujian dibuat. Lengkapi tanggal dan lokasinya.'); adminAtur();
    } catch (er) { toast(pesanError(er), true); }
  });
  $$('[data-ak]').forEach((b) => { b.onclick = async () => { try { await aktifkan(b.dataset.ak); toast('Ujian aktif diganti.'); adminAtur(); } catch (er) { toast(pesanError(er), true); } }; });
}

// ---------- ID card ----------
async function kartu() {
  let k; try { k = await muatKartu(); } catch (e) { toast(pesanError(e), true); return; } if (!$('#isi')) return;
  $('#isi').innerHTML = `<div class="grid g2"><form id="fa" class="card"><h2>Logo</h2><label class="centang"><input type="checkbox" id="lm" ${k.logoMs ? 'checked' : ''}> Tampilkan logo ${esc(S.web.namaTim)}</label><p class="muted">Paling banyak 3 logo di kartu, termasuk logo ${esc(S.web.namaTim)}.</p><div id="dl" class="aksi"></div><label for="lf">Tambah logo lain (PNG/JPG)</label><input id="lf" type="file" accept="image/png,image/jpeg">
      <h2 class="mt">Desain</h2><p id="ds"></p><label for="tf">Unggah desain (SVG, PNG, atau JPG)</label><input id="tf" type="file" accept=".svg,image/svg+xml,image/png,image/jpeg"><label class="centang" id="tpw"><input type="checkbox" id="tp" ${k.teksPutih === false ? '' : 'checked'}> Judul di bagian atas berwarna putih</label><button type="button" class="alt" id="bw">Pakai desain bawaan</button><hr><button type="submit">Simpan desain</button></form>
    <div class="card tengah"><h2>Pratinjau</h2><div id="pv" class="kartu-pv"></div></div></div>
    <div class="card" id="ps"></div>
    <div class="card"><h2>Contoh untuk desainer</h2><div class="aksi"><button type="button" class="alt" id="cs">Unduh contoh SVG</button><button type="button" class="alt" id="cp">Unduh panduan PNG</button></div>
      <p><b>SVG</b> (CorelDRAW, Illustrator, Figma, Inkscape): tempat setiap isian bebas dipindah. Pertahankan dua hal ini:</p><ul><li>Kotak dengan nama objek <code>FOTO</code>, <code>LOGO1</code>, <code>LOGO2</code>, <code>LOGO3</code>. Sistem mengganti kotaknya dengan foto dan logo. Tulisan FOTO dan LOGO di atas kotak hilang sendiri.</li><li>Tulisan <code>{{NAMA}}</code>, <code>{{NOMOR}}</code>, <code>{{RANTING}}</code>, <code>{{SABUK}}</code>, <code>{{NAIK_KE}}</code>, <code>{{UJIAN}}</code>, <code>{{TANGGAL}}</code>, <code>{{LOKASI}}</code>. Jangan diubah menjadi kurva/outline.</li></ul>
      <p><b>PNG/JPG</b> (Canva, Photoshop): buat gambar latar 1063 x 1535 piksel (9 x 13 cm) tanpa foto dan tulisan yang berubah. Setelah diunggah, atur letak foto, logo, dan tulisannya di bagian Atur posisi. Yang sudah ada di gambar bisa disembunyikan.</p></div>`;
  const contoh = { nama: 'Nama Lengkap Peserta', nomor: 1, ranting: (S.ranting[0] || {}).id || 'Nama Ranting', sabuk: 'Dasar', naikKe: 'Putih' };
  let urut = 0; const gambar = async () => {
    const u = ++urut, mx = k.logoMs ? 2 : 3; if (k.logo.length > mx) k.logo = k.logo.slice(0, mx); $('#dl').innerHTML = k.logo.map((l, i) => `<span class="logo-kecil"><img src="${gambarAman(l)}" alt="Logo ${i + 1}"><button type="button" class="kecil alt" data-hl="${i}">Hapus</button></span>`).join(''); $('#lf').disabled = k.logo.length >= mx;
    $('#ds').textContent = k.templat ? 'Memakai templat SVG yang diunggah.' : k.latar ? 'Memakai gambar latar yang diunggah.' : 'Memakai desain bawaan (biru tua dan emas).'; $('#tpw').hidden = !k.latar || !!k.tata;
    try { const c = await gambarKartu(contoh, '', k); if (u !== urut || !$('#pv')) return; $('#pv').replaceChildren(c); } catch (e) { $('#pv').innerHTML = `<div class="ban err">Pratinjau gagal. ${esc(pesanError(e))}</div>`; }
  };
  let ps = null; const ulang = () => { if (ps && !k.tata) ps.buka(); else if (ps) ps.segar(); return gambar(); };
  $('#lm').onchange = () => { k.logoMs = $('#lm').checked; ulang(); }; $('#tp').onchange = () => { k.teksPutih = $('#tp').checked; ulang(); }; $('#bw').onclick = () => { k.templat = ''; k.latar = ''; k.tata = null; ps.buka(); gambar(); };
  $('#dl').onclick = (e) => { if (e.target.dataset.hl) { k.logo.splice(Number(e.target.dataset.hl), 1); ulang(); } };
  $('#lf').onchange = async () => { try { k.logo.push(await kompresGambar($('#lf').files[0], { maxDim: 300, maksChar: 80000, png: true })); ulang(); } catch (e) { toast(e.message, true); } $('#lf').value = ''; };
  $('#tf').onchange = async () => {
    const f = $('#tf').files[0]; if (!f) return;
    try {
      if (/svg/i.test(f.type) || /\.svg$/i.test(f.name)) {
        const t = await f.text(), s = bacaTemplat(t), kurang = []; if (!/\{\{\s*NAMA\s*\}\}/i.test(s.textContent)) kurang.push('tulisan {{NAMA}}'); if (![...s.querySelectorAll('[id]')].some((x) => /^foto/i.test(x.id))) kurang.push('kotak bernama FOTO');
        const bersih = new XMLSerializer().serializeToString(s); if (bersih.length > 550000) throw new Error('Berkas SVG terlalu besar (maksimal sekitar 550 KB). Kecilkan gambar di dalamnya.'); k.templat = bersih; k.latar = ''; if (desainSama(bersih)) { k.templat = ''; k.tata = null; } if (kurang.length) toast(`Desain terpasang, tetapi ${kurang.join(' dan ')} tidak ditemukan.`, true);
      } else { k.latar = await kompresGambar(f, { maxDim: 1535, maksChar: 550000 }); k.templat = ''; }
      ps.buka(); await gambar();
    } catch (e) { toast(pesanError(e), true); } $('#tf').value = '';
  };
  $('#cs').onclick = () => unduhTeks('Contoh-ID-Card.svg', templatContoh(), 'image/svg+xml');
  $('#cp').onclick = () => unduhPanduan(templatContoh(), 1063, 1535, 'Panduan-ID-Card.png');
  saat('#fa', async () => { await setDoc(rd('kartu', 'desain'), { templat: k.templat, latar: k.latar, logoMs: k.logoMs, logo: k.logo, teksPutih: k.teksPutih !== false, tata: k.tata || null }); toast('Desain ID card tersimpan.'); });
  await gambar(); if (!$('#ps')) return;
  ps = bagianPosisi($('#ps'), k, { ukuran: UKURAN_KARTU, latar: latarKartu, tata: tataSekarang, data: () => dataKartu(contoh), jumlahLogo, saatUbah: gambar });
}

// ---------- akun panitia dan penguji ----------
const centangTes = (nama, v = []) => `<div class="pilih-tk">${KOMPONEN.map(([k, n]) => `<label class="centang"><input type="checkbox" name="${nama}" value="${k}" ${v.includes(k) ? 'checked' : ''}> ${n}</label>`).join('')}</div>`;
async function panitia() {
  let ds = []; const u = collection(db, 'users'), namaTes = (x) => KOMPONEN.filter(([k]) => (x.tes || []).includes(k)).map(([, n]) => n).join(', ') || 'belum ada tes';
  const muat = async () => {
    ds = (await Promise.all(['panitia', 'penguji'].map((r) => getDocs(query(u, where('role', '==', r)))))).flatMap((s) => s.docs.map((d) => ({ id: d.id, ...d.data() }))).sort(urutNama); if (!$('#lp')) return;
    $('#lp').innerHTML = ds.map((x) => `<div class="baris butir"><div><b>${esc(x.nama)}</b><div class="muted">${x.role === 'penguji' ? `Penguji: ${namaTes(x)}` : 'Panitia'}</div></div><div class="aksi">${x.role === 'penguji' ? `<button class="kecil alt" data-ut="${esc(x.id)}">Ubah tes</button>` : ''}<button class="kecil alt" data-hp="${esc(x.id)}">Hapus</button></div></div>`).join('') || '<p>Belum ada akun.</p>';
  };
  $('#isi').innerHTML = `<div class="grid g2"><form id="fa" class="card"><h2>Tambah akun</h2><label for="rl">Tugas</label><select id="rl"><option value="panitia">Panitia</option><option value="penguji">Penguji</option></select><p id="kr"></p><fieldset id="ts" hidden><legend>Tes yang boleh diisi</legend>${centangTes('ts')}</fieldset><label for="pn">Nama login</label><input id="pn" maxlength="40" autocomplete="off"><label for="pp">Kata sandi</label><input id="pp" autocomplete="off" minlength="8"><p class="muted">Ketik sendiri kata sandinya. Kata sandi tidak ditulis di program karena isi repository GitHub bisa dibaca siapa pun.</p><button type="submit">Buat akun</button></form><div class="card"><h2>Daftar akun</h2><div id="lp"></div><p class="muted">Untuk mengganti kata sandi, hapus akunnya lalu buat lagi.</p></div></div>`;
  const peran = () => { const j = $('#rl').value === 'penguji'; $('#ts').hidden = !j; $('#kr').textContent = j ? 'Penguji mengetik ID peserta, lalu mengisi nilainya. Pakai nama asli penguji, karena namanya tercatat di setiap nilai.' : 'Panitia hanya bisa membuka Peserta, Absensi, dan Keuangan.'; }; $('#rl').onchange = peran; peran();
  const terpilih = (n, r) => $$(`input[name=${n}]:checked`, r).map((x) => x.value);
  saat('#fa', async () => {
    const n = $('#pn').value.trim(), p = $('#pp').value, r = $('#rl').value, t = terpilih('ts', $('#fa')); if (!/[a-z]/i.test(n)) throw new Error('Isi nama login.'); if (p.length < 8) throw new Error('Kata sandi minimal 8 karakter.'); if (r === 'penguji' && !t.length) throw new Error('Centang minimal satu tes untuk penguji.');
    await buatAkunPanitia(n, p, r, t); $('#pn').value = ''; $('#pp').value = ''; toast(`Akun ${n} dibuat.`); await muat();
  });
  $('#lp').onclick = async (e) => {
    const { hp, ut } = e.target.dataset, x = ds.find((y) => y.id === (hp || ut)); if (!x) return;
    if (ut) {
      const m = modal(`<h3>Tes yang diisi ${esc(x.nama)}</h3>${centangTes('tu', x.tes)}<div class="aksi"><button type="button" id="uy">Simpan</button><button type="button" class="alt" id="ub">Batal</button></div>`, { lebar: 440 }); $('#ub', m.kotak).onclick = m.tutup;
      $('#uy', m.kotak).onclick = async () => { const t = terpilih('tu', m.kotak); if (!t.length) { toast('Centang minimal satu tes.', true); return; } try { await updateDoc(doc(db, 'users', x.id), { tes: t }); m.tutup(); toast('Tersimpan. Berlaku setelah penguji memuat ulang halamannya.'); await muat(); } catch (er) { toast(pesanError(er), true); } }; return;
    }
    if (!await tanya(`<h3>Hapus akun ${esc(x.nama)}?</h3><p>Akun ini langsung kehilangan akses. Nilai yang sudah diisinya tetap ada.</p>`, 'Hapus akun', 'bahaya')) return; try { const b = writeBatch(db); b.delete(doc(db, 'users', x.id)); b.delete(await loginRef(x.nama)); await b.commit(); toast('Akun dihapus.'); await muat(); } catch (er) { toast(pesanError(er), true); }
  };
  try { await muat(); } catch (e) { toast(pesanError(e), true); }
}
