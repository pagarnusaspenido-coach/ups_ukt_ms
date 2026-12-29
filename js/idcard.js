// ID card peserta: digambar di canvas (9 x 13 cm), lalu diunduh sebagai PDF.
import { S, logoUrl, namaRanting, gambarAman, muatSkrip, tglPanjang } from './state.js';

const muat = (src) => new Promise((res) => { if (!src) { res(null); return; } const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
export const nomorPeserta = (p) => (p.nomor ? String(p.nomor).padStart(3, '0') : '-');
function muatTeks(g, t, x, y, maks, ukuran, tebal = 700) {
  do { g.font = `${tebal} ${ukuran}px "Segoe UI",Roboto,Arial,sans-serif`; ukuran -= 2; } while (g.measureText(t).width > maks && ukuran > 18);
  g.fillText(t, x, y);
}
export async function gambarKartu(p, foto) {
  const c = document.createElement('canvas'); c.width = 900; c.height = 1300; const g = c.getContext('2d'); g.textAlign = 'center';
  const [lg, ft] = await Promise.all([muat(logoUrl()), muat(gambarAman(foto))]);
  g.fillStyle = '#fff'; g.fillRect(0, 0, 900, 1300);
  g.fillStyle = '#0b1f3a'; g.fillRect(0, 0, 900, 330); g.fillRect(0, 1190, 900, 110);
  if (lg) g.drawImage(lg, 395, 34, 110, 110);
  g.fillStyle = '#fff'; muatTeks(g, S.ujian.nama || 'Ujian', 450, 210, 820, 46, 800);
  muatTeks(g, [S.ujian.tanggal ? tglPanjang(S.ujian.tanggal) : '', S.ujian.lokasi].filter(Boolean).join(' · ') || S.web.namaTim, 450, 268, 820, 30, 500);
  // foto 3:4, dipotong di tengah
  const [fx, fy, fw, fh] = [285, 370, 330, 420];
  g.fillStyle = '#eef3fb'; g.fillRect(fx, fy, fw, fh);
  if (ft) { const sk = Math.max(fw / ft.width, fh / ft.height), w = fw / sk, h = fh / sk; g.drawImage(ft, (ft.width - w) / 2, (ft.height - h) / 2, w, h, fx, fy, fw, fh); }
  g.strokeStyle = '#0b1f3a'; g.lineWidth = 6; g.strokeRect(fx, fy, fw, fh);
  g.fillStyle = '#12202f'; muatTeks(g, p.nama, 450, 875, 820, 58, 800);
  g.fillStyle = '#5b6b80'; muatTeks(g, namaRanting(p.ranting), 450, 935, 820, 38, 500); muatTeks(g, `Tingkatan ${p.sabuk}`, 450, 990, 820, 38, 600);
  g.fillStyle = '#0b1f3a'; muatTeks(g, nomorPeserta(p), 450, 1145, 600, 140, 800);
  g.fillStyle = '#fff'; muatTeks(g, 'PESERTA', 450, 1262, 600, 48, 800);
  return c;
}
export const namaBerkas = (s) => String(s).normalize('NFKD').replace(/[^A-Za-z0-9 ]/g, '').trim().replace(/\s+/g, '-') || 'berkas';
export async function unduhKartu(p, foto) {
  const [c] = await Promise.all([gambarKartu(p, foto), muatSkrip('jspdf.umd.min.js')]);
  const d = new window.jspdf.jsPDF({ unit: 'mm', format: [90, 130] });
  d.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 90, 130); d.save(`ID-Card-${namaBerkas(p.nama)}.pdf`);
}
