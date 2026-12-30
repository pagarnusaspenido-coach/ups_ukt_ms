// Keadaan bersama, alamat koleksi ujian, jam server, dan kerangka halaman.
import * as F from './firebase.js';
import * as U from './util.js';
import { lengkapiUjian, TINGKATAN, SABUK_KINI, PEMULA, KOMPONEN } from './hitung.js';

export { F };
export * from './util.js';
export * from './hitung.js';
export const { auth, db } = F;
const { esc, $, gambarAman } = U;
const { collection, doc, getDoc, getDocs } = F;

export const LOGO_BAWAAN = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#12315c"/><text x="32" y="41" font-family="Arial,sans-serif" font-weight="800" font-size="25" text-anchor="middle" fill="#fff">MS</text></svg>');

export const S = {
  user: null, prof: null, atlet: null, kedudukan: null, // kedudukan: admin | panitia | penguji | peserta | lain
  ranting: [], web: { namaTim: 'MS CLUB', logo: '' },
  pid: null, ujian: null, peserta: null, // ujian yang aktif dan data pendaftaran peserta
  subs: [], rute: () => {}, sibuk: false, tesAktif: false, terkunci: 0, geser: 0,
};
export const sub = (u) => { S.subs.push(u); return u; };
export const clearSubs = () => { S.subs.forEach((u) => { try { u(); } catch (e) { /* abaikan */ } }); S.subs = []; };
export const namaRanting = (id) => (S.ranting.find((r) => r.id === id) || {}).nama || id || '-';
export const logoUrl = () => gambarAman(S.web.logo) || LOGO_BAWAAN;

// Alamat dokumen/koleksi di dalam ujian aktif, mis. rd('peserta', uid) dan rc('peserta').
export const rd = (...p) => doc(db, 'ujian', S.pid, ...p);
export const rc = (...p) => collection(db, 'ujian', S.pid, ...p);
export const isi = (d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) });

// Jam server: jam HP bisa salah, jadi selisihnya dihitung dari waktu yang dicatat Firebase.
export const kini = () => Date.now() + S.geser;
export const setJam = (ts, sebelum) => { if (ts && ts.toMillis) S.geser = ts.toMillis() - (sebelum + Date.now()) / 2; };

export async function muatPublik() {
  const [rt, wb, ak] = await Promise.all([getDocs(collection(db, 'ranting')), getDoc(doc(db, 'pengaturan_web', 'utama')), getDoc(doc(db, 'ujian_pengaturan', 'aktif'))]);
  S.ranting = rt.docs.map((d) => ({ id: d.id, ...d.data() })).sort(U.urutNama);
  if (wb.exists()) S.web = { ...S.web, ...wb.data() };
  await muatUjian(ak.exists() ? ak.data().pid : null);
}
export async function muatUjian(pid = S.pid) {
  S.pid = pid; S.ujian = null; if (!pid) return;
  const u = await getDoc(doc(db, 'ujian', pid));
  if (u.exists()) S.ujian = lengkapiUjian(u.data()); else S.pid = null;
}

const menuPenguji = () => KOMPONEN.filter(([k]) => ((S.prof || {}).tes || []).includes(k)); // tes yang ditugaskan admin
export const staf = () => ['admin', 'panitia'].includes(S.kedudukan);
export function menuPeran() {
  const krp = S.ujian && S.ujian.krpAktif;
  if (S.kedudukan === 'admin') return S.pid ? [['admin/peserta', 'Peserta'], ['admin/absensi', 'Absensi'], ['admin/fisik', 'Fisik'], ['admin/teknik', 'Teknik'], ['admin/seni', 'Seni'], ['admin/tulis', 'Tes tulis'], ...(krp ? [['admin/kraepelin', 'Kraepelin']] : []), ['admin/rekap', 'Rekap'], ['admin/keuangan', 'Keuangan'], ['admin/atur', 'Pengaturan']] : [['admin/atur', 'Pengaturan']];
  if (S.kedudukan === 'panitia') return S.pid ? [['admin/peserta', 'Peserta'], ['admin/absensi', 'Absensi'], ['admin/keuangan', 'Keuangan']] : [];
  if (S.kedudukan === 'penguji') return S.pid ? menuPenguji().map(([k, n]) => [`p/${k}`, n]) : [];
  if (S.kedudukan === 'peserta' && S.peserta) return [['a/profil', 'Profil'], ['a/absensi', 'Absensi'], ['a/tulis', 'Tes tulis'], ...(krp ? [['a/kraepelin', 'Kraepelin']] : []), ['a/nilai', 'Nilai dan rekap']];
  return [];
}
export const beranda = () => (S.kedudukan === 'admin' && !S.pid ? '#/admin/atur' : staf() ? '#/admin/peserta' : S.kedudukan === 'penguji' ? `#/p/${(menuPenguji()[0] || ['kosong'])[0]}` : '#/a/profil');

export function kerangka(html, aktif = '') {
  const menu = menuPeran().map(([h, t]) => `<a href="#/${h}" class="${aktif === h ? 'on' : ''}">${t}</a>`).join('');
  const kanan = S.user ? `<span class="pengguna">${esc(S.prof ? S.prof.nama : '')}<small>${{ admin: 'Admin', panitia: 'Panitia', penguji: 'Penguji', peserta: 'Peserta' }[S.kedudukan] || ''}</small></span><a href="#/keluar" class="btn-nav alt">Keluar</a>` : '<a href="#/masuk" class="btn-nav">Masuk</a><a href="#/daftar" class="btn-nav alt">Daftar</a>';
  $('#app').innerHTML = `<header class="nav"><div class="nav-in">
      <a class="brand" href="${S.user ? beranda() : '#/masuk'}"><img src="${esc(logoUrl())}" alt="" class="logo"><span>Ujian ${esc(S.web.namaTim || 'MS CLUB')}</span></a>
      <button type="button" class="burger" id="burger" aria-label="Menu" aria-expanded="false"><i></i><i></i><i></i></button>
      <nav class="menu" id="menu">${menu}<div class="kanan">${kanan}</div></nav></div></header>
    <main id="main">${html || ''}</main>`;
  const b = $('#burger'), m = $('#menu');
  b.addEventListener('click', () => b.setAttribute('aria-expanded', m.classList.toggle('buka')));
  m.addEventListener('click', (e) => { if (e.target.closest('a')) m.classList.remove('buka'); });
  lencanaKunci();
  window.scrollTo(0, 0);
}
// Angka peserta terkunci di menu admin.
export function lencanaKunci() {
  U.$$('#menu .lencana').forEach((x) => x.remove());
  for (const t of ['tulis', 'kraepelin']) {
    const n = (S.terkunciPer || {})[t], a = $(`#menu a[href="#/admin/${t}"], #menu a[href="#/p/${t}"]`);
    if (n && a) a.insertAdjacentHTML('beforeend', `<span class="lencana">${n}</span>`);
  }
}
export const judul = (t, k = '') => `<div class="judul"><h1>${esc(t)}</h1>${k ? `<p class="muted">${k}</p>` : ''}</div>`;
export const galatHtml = (e) => `<div class="ban err">${esc(U.pesanError(e))}</div>`;
export const waktuMs = (tanggal, jam) => new Date(`${tanggal}T${jam}:00`).getTime();
export const rentang = (s) => `${U.tgl(s.mulai)}, ${U.jam(s.mulai)} sampai ${U.tgl(s.mulai) === U.tgl(s.selesai) ? '' : U.tgl(s.selesai) + ' '}${U.jam(s.selesai)}`;
export const optRanting = (v = '') => `<option value="">Semua ranting</option>${S.ranting.map((r) => `<option value="${esc(r.id)}" ${r.id === v ? 'selected' : ''}>${esc(r.nama)}</option>`).join('')}`;
// Dialog konfirmasi di dalam halaman (dialog bawaan browser akan dianggap keluar dari halaman tes).
export function tanya(html, ya = 'Ya', gaya = '') {
  return new Promise((res) => {
    const m = U.modal(`${html}<div class="aksi"><button type="button" id="ty" class="${gaya}">${esc(ya)}</button><button type="button" class="alt" id="tb">Batal</button></div>`, { lebar: 440 });
    const jawab = (v) => { m.tutup(); res(v); };
    $('#ty', m.kotak).onclick = () => jawab(true); $('#tb', m.kotak).onclick = () => jawab(false);
    m.el.addEventListener('mousedown', (e) => { if (e.target === m.el) res(false); });
  });
}
const skrip = {};
export function muatSkrip(nama) {
  if (!skrip[nama]) skrip[nama] = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = `js/lib/${nama}`; s.onload = res;
    s.onerror = () => { delete skrip[nama]; rej(new Error(`Berkas ${nama} gagal dimuat. Periksa koneksi internet.`)); };
    document.head.appendChild(s);
  });
  return skrip[nama];
}

export const lencanaKat = (k) => (k ? `<span class="badge ${k}">${k}</span>` : '-');
// Pilihan "naik ke": hanya tingkatan di atas sabuk sekarang.
export const optNaik = (sabuk, v = '') => { const i = TINGKATAN.indexOf(sabuk), ds = i < 0 ? TINGKATAN : i === TINGKATAN.length - 1 ? [sabuk] : TINGKATAN.slice(i + 1), p = ds.includes(v) ? v : ds[0]; return ds.map((t) => `<option ${t === p ? 'selected' : ''}>${t}</option>`).join(''); };
// Pilihan sabuk sekarang, termasuk Pemula.
export const optSabukKini = (v = '') => SABUK_KINI.map((t) => `<option value="${t}" ${t === v ? 'selected' : ''}>${t === PEMULA ? 'Pemula (belum bersabuk)' : t}</option>`).join('');
