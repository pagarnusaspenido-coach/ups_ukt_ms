// Sertifikat A4 mendatar. Desainnya templat SVG atau gambar latar, sama seperti ID card.
import { F, S, logoUrl, namaRanting, muatSkrip, tglPanjang, tglIso, rd, esc, KATEGORI, kalimatUjian } from './state.js';
import { svgTata, tulis, kotak } from './tata.js';
import { isiTemplat, namaBerkas, nomorPeserta } from './idcard.js';

const { getDoc } = F, L = 1188, T = 840;
export const UKURAN_SERTIFIKAT = { L, T };
export const SERTIFIKAT_BAWAAN = { templat: '', latar: '', logoMs: true, logo: [], jabatanKiri: 'Ketua Pengurus Cabang', namaKiri: '', jabatanTengah: 'Pengurus Ranting', namaTengah: '', jabatanKanan: 'Ketua Panitia', namaKanan: '', ketKiri: '', nomorKiri: '', ketTengah: '', nomorTengah: '', ketKanan: '', nomorKanan: '' };
export async function muatSertifikat() {
  const d = await getDoc(rd('kartu', 'sertifikat')), x = d.exists() ? d.data() : {};
  // Versi sebelumnya hanya punya dua penanda tangan, ketua panitia di kiri. Namanya dipindah ke kanan.
  if (d.exists() && x.jabatanTengah === undefined) { const n = /ketua panitia/i.test(x.jabatanKiri || '') ? x.namaKiri || '' : ''; ['jabatanKiri', 'namaKiri', 'jabatanKanan', 'namaKanan'].forEach((k) => delete x[k]); x.namaKanan = n; }
  return { ...SERTIFIKAT_BAWAAN, ...x };
}
const Y_TTD = { JABATAN: 602, NAMA: 702 }, Y_LAMA = { JABATAN: 622, NAMA: 714 };
// Posisi yang disimpan sebelum ada baris keterangan dan NIP/NIA: kedua baris itu ditambahkan di bawah jabatan dan nama,
// mengikuti letak, warna, dan huruf yang sudah diatur admin.
function lengkapiTtd(tata) {
  if (tata.some((e) => /^(KET|NIP)_/.test(e.id))) return tata;
  return tata.flatMap((e) => {
    if (e.id === 'PREDIKAT' && e.y === 570) return [{ ...e, y: 557 }];
    const m = /^(JABATAN|NAMA)_(KIRI|TENGAH|KANAN)$/.exec(e.id); if (!m) return [e]; const [, jenis, sisi] = m, b = e.y === Y_LAMA[jenis] ? { ...e, y: Y_TTD[jenis] } : e, jab = jenis === 'JABATAN', n = sisi.toLowerCase(), besar = Math.max(8, Math.round(e.ukuran * (jab ? 0.9 : 0.72)));
    const id = `${jab ? 'KET' : 'NIP'}_${sisi}`; return [b, { ...b, id, nama: jab ? `Keterangan jabatan ${n}` : `NIP atau NIA ${n}`, isi: `{{${id}}}`, y: b.y + Math.round(besar * 1.2), ukuran: besar, tebal: false }];
  });
}
export function tataSertifikat() {
  const m = L * 0.92, g = '#22324a', ttd = (x, id, n) => [tulis(`JABATAN_${id}`, `Jabatan ${n}`, `{{JABATAN_${id}}}`, x, Y_TTD.JABATAN, 22, g, false, 340), tulis(`KET_${id}`, `Keterangan jabatan ${n}`, `{{KET_${id}}}`, x, Y_TTD.JABATAN + 24, 20, g, false, 340), tulis(`NAMA_${id}`, `Penanda tangan ${n}`, `{{NAMA_${id}}}`, x, Y_TTD.NAMA, 25, '#0a1a33', true, 340), tulis(`NIP_${id}`, `NIP atau NIA ${n}`, `{{NIP_${id}}}`, x, Y_TTD.NAMA + 23, 18, g, false, 340)];
  return [kotak('LOGO1', 'Logo 1', 72, 66, 116, 116), kotak('LOGO2', 'Logo 2', 1000, 66, 116, 116), kotak('LOGO3', 'Logo 3', 866, 66, 116, 116),
    tulis('JUDUL', 'Judul', 'SERTIFIKAT', 594, 142, 66), tulis('UJIAN', 'Nama ujian', '{{UJIAN}}', 594, 184, 27, '#44536b', false, 640), tulis('KEPADA', 'Diberikan kepada', 'Diberikan kepada', 594, 246, 23, '#5a6a82', false),
    tulis('NAMA', 'Nama peserta', '{{NAMA}}', 594, 310, 58, '#0a1a33', true, m), tulis('RANTING', 'Ranting', '{{RANTING}}', 594, 370, 26, '#44536b', false, m), tulis('LULUS', 'Dinyatakan lulus', 'dinyatakan lulus', 594, 428, 25, g, false),
    tulis('KETERANGAN', 'Keterangan ujian', '{{KETERANGAN}}', 594, 474, 34, '#0a1a33', true, m), tulis('TEMPAT', 'Tempat dan tanggal', '{{TEMPAT_TANGGAL}}', 594, 516, 23, g, false, m), tulis('PREDIKAT', 'Predikat', 'dengan predikat {{PREDIKAT}}', 594, 557, 30, '#8a5f00', true, m),
    ...ttd(220, 'KIRI', 'kiri'), ...ttd(594, 'TENGAH', 'tengah'), ...ttd(968, 'KANAN', 'kanan')];
}
const bungkus = (isi) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L} ${T}" width="${L}" height="${T}" font-family="'Segoe UI', Roboto, Helvetica, Arial, sans-serif">${isi}</svg>`;
const dekor = `<defs><linearGradient id="malam" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0a1a33"/><stop offset="1" stop-color="#163a70"/></linearGradient></defs>
  <rect width="${L}" height="${T}" fill="#ffffff"/>
  <path d="M0 0 H${L} V18 L0 46 Z" fill="#e8b130"/><path d="M0 0 H${L} V8 L0 34 Z" fill="url(#malam)"/>
  <g fill="none" stroke="#0a1a33" stroke-opacity="0.045" stroke-width="26"><path d="M-40 760 L190 200"/><path d="M30 760 L260 200"/><path d="M928 760 L1158 200"/><path d="M998 760 L1228 200"/></g>
  <rect x="444" y="328" width="300" height="5" rx="2.5" fill="#e8b130"/>
  <path d="M0 772 L${L} 738 V750 L0 784 Z" fill="#e8b130"/><path d="M0 784 L${L} 750 V${T} H0 Z" fill="url(#malam)"/>`;
const nomorBawah = { ...tulis('NOMOR', 'Nomor peserta', 'No. peserta {{NOMOR}}', 72, 822, 20, '#ffffff', false, 0, 'start') };
export const latarSertifikat = (k) => (k.latar ? `<image x="0" y="0" width="${L}" height="${T}" preserveAspectRatio="xMidYMid slice" href="${esc(k.latar)}"/>` : dekor);
// Di atas gambar latar sendiri, nomor peserta disembunyikan dahulu karena warnanya putih.
export const tataSertifikatSekarang = (k) => (k.tata && k.tata.length ? lengkapiTtd(k.tata) : [...tataSertifikat(), { ...nomorBawah, tampil: !k.latar }]);
export const contohSertifikat = () => bungkus(`${dekor}\n  ${svgTata([...tataSertifikat(), nomorBawah], { tanda: true })}`);
export const predikat = (k) => { const x = KATEGORI.find(([, a]) => a === k); return x ? `${x[2]} (${k})` : '-'; };
export function dataSertifikat(p, kategori, tanggal, k) {
  const u = S.ujian, tgl = tanggal ? tglPanjang(tglIso(tanggal)) : u.tanggal ? tglPanjang(u.tanggal) : '';
  return { NAMA: p.nama, NOMOR: nomorPeserta(p), RANTING: namaRanting(p.ranting), SABUK: p.sabuk, NAIK_KE: p.naikKe || '-', KETERANGAN: kalimatUjian(p), UJIAN: u.nama, LOKASI: u.lokasi, TANGGAL: tgl, PREDIKAT: predikat(kategori),
    TEMPAT_TANGGAL: [u.lokasi ? `di ${u.lokasi}` : '', tgl ? `pada tanggal ${tgl}` : ''].filter(Boolean).join(' '),
    JABATAN_KIRI: k.jabatanKiri, NAMA_KIRI: k.namaKiri, JABATAN_TENGAH: k.jabatanTengah, NAMA_TENGAH: k.namaTengah, JABATAN_KANAN: k.jabatanKanan, NAMA_KANAN: k.namaKanan,
    KET_KIRI: k.ketKiri, NIP_KIRI: k.nomorKiri, KET_TENGAH: k.ketTengah, NIP_TENGAH: k.nomorTengah, KET_KANAN: k.ketKanan, NIP_KANAN: k.nomorKanan };
}

// Templat yang diunduh dari versi sebelumnya masih memakai kalimat kenaikan tingkat untuk semua peserta.
const perbaruiKalimat = (s) => (s || '').replace('dinyatakan lulus ujian kenaikan tingkat', 'dinyatakan lulus').replace(/dari tingkatan \{\{SABUK\}\} ke \{\{NAIK_KE\}\}/, '{{KETERANGAN}}');

const muat = async (src) => { const i = new Image(); i.src = src; await i.decode(); return i; };
// tanggal: Date absensi pertama; bila belum ada sesi, dipakai tanggal ujian.
export async function gambarSertifikat(p, kategori, tanggal, k) {
  const logo = [...(k.logoMs ? [logoUrl()] : []), ...k.logo].slice(0, 3), h = isiTemplat(perbaruiKalimat(k.templat) || bungkus(`${latarSertifikat(k)}${svgTata(tataSertifikatSekarang(k))}`), dataSertifikat(p, kategori, tanggal, k), '', logo), c = document.createElement('canvas'); c.width = 2376; c.height = 1680;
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
