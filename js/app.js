// Pintu masuk: sesi login, penentuan peran, dan perpindahan halaman.
import { F, S, $, esc, toast, pesanError, clearSubs, kerangka, muatPublik, auth, db, beranda, staf, rd, isi } from './state.js';
import { halamanMasuk, halamanDaftar, halamanLupa, halamanGantiSandi, halamanDaftarUjian, pesanMasuk } from './halaman-auth.js';
import { halamanProfil, halamanNilaiSaya } from './peserta-profil.js';
import { halamanAbsensiSaya, prosesKode } from './peserta-absensi.js';
import { halamanTesSaya } from './peserta-tes.js';
import { adminPeserta } from './admin-peserta.js';
import { adminAbsensi, adminAbsensiDetail } from './admin-absensi.js';
import { adminNilai } from './admin-nilai.js';
import { adminTes, adminTesDetail, adminSoal, adminSalinEsai, mulaiPantau, hentikanPantau, sinkronJam } from './admin-tes.js';
import { adminRekap } from './admin-rekap.js';
import { adminAtur } from './admin-atur.js';
import { adminKeuangan } from './admin-keuangan.js';
import { halamanPenguji, tesPenguji } from './penguji.js';
import { hentikanCari } from './cari-id.js';
import { hentikanSuara } from './suara.js';
import { mulaiSabuk, hentikanSabuk } from './sabuk-ms.js';

const { doc, getDoc } = F;
const TUJUAN = 'ujian_tujuan'; // alamat QR yang dibuka sebelum login

export async function mulai(user) {
  S.user = user; S.prof = null; S.atlet = null; S.peserta = null; S.kedudukan = null;
  try {
    if (!S.pid) await muatPublik(); // ujian bisa saja baru dibuat setelah halaman ini dibuka
    const p = await getDoc(doc(db, 'users', user.uid));
    S.prof = p.exists() ? p.data() : { nama: '', email: user.email, role: 'peserta' };
    const role = S.prof.role;
    if (role === 'admin' || role === 'panitia') { S.kedudukan = role; if (S.pid) await sinkronJam(); if (role === 'admin' && S.pid) { mulaiPantau(); mulaiSabuk(); } }
    else if (role === 'penguji') { S.kedudukan = role; if (S.pid && (S.prof.tes || []).includes('tulis')) { await sinkronJam(); mulaiPantau(); } }
    else if (role === 'anggota' || role === 'peserta') {
      S.kedudukan = 'peserta'; let id = user.uid;
      if (role === 'anggota') {
        const a = await getDoc(doc(db, 'anggota', user.uid));
        if (a.exists()) { S.atlet = isi(a); if (S.atlet.status === 'blacklist') { await keluar('Akun ini tidak dapat digunakan. Hubungi pelatih atau admin.'); return; } }
        else { const pl = await getDoc(doc(db, 'pelatih', user.uid)).catch(() => null); if (pl && pl.exists()) S.kedudukan = 'lain'; }
      }
      if (S.pid && S.kedudukan === 'peserta') {
        const ak = await getDoc(rd('akun', user.uid)); if (ak.exists()) id = ak.data().peserta;
        const ps = await getDoc(rd('peserta', id)); S.peserta = ps.exists() ? isi(ps) : null;
      }
    } else S.kedudukan = 'lain';
  } catch (e) { kerangka(`<div class="kotak"><div class="ban err">${esc(pesanError(e))}</div><button id="ulang">Coba lagi</button></div>`); $('#ulang').onclick = () => location.reload(); return; }
  pesanMasuk.teks = '';
  const t = sessionStorage.getItem(TUJUAN);
  if (t && S.peserta) { sessionStorage.removeItem(TUJUAN); if (location.hash !== t) { location.hash = t; return; } }
  rute();
}
async function keluar(pesan = '') {
  hentikanPantau(); hentikanSabuk(); hentikanCari(); clearSubs();
  S.user = null; S.prof = null; S.kedudukan = null; S.atlet = null; S.peserta = null;
  pesanMasuk.teks = pesan; pesanMasuk.err = !!pesan;
  await F.signOut(auth); location.hash = '#/masuk'; rute();
}

async function rute() {
  if (S.tesAktif) return; // saat tes berjalan, perpindahan halaman ditangani pengaman tes
  clearSubs(); hentikanSuara();
  const [p1 = '', p2, p3] = location.hash.replace(/^#\/?/, '').split('/');
  try {
    if (p1 === 'keluar') return await keluar();
    if (!S.user) {
      if (p1 === 'absen') { sessionStorage.setItem(TUJUAN, location.hash); pesanMasuk.teks = 'Masuk dahulu, lalu pindai lagi kode QR di layar panitia.'; pesanMasuk.err = false; }
      if (p1 === 'daftar') return halamanDaftar();
      if (p1 === 'lupa') return halamanLupa();
      return halamanMasuk();
    }
    if (!S.kedudukan) return; // data akun masih dimuat; mulai() memanggil rute() setelah siap
    if (staf()) {
      const adm = S.kedudukan === 'admin';
      if (!S.pid && !adm) return kerangka('<div class="kotak"><div class="card"><h2>Belum ada ujian yang dibuka</h2><p>Menu panitia muncul setelah admin membuat ujian.</p></div></div>');
      if (adm && (!S.pid || p2 === 'atur')) return adminAtur(p3);
      switch (p1 === 'admin' ? p2 : '') {
        case 'peserta': return adminPeserta();
        case 'absensi': return p3 ? adminAbsensiDetail(p3) : adminAbsensi();
        case 'keuangan': return adminKeuangan();
        default:
      }
      if (adm && p1 === 'admin') switch (p2) {
        case 'fisik': case 'teknik': case 'seni': return adminNilai(p2);
        case 'tulis': return p3 === 'soal' ? adminSoal('pg') : p3 === 'esai' ? adminSoal('esai') : p3 === 'salin' ? adminSalinEsai() : p3 ? adminTesDetail('tulis', p3) : adminTes('tulis');
        case 'kraepelin': if (S.ujian.krpAktif) return p3 ? adminTesDetail('kraepelin', p3) : adminTes('kraepelin'); break;
        case 'rekap': return adminRekap();
        default:
      }
      location.replace(beranda()); return undefined;
    }
    if (S.kedudukan === 'penguji') {
      const ds = tesPenguji();
      if (!S.pid || !ds.length) return kerangka(`<div class="kotak"><div class="card"><h2>${S.pid ? 'Belum ada tes yang ditugaskan' : 'Belum ada ujian yang dibuka'}</h2><p>${S.pid ? 'Minta admin mencentang tes yang Anda uji di Pengaturan, Panitia dan penguji. Setelah itu muat ulang halaman ini.' : 'Halaman penguji muncul setelah admin membuat ujian.'}</p></div></div>`);
      if (p1 === 'p' && ds.some(([k]) => k === p2)) return halamanPenguji(p2, p3);
      location.replace(beranda()); return undefined;
    }
    if (S.kedudukan === 'lain') return kerangka(`<div class="kotak"><div class="card"><h2>Akun ini bukan akun peserta</h2><p>Aplikasi ujian dipakai oleh admin, panitia, penguji, dan peserta. Akun pelatih dan operator tetap digunakan di aplikasi ${esc(S.web.namaTim)}.</p><a class="btn alt" href="#/keluar">Keluar</a></div></div>`);
    if (S.prof.wajibGantiSandi) return halamanGantiSandi();
    if (!S.pid) return kerangka('<div class="kotak"><div class="card"><h2>Belum ada ujian yang dibuka</h2><p>Akun Anda sudah siap. Pendaftaran muncul di sini setelah panitia membuka ujian.</p><button id="segar">Periksa lagi</button></div></div>'), $('#segar').addEventListener('click', () => location.reload());
    if (!S.peserta) return S.atlet ? halamanDaftarUjian() : halamanDaftar();
    if (!S.peserta.naikKe && S.atlet) return halamanDaftarUjian(); // pendaftar versi lama belum mengisi "naik ke"
    if (p1 === 'absen' && p2 && p3) return prosesKode(p2, p3);
    switch (p1 === 'a' ? p2 : '') {
      case 'absensi': return halamanAbsensiSaya();
      case 'tulis': return halamanTesSaya('tulis', p3);
      case 'kraepelin': if (S.ujian.krpAktif) return halamanTesSaya('kraepelin', p3); location.replace(beranda()); return undefined;
      case 'nilai': return halamanNilaiSaya();
      case 'profil': return halamanProfil();
      default: location.replace(beranda()); return undefined;
    }
  } catch (e) { toast(pesanError(e), true); }
  return undefined;
}
S.rute = rute; S.mulai = mulai;
window.addEventListener('hashchange', rute);

(async () => {
  try { await muatPublik(); } catch (e) {
    kerangka(`<div class="kotak"><div class="ban err">${esc(pesanError(e))}<br>Jika aplikasi baru dipasang, pastikan rules terbaru sudah di-Publish di Firebase.</div></div>`); return;
  }
  F.onAuthStateChanged(auth, (u) => {
    if (S.sibuk) return;
    if (u) mulai(u); else { S.user = null; S.prof = null; S.kedudukan = null; S.peserta = null; clearSubs(); rute(); }
  });
})();
