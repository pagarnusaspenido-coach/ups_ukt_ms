// Admin dan panitia: daftar peserta, biodata mengambang, tambah manual, impor Excel, akun, dan status bayar.
import { F, S, $, esc, toast, pesanError, kerangka, judul, db, rd, rc, isi, sub, urutNama, namaRanting, optRanting, TINGKATAN, tanya, muatUjian, galatHtml, modal, muatXlsx, gambarAman, tglPanjang, WA_OK, tglIso, tingkatUji, SABUK_KINI } from './state.js';
import { nomorPeserta, unduhKartu } from './idcard.js';
import { bioHtml, pasangBio, bacaBio, simpanPeserta } from './bio.js';
import { buatAkunPeserta, loginRef, SANDI_PESERTA } from './akun.js';

const { doc, getDoc, getDocs, updateDoc, onSnapshot, serverTimestamp, writeBatch } = F;
export const optTingkat = (v = '', semua = 'Semua tingkatan') => `${semua ? `<option value="">${semua}</option>` : ''}${TINGKATAN.map((t) => `<option ${t === v ? 'selected' : ''}>${t}</option>`).join('')}`;
// Baris saringan yang dipakai di beberapa halaman admin.
export const saringHtml = (tambahan = '') => `<div class="row saring"><input id="q" type="search" placeholder="Cari nama" aria-label="Cari nama"><select id="fr" aria-label="Ranting">${optRanting()}</select><select id="ft" aria-label="Naik ke">${optTingkat('', 'Semua tingkatan tujuan')}</select>${tambahan}</div>`;
export const saring = (ds) => { const q = $('#q').value.trim().toLowerCase(), r = $('#fr').value, t = $('#ft').value; return ds.filter((p) => (!q || p.nama.toLowerCase().includes(q)) && (!r || p.ranting === r) && (!t || tingkatUji(p) === t)); };
// Nomor urut mengikuti waktu mendaftar. Selama belum ada yang bayar, nomor dihitung ulang sehingga selalu rapat.
// Setelah ada yang bayar (ID card bisa dicetak), nomor tersimpan tetap: yang dihapus menjadi kosong, yang lain tidak bergeser.
export function urutkanNomor(semua, akhir = 0) {
  const waktu = (p) => (p.daftarPada ? p.daftarPada.toMillis() : 0), urut = [...semua].sort((a, b) => waktu(a) - waktu(b) || urutNama(a, b)), kunci = semua.length > 0 && (akhir > 0 || semua.some((p) => p.lunas));
  if (!kunci) return { kunci, baru: [], daftar: urut.map((p, i) => ({ ...p, nomor: i + 1 })) };
  let n = Math.max(akhir, ...urut.map((p) => p.nomor || 0)); const baru = [], daftar = urut.map((p) => { if (p.nomor) return p; const x = { ...p, nomor: ++n }; baru.push(x); return x; });
  return { kunci, baru, daftar: daftar.sort((a, b) => a.nomor - b.nomor) };
}
async function simpanNomor(ds) { for (let i = 0; i < ds.length; i += 400) { const b = writeBatch(db); ds.slice(i, i + 400).forEach((p) => b.update(rd('peserta', p.id), { nomor: p.nomor })); await b.commit(); } }
const tanpaAkun = (p) => p.asal === 'manual' && !p.uid;
let membuat = false;

export function adminPeserta() {
  let ds = [], kunci = false; const adm = S.kedudukan === 'admin';
  kerangka(`${judul('Peserta', esc(S.ujian.nama))}<div class="card"><div class="aksi"><button id="tambah">Tambah peserta</button><button id="impor" class="alt">Impor dari Excel</button></div><div id="akun"></div></div>
    <div class="card">${saringHtml('<select id="fb" aria-label="Status bayar"><option value="">Semua pembayaran</option><option value="1">Sudah bayar</option><option value="0">Belum bayar</option></select>')}<p id="jml" class="muted"></p><div class="gulir"><table><thead><tr><th>No.</th><th>Nama</th><th>Ranting</th><th>Sabuk</th><th>Naik ke</th><th>Pembayaran</th><th></th></tr></thead><tbody id="tb"><tr><td colspan="7">Memuat...</td></tr></tbody></table></div></div>`, 'admin/peserta');
  const gambar = () => {
    if (!$('#tb')) return; const b = $('#fb').value, t = saring(ds).filter((p) => !b || p.lunas === (b === '1'));
    $('#jml').textContent = `${t.length} peserta, ${t.filter((p) => p.lunas).length} sudah bayar. Tekan nama untuk melihat biodata.`;
    $('#tb').innerHTML = t.map((p) => `<tr data-id="${esc(p.id)}"><td>${nomorPeserta(p)}</td><td><button class="tautan nm">${esc(p.nama)}</button></td><td>${esc(namaRanting(p.ranting))}</td><td>${esc(p.sabuk)}</td><td>${esc(p.naikKe || '-')}</td>
      <td><button class="kecil by ${p.lunas ? 'hijau' : 'alt'}">${p.lunas ? 'Sudah bayar' : 'Belum bayar'}</button></td><td><div class="aksi"><button class="kecil alt kt" ${p.lunas ? '' : 'disabled'}>ID card</button>${adm ? '<button class="kecil bahaya hp">Hapus</button>' : ''}</div></td></tr>`).join('') || '<tr><td colspan="7">Belum ada peserta. Tambahkan manual, impor Excel, atau bagikan alamat situs ini.</td></tr>';
    const n = ds.filter(tanpaAkun).length; if (!membuat) $('#akun').innerHTML = n ? `<div class="ban mt">${n} peserta belum punya akun login. <button class="kecil" id="ba">Buat akunnya</button></div>` : '';
  };
  ['q', 'fr', 'ft', 'fb'].forEach((i) => $('#' + i).addEventListener('input', gambar));
  $('#akun').addEventListener('click', (e) => { if (e.target.id === 'ba') buatSemua(ds.filter(tanpaAkun)).then(gambar); });
  $('#tambah').onclick = () => dialogTambah(); $('#impor').onclick = () => dialogImpor(ds);
  $('#tb').addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return; const p = ds.find((x) => x.id === b.closest('tr').dataset.id); if (!p) return;
    try {
      if (b.classList.contains('nm')) await dialogBio(p, adm, ds);
      else if (b.classList.contains('by')) {
        if (p.lunas && !await tanya(`<h3>Ubah menjadi belum bayar?</h3><p>${esc(p.nama)} tidak bisa mengunduh ID card lagi. Nomor pesertanya tetap.</p>`, 'Ubah')) return; b.disabled = true;
        // Pembayaran pertama mengunci nomor semua peserta sesuai urutan yang sedang tampil.
        if (!p.lunas && !kunci) await simpanNomor(ds);
        await updateDoc(rd('peserta', p.id), { lunas: !p.lunas });
      } else if (b.classList.contains('hp')) await konfirmasiHapus(p, ds);
      else { b.disabled = true; const f = await getDoc(rd('peserta', p.id, 'bio', 'foto')); await unduhKartu(p, f.exists() ? f.data().foto : ''); b.disabled = false; }
    } catch (er) { toast(pesanError(er), true); b.disabled = false; }
  });
  sub(onSnapshot(rc('peserta'), async (s) => {
    const h = urutkanNomor(s.docs.map(isi), S.ujian.nomorAkhir); ds = h.daftar; kunci = h.kunci; gambar();
    // Peserta yang mendaftar setelah nomor dikunci langsung mendapat nomor berikutnya.
    if (kunci && h.baru.length && !(s.metadata && s.metadata.hasPendingWrites)) { try { await muatUjian(); await simpanNomor(urutkanNomor(s.docs.map(isi), S.ujian.nomorAkhir).baru); } catch (e) { toast(pesanError(e), true); } }
  }, (e) => { $('#main').innerHTML = galatHtml(e); }));
}

const infoAkun = (l) => `<dl class="data"><dt>Nama login</dt><dd>${esc(l)}</dd><dt>Kata sandi</dt><dd>${SANDI_PESERTA}</dd></dl>`;
const batasAkun = (e) => /too-many|quota/.test(String(e.code || e.message));
async function buatSemua(daftar) {
  if (membuat) return; membuat = true; let ok = 0;
  const lap = (t) => { const el = $('#akun'); if (el) el.innerHTML = `<div class="ban mt" role="status">${t}</div>`; };
  for (const p of daftar) {
    lap(`Membuat akun ${ok + 1} dari ${daftar.length}. Jangan tutup halaman ini.`);
    try { await buatAkunPeserta(p); ok++; } catch (e) { toast(batasAkun(e) ? `Firebase membatasi 100 akun baru per jam. ${ok} akun sudah dibuat, lanjutkan satu jam lagi. Data peserta tetap aman.` : `${p.nama}: ${pesanError(e)}`, true); break; }
  }
  membuat = false; if (ok === daftar.length) toast(`${ok} akun dibuat. Kata sandinya ${SANDI_PESERTA}.`);
}
function dialogTambah() {
  const m = modal(`<h2>Tambah peserta</h2><p class="muted">Foto, WhatsApp, dan alamat boleh menyusul.</p><form id="ft1" novalidate>${bioHtml()}<div class="aksi"><button type="submit">Simpan peserta</button><button type="button" class="alt" id="tt">Batal</button></div></form>`, { lebar: 720 }); const f = pasangBio();
  $('#tt', m.kotak).onclick = m.tutup;
  $('#ft1', m.kotak).onsubmit = async (e) => {
    e.preventDefault(); const b = $('#ft1 button[type=submit]');
    try {
      const d = bacaBio(f.foto(), 'manual'), ref = doc(rc('peserta')); b.disabled = true;
      const p = { nama: d.nama, ranting: d.ranting, sabuk: d.sabuk, naikKe: d.naikKe, lunas: false, nomor: 0, daftarPada: serverTimestamp(), asal: 'manual' }; await simpanPeserta(ref.id, p, d, f.foto(), { baru: true });
      let isiM; try { isiM = `<h3>${esc(d.nama)} ditambahkan</h3><p>Berikan akun ini kepada peserta:</p>${infoAkun(await buatAkunPeserta({ ...p, id: ref.id }))}`; } catch (er) { isiM = `<h3>${esc(d.nama)} ditambahkan</h3><p>Akun loginnya belum jadi: ${esc(batasAkun(er) ? 'batas 100 akun baru per jam tercapai.' : pesanError(er))} Tekan "Buat akunnya" di halaman Peserta nanti.</p>`; }
      m.tutup(); const n = modal(`${isiM}<div class="aksi"><button id="lg">Tambah lagi</button><button class="alt" id="sl">Selesai</button></div>`, { lebar: 440 }); $('#lg', n.kotak).onclick = () => { n.tutup(); dialogTambah(); }; $('#sl', n.kotak).onclick = n.tutup;
    } catch (er) { toast(pesanError(er), true); b.disabled = false; }
  };
}
async function dialogBio(p, adm, ds) {
  const [bd, bf] = await Promise.all([getDoc(rd('peserta', p.id, 'bio', 'data')), getDoc(rd('peserta', p.id, 'bio', 'foto'))]), d = bd.exists() ? bd.data() : {}, foto = bf.exists() ? bf.data().foto : '';
  const m = modal(`<h2>${esc(p.nama)}</h2><div class="profil">${gambarAman(foto) ? `<img class="foto" src="${gambarAman(foto)}" alt="Foto ${esc(p.nama)}">` : '<div class="foto kosong">Belum ada foto</div>'}
    <dl class="data"><dt>Nomor</dt><dd>${nomorPeserta(p)}</dd><dt>Lahir</dt><dd>${esc([d.tempatLahir, d.tglLahir ? tglPanjang(d.tglLahir) : ''].filter(Boolean).join(', ') || '-')}</dd><dt>WhatsApp</dt><dd>${esc(d.noWa || '-')}</dd><dt>Alamat</dt><dd>${esc(d.alamat || '-')}</dd><dt>Ranting</dt><dd>${esc(namaRanting(p.ranting))}</dd><dt>Sabuk sekarang</dt><dd>${esc(p.sabuk)}</dd><dt>Naik ke</dt><dd>${esc(p.naikKe || '-')}</dd><dt>Akun</dt><dd>${p.login ? `Nama login: ${esc(p.login)}` : p.asal === 'manual' ? 'Belum dibuat' : `Akun ${esc(S.web.namaTim)}`}</dd></dl></div>
    <div class="aksi"><button id="bu">Ubah data</button>${p.login ? '<button class="alt" id="br">Atur ulang kata sandi</button>' : ''}${adm ? '<button class="bahaya" id="bh">Hapus</button>' : ''}<button class="alt" id="bt">Tutup</button></div>`, { lebar: 620 });
  $('#bt', m.kotak).onclick = m.tutup; $('#bu', m.kotak).onclick = () => { m.tutup(); dialogUbah(p, d, foto); };
  if (p.login) $('#br', m.kotak).onclick = async () => {
    if (!await tanya(`<h3>Atur ulang akun ${esc(p.nama)}?</h3><p>Kata sandinya kembali menjadi ${SANDI_PESERTA}. Nilai dan data lain tidak berubah.</p>`, 'Atur ulang')) return;
    try { await buatAkunPeserta(p); toast('Akun diatur ulang.'); m.tutup(); } catch (e) { toast(pesanError(e), true); }
  };
  if (adm) $('#bh', m.kotak).onclick = async () => {
    try { if (await konfirmasiHapus(p, ds)) m.tutup(); } catch (e) { toast(pesanError(e), true); }
  };
}
async function konfirmasiHapus(p, ds) {
  const kunci = S.ujian.nomorAkhir > 0 || ds.some((x) => x.lunas), sisa = ds.length - 1;
  if (!await tanya(`<h3>Hapus ${esc(p.nama)}?</h3><p>Biodata, kehadiran, jawaban, dan nilainya di ujian ini dihapus dan tidak bisa dikembalikan. ${sisa === 0 ? 'Ini peserta terakhir, jadi nomor dimulai lagi dari 001.' : kunci ? `Nomor ${nomorPeserta(p)} dikosongkan, nomor peserta lain tidak berubah.` : 'Nomor peserta di bawahnya naik.'} Akun MS CLUB tidak ikut terhapus.</p>`, 'Hapus peserta', 'bahaya')) return false;
  // Nomor terbesar dicatat supaya nomor yang sudah dihapus tidak dipakai orang lain.
  const akhir = sisa === 0 ? 0 : kunci ? Math.max(S.ujian.nomorAkhir || 0, ...ds.map((x) => x.nomor || 0)) : 0;
  if (akhir !== (S.ujian.nomorAkhir || 0) && sisa > 0) await updateDoc(doc(db, 'ujian', S.pid), { nomorAkhir: akhir });
  await hapusPeserta(p); if (sisa === 0) await updateDoc(doc(db, 'ujian', S.pid), { nomorAkhir: 0 }); S.ujian.nomorAkhir = akhir; toast('Peserta dihapus.'); return true;
}
async function hapusPeserta(p) { // semua jejak peserta di ujian ini
  const [ab, ts] = await Promise.all([getDocs(rc('absensi')), getDocs(rc('tes'))]), b = writeBatch(db), h = (...x) => b.delete(rd(...x));
  ab.docs.forEach((s) => h('absensi', s.id, 'hadir', p.id)); ts.docs.forEach((t) => { h('tes', t.id, 'pengerjaan', p.id); h('tes', t.id, 'esai', p.id); });
  h('nilai', p.id); h('analisa', p.id); h('peserta', p.id, 'bio', 'data'); h('peserta', p.id, 'bio', 'foto'); if (p.uid) h('akun', p.uid); if (p.login) { b.delete(await loginRef(p.login)); } if (p.asal && p.asal !== 'ms') b.delete(doc(db, 'users', p.uid || p.id)); h('peserta', p.id); await b.commit();
}
function dialogUbah(p, d, foto) {
  const m = modal(`<h2>Ubah data peserta</h2><form id="fu1" novalidate>${bioHtml({ ...p, ...d })}<div class="aksi"><button type="submit">Simpan</button><button type="button" class="alt" id="tu">Batal</button></div></form>`, { lebar: 720 }), f = pasangBio(foto); $('#tu', m.kotak).onclick = m.tutup;
  $('#fu1', m.kotak).onsubmit = async (e) => { e.preventDefault(); const b = $('#fu1 button[type=submit]'); try { const x = bacaBio(f.foto(), 'manual'); b.disabled = true; await simpanPeserta(p.id, { nama: x.nama, ranting: x.ranting, sabuk: x.sabuk, naikKe: x.naikKe }, x, f.foto() !== foto ? f.foto() : '', { baru: false }); m.tutup(); toast('Data peserta disimpan.'); } catch (er) { toast(pesanError(er), true); b.disabled = false; } };
}

// ---------- impor Excel ----------
const KOL = ['Nama', 'Tempat Lahir', 'Tanggal Lahir', 'Ranting', 'Sabuk', 'Naik ke', 'No WhatsApp', 'Alamat'];
const rapi = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
export function bacaTanggal(v) {
  if (v instanceof Date && !Number.isNaN(v.getTime())) return tglIso(new Date(v.getTime() + 12 * 3600000)); // hindari geser hari karena zona waktu
  const s = String(v ?? '').trim(); let y, b, h, m; if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s))) [, y, b, h] = m; else if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s))) [, h, b, y] = m; else return '';
  const d = new Date(+y, +b - 1, +h); return d.getMonth() === +b - 1 && d.getDate() === +h && +y > 1920 ? tglIso(d) : '';
}
export function periksaBaris(r, ranting) {
  const k = {}; Object.keys(r).forEach((n) => { k[rapi(n)] = r[n]; }); const t = (n) => String(k[n] ?? '').trim().replace(/\s+/g, ' ');
  const rt = ranting.find((x) => rapi(x.nama) === rapi(t('ranting'))) || ranting.find((x) => rapi(x.nama).replace(/^ranting|^rayon/, '') === rapi(t('ranting')).replace(/^ranting|^rayon/, '')), tk = (n, pilihan = TINGKATAN) => pilihan.find((x) => rapi(x) === rapi(t(n)).replace(/^pemula.*/, 'pemula'));
  const d = { nama: t('nama').slice(0, 80), tempatLahir: t('tempatlahir').slice(0, 60), tglLahir: bacaTanggal(k.tanggallahir), ranting: rt && rt.id, sabuk: tk('sabuk', SABUK_KINI) || tk('tingkatan', SABUK_KINI), naikKe: tk('naikke'), noWa: t('nowhatsapp') || t('nowa'), alamat: t('alamat').slice(0, 200) };
  if (/^8\d{8,}$/.test(d.noWa)) d.noWa = '0' + d.noWa; // Excel menghilangkan angka 0 di depan
  const s = []; if (!d.nama) s.push('nama kosong'); if (!d.tempatLahir) s.push('tempat lahir kosong'); if (!d.tglLahir) s.push('tanggal lahir tidak terbaca (pakai 31/12/2012)'); if (!rt) s.push(`ranting "${t('ranting')}" tidak ada di MS CLUB`); if (!d.sabuk) s.push('sabuk tidak dikenal'); if (!d.naikKe) s.push('naik ke tidak dikenal');
  else if (d.sabuk && TINGKATAN.indexOf(d.naikKe) <= TINGKATAN.indexOf(d.sabuk) && d.sabuk !== TINGKATAN.at(-1)) s.push('naik ke harus di atas sabuk sekarang'); if (!WA_OK(d.noWa)) s.push('no WhatsApp tidak valid');
  return { d, salah: s.join(', ') };
}
function dialogImpor(ada) {
  const m = modal(`<h2>Impor peserta dari Excel</h2><p>Kolom wajib: Nama, Tempat Lahir, Tanggal Lahir, Ranting, Sabuk, Naik ke. Nama ranting harus sama dengan di ${esc(S.web.namaTim)}. Foto ditambahkan belakangan lewat biodata.</p><button class="alt" id="ct">Unduh contoh Excel</button><label for="fx">Pilih berkas</label><input id="fx" type="file" accept=".xlsx,.xls,.csv"><div id="hx"></div><div class="aksi"><button class="alt" id="tx">Tutup</button></div>`, { lebar: 640 });
  $('#tx', m.kotak).onclick = m.tutup;
  $('#ct', m.kotak).onclick = async () => { try { const X = await muatXlsx(), w = X.utils.book_new(), s = X.utils.aoa_to_sheet([KOL, ['Contoh Nama', 'Sidoarjo', '31/12/2012', S.ranting[0] ? S.ranting[0].nama : 'Nama Ranting', 'Dasar', 'Putih', '081234567890', 'Jl. Contoh 1']]); s['!cols'] = [26, 18, 16, 26, 12, 12, 18, 36].map((x) => ({ wch: x })); X.utils.book_append_sheet(w, s, 'Peserta'); X.utils.book_append_sheet(w, X.utils.aoa_to_sheet([['Ranting', 'Sabuk', 'Naik ke'], ...Array.from({ length: Math.max(S.ranting.length, SABUK_KINI.length) }, (_, i) => [(S.ranting[i] || {}).nama || '', SABUK_KINI[i] || '', TINGKATAN[i] || ''])]), 'Pilihan'); X.writeFile(w, 'Contoh-Peserta-Ujian.xlsx'); } catch (e) { toast(pesanError(e), true); } };
  $('#fx', m.kotak).onchange = async () => {
    const f = $('#fx').files[0], el = $('#hx'); if (!f) return;
    try {
      const X = await muatXlsx(), w = X.read(await f.arrayBuffer(), { cellDates: true }), baik = [], salah = [], punya = new Set(ada.map((p) => `${rapi(p.nama)}|${p.ranting}`));
      X.utils.sheet_to_json(w.Sheets[w.SheetNames[0]], { defval: '' }).forEach((r, i) => { if (!Object.values(r).some((v) => String(v).trim())) return; const { d, salah: s } = periksaBaris(r, S.ranting), k = `${rapi(d.nama)}|${d.ranting}`; if (s) salah.push(`Baris ${i + 2}: ${s}`); else if (punya.has(k)) salah.push(`Baris ${i + 2}: ${d.nama} sudah terdaftar di ranting ini`); else { punya.add(k); baik.push(d); } });
      el.innerHTML = `<p><b>${baik.length} peserta siap diimpor.</b>${salah.length ? ` ${salah.length} baris dilewati:` : ''}</p>${salah.length ? `<ul class="muted">${salah.slice(0, 30).map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}${baik.length > 90 ? '<p class="muted">Firebase membatasi 100 akun baru per jam. Semua peserta langsung masuk daftar, sisa akun loginnya bisa dibuat kemudian.</p>' : ''}${baik.length ? '<button id="im">Impor dan buat akun</button>' : ''}`;
      if (baik.length) $('#im').onclick = async () => {
        $('#im').disabled = true;
        try {
          const baru = []; for (let i = 0; i < baik.length; i += 200) { const b = writeBatch(db); baik.slice(i, i + 200).forEach((d) => { const ref = doc(rc('peserta')), p = { nama: d.nama, ranting: d.ranting, sabuk: d.sabuk, naikKe: d.naikKe, lunas: false, nomor: 0, daftarPada: serverTimestamp(), asal: 'manual' }; b.set(ref, p); b.set(rd('peserta', ref.id, 'bio', 'data'), { tempatLahir: d.tempatLahir, tglLahir: d.tglLahir, noWa: d.noWa, alamat: d.alamat }); baru.push({ ...p, id: ref.id }); }); await b.commit(); }
          m.tutup(); toast(`${baik.length} peserta diimpor.`); await buatSemua(baru); S.rute();
        } catch (e) { toast(pesanError(e), true); if ($('#im')) $('#im').disabled = false; }
      };
    } catch (e) { el.innerHTML = `<div class="ban err">Berkas tidak bisa dibaca. ${esc(pesanError(e))}</div>`; }
  };
}
