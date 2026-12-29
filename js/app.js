// Pintu masuk: sesi login, penentuan peran, dan perpindahan halaman.
import { F, S, $, esc, toast, pesanError, clearSubs, kerangka, muatPublik, auth, db, beranda, rd, isi } from './state.js';
import { halamanMasuk, halamanDaftar, halamanLupa, halamanGantiSandi, halamanLengkapi, halamanDaftarUjian, pesanMasuk } from './halaman-auth.js';
import { halamanProfil, halamanNilaiSaya } from './peserta-profil.js';
import { halamanAbsensiSaya, prosesKode } from './peserta-absensi.js';
import { halamanTesSaya } from './peserta-tes.js';
import { adminPeserta } from './admin-peserta.js';
import { adminAbsensi, adminAbsensiDetail } from './admin-absensi.js';
import { adminNilai } from './admin-nilai.js';
import { adminTes, adminTesDetail, adminSoal, mulaiPantau, hentikanPantau } from './admin-tes.js';
import { adminRekap } from './admin-rekap.js';
import { adminAtur } from './admin-atur.js';

const { doc, getDoc } = F;
const TUJUAN = 'ujian_tujuan'; // alamat QR yang dibuka sebelum login

const profilLengkap = (a) => (a.profilLengkap === true || (a.profilLengkap === undefined && !!a.tglLahir)) && !!a.sabuk;

export async function mulai(user) {
  S.user = user; S.prof = null; S.atlet = null; S.peserta = null; S.kedudukan = null;
  try {
    const p = await getDoc(doc(db, 'users', user.uid));
    S.prof = p.exists() ? p.data() : { nama: user.email, email: user.email, role: 'anggota', baru: true };
    if (S.prof.role === 'admin') { S.kedudukan = 'admin'; if (S.pid) mulaiPantau(); }
    else if (S.prof.role !== 'anggota') S.kedudukan = 'lain';
    else {
      const a = await getDoc(doc(db, 'anggota', user.uid));
      if (a.exists()) {
        S.atlet = isi(a);
        if (S.atlet.status === 'blacklist') { await keluar('Akun ini tidak dapat digunakan. Hubungi pelatih atau admin.'); return; }
        S.kedudukan = profilLengkap(S.atlet) ? 'peserta' : 'lengkapi';
      } else {
        const pl = await getDoc(doc(db, 'pelatih', user.uid)).catch(() => null);
        S.kedudukan = pl && pl.exists() ? 'lain' : 'lengkapi';
      }
      if (S.kedudukan === 'peserta' && S.pid) { const ps = await getDoc(rd('peserta', user.uid)); S.peserta = ps.exists() ? isi(ps) : null; }
    }
  } catch (e) { kerangka(`<div class="kotak"><div class="ban err">${esc(pesanError(e))}</div><button id="ulang">Coba lagi</button></div>`); $('#ulang').onclick = () => location.reload(); return; }
  pesanMasuk.teks = '';
  const t = sessionStorage.getItem(TUJUAN);
  if (t && S.peserta) { sessionStorage.removeItem(TUJUAN); if (location.hash !== t) { location.hash = t; return; } }
  rute();
}
async function keluar(pesan = '') {
  hentikanPantau(); clearSubs();
  S.user = null; S.prof = null; S.kedudukan = null; S.atlet = null; S.peserta = null;
  pesanMasuk.teks = pesan; pesanMasuk.err = !!pesan;
  await F.signOut(auth); location.hash = '#/masuk'; rute();
}

async function rute() {
  if (S.tesAktif) return; // saat tes berjalan, perpindahan halaman ditangani pengaman tes
  clearSubs();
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
    if (S.kedudukan === 'admin') {
      if (!S.pid || p2 === 'atur') return adminAtur();
      switch (p1 === 'admin' ? p2 : '') {
        case 'absensi': return p3 ? adminAbsensiDetail(p3) : adminAbsensi();
        case 'fisik': case 'teknik': case 'seni': return adminNilai(p2);
        case 'tulis': return p3 === 'soal' ? adminSoal() : p3 ? adminTesDetail('tulis', p3) : adminTes('tulis');
        case 'kraepelin': return p3 ? adminTesDetail('kraepelin', p3) : adminTes('kraepelin');
        case 'rekap': return adminRekap();
        case 'peserta': return adminPeserta();
        default: location.replace(beranda()); return undefined;
      }
    }
    if (S.kedudukan === 'lain') return kerangka(`<div class="kotak"><div class="card"><h2>Akun ini bukan akun peserta</h2><p>Aplikasi ujian dipakai oleh admin dan atlet. Akun pelatih dan operator tetap digunakan di aplikasi ${esc(S.web.namaTim)}.</p><a class="btn alt" href="#/keluar">Keluar</a></div></div>`);
    if (S.prof.wajibGantiSandi) return halamanGantiSandi();
    if (S.kedudukan === 'lengkapi') return halamanLengkapi();
    if (!S.pid) return kerangka('<div class="kotak"><div class="card"><h2>Belum ada ujian yang dibuka</h2><p>Akun Anda sudah siap. Pendaftaran muncul di sini setelah panitia membuka ujian.</p><button id="segar">Periksa lagi</button></div></div>'), $('#segar').addEventListener('click', () => location.reload());
    if (!S.peserta) return halamanDaftarUjian();
    if (p1 === 'absen' && p2 && p3) return prosesKode(p2, p3);
    switch (p1 === 'a' ? p2 : '') {
      case 'absensi': return halamanAbsensiSaya();
      case 'tulis': return halamanTesSaya('tulis', p3);
      case 'kraepelin': return halamanTesSaya('kraepelin', p3);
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
