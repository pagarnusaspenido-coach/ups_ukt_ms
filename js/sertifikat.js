// Sertifikat A4 mendatar. Desainnya templat SVG atau gambar latar, sama seperti ID card.
import { F, S, logoUrl, namaRanting, muatSkrip, tglPanjang, tglIso, rd, esc, KATEGORI, kalimatUjian } from './state.js';
import { isiTemplat, namaBerkas, nomorPeserta } from './idcard.js';

const { getDoc } = F, L = 1188, T = 840;
export const SERTIFIKAT_BAWAAN = { templat: '', latar: '', logoMs: true, logo: [], jabatanKiri: 'Ketua panitia', namaKiri: '', jabatanKanan: 'Pelatih', namaKanan: '' };
export async function muatSertifikat() { const d = await getDoc(rd('kartu', 'sertifikat')); return { ...SERTIFIKAT_BAWAAN, ...(d.exists() ? d.data() : {}) }; }

const t = (x, y, s, isi, warna = '#0a1a33', tebal = 700, rata = 'middle') => `<text x="${x}" y="${y}" font-size="${s}" font-weight="${tebal}" fill="${warna}" text-anchor="${rata}">${isi}</text>`;
const kotak = (n, x) => `<rect id="LOGO${n}" x="${x}" y="66" width="116" height="116" fill="#dfe5ee"/>`;
const kolom = () => `${kotak(1, 72)}${kotak(2, 1000)}${kotak(3, 866)}
  ${t(594, 142, 66, 'SERTIFIKAT', '#0a1a33', 800)}${t(594, 184, 27, '{{UJIAN}}', '#44536b', 600)}
  ${t(594, 246, 23, 'Diberikan kepada', '#5a6a82', 500)}${t(594, 310, 58, '{{NAMA}}', '#0a1a33', 800)}
  <rect x="444" y="328" width="300" height="5" rx="2.5" fill="#e8b130"/>${t(594, 370, 26, '{{RANTING}}', '#44536b', 500)}
  ${t(594, 428, 25, 'dinyatakan lulus', '#22324a', 500)}${t(594, 474, 34, '{{KETERANGAN}}', '#0a1a33', 800)}
  ${t(594, 516, 23, '{{TEMPAT_TANGGAL}}', '#22324a', 500)}${t(594, 570, 30, 'dengan predikat {{PREDIKAT}}', '#8a5f00', 800)}
  ${t(250, 622, 22, '{{JABATAN_KIRI}}', '#22324a', 500)}${t(250, 714, 25, '{{NAMA_KIRI}}')}${t(938, 622, 22, '{{JABATAN_KANAN}}', '#22324a', 500)}${t(938, 714, 25, '{{NAMA_KANAN}}')}`;
const bungkus = (isi) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L} ${T}" width="${L}" height="${T}" font-family="'Segoe UI', Roboto, Helvetica, Arial, sans-serif">${isi}</svg>`;
export const contohSertifikat = () => bungkus(`<defs><linearGradient id="malam" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0a1a33"/><stop offset="1" stop-color="#163a70"/></linearGradient></defs>
  <rect width="${L}" height="${T}" fill="#ffffff"/>
  <path d="M0 0 H${L} V18 L0 46 Z" fill="#e8b130"/><path d="M0 0 H${L} V8 L0 34 Z" fill="url(#malam)"/>
  <g fill="none" stroke="#0a1a33" stroke-opacity="0.045" stroke-width="26"><path d="M-40 760 L190 200"/><path d="M30 760 L260 200"/><path d="M928 760 L1158 200"/><path d="M998 760 L1228 200"/></g>
  <path d="M0 772 L${L} 738 V750 L0 784 Z" fill="#e8b130"/><path d="M0 784 L${L} 750 V${T} H0 Z" fill="url(#malam)"/>
  ${kolom()}${t(72, 822, 20, 'No. peserta {{NOMOR}}', '#ffffff', 600, 'start')}`);
export const latarSertifikat = (src) => bungkus(`<image x="0" y="0" width="${L}" height="${T}" preserveAspectRatio="xMidYMid slice" href="${esc(src)}"/>${kolom()}`);
// Templat yang diunduh dari versi sebelumnya masih memakai kalimat kenaikan tingkat untuk semua peserta.
const perbaruiKalimat = (s) => (s || '').replace('dinyatakan lulus ujian kenaikan tingkat', 'dinyatakan lulus').replace(/dari tingkatan \{\{SABUK\}\} ke \{\{NAIK_KE\}\}/, '{{KETERANGAN}}');
export const predikat = (k) => { const x = KATEGORI.find(([, a]) => a === k); return x ? `${x[2]} (${k})` : '-'; };

const muat = async (src) => { const i = new Image(); i.src = src; await i.decode(); return i; };
// tanggal: Date absensi pertama; bila belum ada sesi, dipakai tanggal ujian.
export async function gambarSertifikat(p, kategori, tanggal, k) {
  const u = S.ujian, tgl = tanggal ? tglPanjang(tglIso(tanggal)) : u.tanggal ? tglPanjang(u.tanggal) : '', logo = [...(k.logoMs ? [logoUrl()] : []), ...k.logo].slice(0, 3);
  const data = { NAMA: p.nama, NOMOR: nomorPeserta(p), RANTING: namaRanting(p.ranting), SABUK: p.sabuk, NAIK_KE: p.naikKe || '-', KETERANGAN: kalimatUjian(p), UJIAN: u.nama, LOKASI: u.lokasi, TANGGAL: tgl, PREDIKAT: predikat(kategori),
    TEMPAT_TANGGAL: [u.lokasi ? `di ${u.lokasi}` : '', tgl ? `pada tanggal ${tgl}` : ''].filter(Boolean).join(' '), JABATAN_KIRI: k.jabatanKiri, NAMA_KIRI: k.namaKiri, JABATAN_KANAN: k.jabatanKanan, NAMA_KANAN: k.namaKanan };
  const h = isiTemplat(perbaruiKalimat(k.templat) || (k.latar ? latarSertifikat(k.latar) : contohSertifikat()), data, '', logo), c = document.createElement('canvas'); c.width = 2376; c.height = 1680;
  const src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(h.svg), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  let i = await muat(src); if (/^((?!chrome|android).)*safari/i.test(navigator.userAgent)) { await new Promise((r) => setTimeout(r, 300)); i = await muat(src); }
  const sk = Math.min(c.width / h.w, c.height / h.h); g.drawImage(i, (c.width - h.w * sk) / 2, (c.height - h.h * sk) / 2, h.w * sk, h.h * sk); return c;
}
export async function unduhSertifikat(p, kategori, tanggal) {
  const k = await muatSertifikat(), [c] = await Promise.all([gambarSertifikat(p, kategori, tanggal, k), muatSkrip('jspdf.umd.min.js')]), d = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
  d.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 297, 210); d.save(`Sertifikat-${namaBerkas(p.nama)}.pdf`);
}
// Banyak sertifikat dalam satu PDF, satu halaman per peserta. ds: [{p, kategori}].
export async function unduhBanyak(ds, tanggal, nama, saatMaju) {
  const k = await muatSertifikat(); await muatSkrip('jspdf.umd.min.js'); const d = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape', compress: true });
  for (let i = 0; i < ds.length; i++) { saatMaju(i + 1); const c = await gambarSertifikat(ds[i].p, ds[i].kategori, tanggal, k); if (i) d.addPage(); d.addImage(c.toDataURL('image/jpeg', 0.82), 'JPEG', 0, 0, 297, 210); c.width = 0; await new Promise((r) => setTimeout(r, 0)); }
  d.save(`${nama}.pdf`);
}
