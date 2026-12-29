// Pengaman halaman tes. Mendeteksi: pindah aplikasi/tab, layar terkunci, keluar layar penuh, layar dibagi dua,
// jendela lain yang mengambil fokus, dan pindah halaman. Browser tidak bisa mendeteksi tangkapan layar atau
// semua asisten AI bawaan HP, jadi pengawas tetap diperlukan.
export const bisaPenuh = () => !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
const elPenuh = () => document.fullscreenElement || document.webkitFullscreenElement;
export async function masukPenuh() {
  const el = document.documentElement;
  try { if (elPenuh()) return; if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' }); else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen(); } catch (e) { /* perangkat tanpa layar penuh, mis. iPhone */ }
}
export function keluarPenuh() { try { if (document.fullscreenElement) document.exitFullscreen(); else if (document.webkitFullscreenElement) document.webkitExitFullscreen(); } catch (e) { /* abaikan */ } }

export function mulaiJaga(onKeluar) {
  let aktif = true, siap = false, luas = 0, wake = null; const lepas = [];
  const pasang = (t, n, f, o) => { t.addEventListener(n, f, o); lepas.push(() => t.removeEventListener(n, f, o)); };
  const berhenti = () => { aktif = false; lepas.forEach((f) => f()); if (wake) wake.release().catch(() => {}); document.body.classList.remove('sedang-tes'); };
  const keluar = (sebab) => { if (!aktif) return; berhenti(); onKeluar(sebab); };
  const cegah = (e) => e.preventDefault();
  document.body.classList.add('sedang-tes');
  // Layar tidak boleh meredup sendiri, karena layar mati dihitung keluar.
  const jagaLayar = async () => { try { if (navigator.wakeLock) wake = await navigator.wakeLock.request('screen'); if (!aktif && wake) wake.release(); } catch (e) { /* abaikan */ } };
  jagaLayar();
  pasang(document, 'visibilitychange', () => { if (document.hidden) keluar('Pindah aplikasi, tab, atau layar mati'); });
  pasang(window, 'pagehide', () => keluar('Halaman ditutup'));
  pasang(window, 'hashchange', () => keluar('Menekan tombol kembali atau pindah halaman'));
  pasang(window, 'blur', () => setTimeout(() => { if (aktif && siap && !document.hasFocus()) keluar('Jendela lain terbuka di atas tes'); }, 250));
  for (const n of ['fullscreenchange', 'webkitfullscreenchange']) pasang(document, n, () => { if (siap && penuh && !elPenuh()) keluar('Keluar dari layar penuh'); });
  pasang(window, 'resize', () => { if (siap && innerWidth * innerHeight < luas * 0.75) keluar('Layar dikecilkan atau dibagi dua'); });
  for (const n of ['contextmenu', 'copy', 'cut', 'selectstart', 'dragstart']) pasang(document, n, cegah);
  pasang(window, 'beforeunload', cegah);
  pasang(window, 'keyup', (e) => { if (e.key === 'PrintScreen') keluar('Menekan tombol tangkapan layar'); });
  // Beri waktu animasi layar penuh selesai sebelum ukuran dicatat.
  let penuh = false;
  setTimeout(() => {
    if (!aktif) return; siap = true; luas = innerWidth * innerHeight; penuh = !!elPenuh();
    if (!document.hasFocus()) keluar('Jendela lain terbuka di atas tes');
    else if (luas < screen.width * screen.height * 0.6 && matchMedia('(pointer: coarse)').matches) keluar('Layar dibagi dua');
  }, 1200);
  return berhenti;
}
