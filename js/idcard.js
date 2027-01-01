// ID card. Desain berupa templat SVG (posisi logo, foto, dan tulisan ditentukan desainer) atau gambar latar PNG/JPG.
import { svgTata, tulis, kotak } from './tata.js';
import { F, S, logoUrl, namaRanting, gambarAman, muatSkrip, tglPanjang, rd, esc } from './state.js';

const { getDoc } = F;
export const nomorPeserta = (p) => (p.nomor ? String(p.nomor).padStart(3, '0') : '-');
export const namaBerkas = (s) => String(s).normalize('NFKD').replace(/[^A-Za-z0-9 ]/g, '').trim().replace(/\s+/g, '-') || 'berkas';
export const KARTU_BAWAAN = { templat: '', latar: '', logoMs: true, logo: [] };
export async function muatKartu() {
  const d = await getDoc(rd('kartu', 'desain')); const k = { ...KARTU_BAWAAN, ...(d.exists() ? d.data() : {}) };
  if (desainSama(k.templat)) { k.templat = ''; k.latar = ''; k.tata = null; }
  // Posisi yang disimpan untuk desain bawaan versi lama tidak cocok dengan desain sekarang.
  if (!k.templat && !k.latar && k.tata && !k.tata.some((e) => e.id === 'KARTU')) k.tata = null;
  return k;
}

const L = 900, T = 1300;
export const UKURAN_KARTU = { L, T };
// Tata letak awal di atas gambar latar sendiri. n = jumlah logo, supaya logo berada di tengah selama posisinya belum diatur sendiri.
export function tataKartu(n, gelap = '#ffffff') {
  const w = 110, j = 26, x0 = (L - n * w - (n - 1) * j) / 2, m = L * 0.92;
  return [1, 2, 3].map((i) => kotak(`LOGO${i}`, `Logo ${i}`, x0 + (i - 1) * (w + j), 34, w, w)).concat([
    tulis('UJIAN', 'Nama ujian', '{{UJIAN}}', 450, 212, 46, gelap, true, m), tulis('TANGGAL', 'Tanggal dan lokasi', '{{TANGGAL_LOKASI}}', 450, 268, 30, gelap, false, m), kotak('FOTO', 'Foto', 285, 370, 330, 420),
    tulis('NAMA', 'Nama peserta', '{{NAMA}}', 450, 875, 58, '#12202f', true, m), tulis('RANTING', 'Ranting', '{{RANTING}}', 450, 935, 38, '#41506a', false, m),
    tulis('SABUK', 'Sabuk dan naik ke', '{{SABUK}} ke {{NAIK_KE}}', 450, 990, 38, '#41506a', true, m), tulis('NOMOR', 'Nomor peserta', '{{NOMOR}}', 450, 1145, 140, '#0b1f3a', true, m)]);
}
const bungkus = (isi) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${L} ${T}" width="${L}" height="${T}">${isi}</svg>`;
const dekor = `<defs><linearGradient id="malam" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0a1a33"/><stop offset="1" stop-color="#163a70"/></linearGradient><clipPath id="miring"><path d="M0 470 L900 340 L900 730 L0 860 Z"/></clipPath></defs>
  <rect width="${L}" height="${T}" fill="#ffffff"/>
  <path d="M0 446 L900 316 L900 340 L0 470 Z" fill="#e8b130"/><path d="M0 470 L900 340 L900 730 L0 860 Z" fill="url(#malam)"/>
  <g clip-path="url(#miring)" fill="none" stroke="#ffffff" stroke-opacity="0.09" stroke-width="30"><path d="M-60 900 L170 300"/><path d="M10 900 L240 300"/><path d="M80 900 L310 300"/><path d="M660 900 L890 300"/><path d="M730 900 L960 300"/><path d="M800 900 L1030 300"/></g>
  <rect x="60" y="1000" width="340" height="112" rx="20" fill="#eef2f8"/><rect x="500" y="1000" width="340" height="112" rx="20" fill="#fdf3d9"/>
  <path d="M424 1056 H470 M452 1036 L474 1056 L452 1076" fill="none" stroke="#e8b130" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M0 1160 L900 1130 L900 1142 L0 1172 Z" fill="#e8b130"/><path d="M0 1172 L900 1142 L900 1300 L0 1300 Z" fill="url(#malam)"/>`;
// Tata letak desain bawaan (biru tua dan emas, senada dengan sertifikat).
function tataBawaan() {
  const m = L * 0.92, g = '#0a1a33', a = '#44536b';
  return [kotak('LOGO1', 'Logo 1', 46, 40, 140, 140), kotak('LOGO2', 'Logo 2', 714, 40, 140, 140), kotak('LOGO3', 'Logo 3', 200, 60, 100, 100),
    tulis('KARTU', 'Tulisan Kartu tanda', 'Kartu tanda', 450, 92, 30, '#5a6a82', false), tulis('PESERTA', 'Tulisan PESERTA', 'PESERTA', 450, 152, 62, g),
    tulis('UJIAN', 'Nama ujian', '{{UJIAN}}', 450, 244, 46, g, true, m), tulis('TANGGAL', 'Tanggal', '{{TANGGAL}}', 450, 290, 29, a, false, m), { ...kotak('FOTO', 'Foto', 275, 372, 350, 450), bulat: 26 },
    tulis('NAMA', 'Nama peserta', '{{NAMA}}', 450, 916, 62, g, true, m), tulis('RANTING', 'Ranting', '{{RANTING}}', 450, 966, 34, a, false, m),
    tulis('J_SABUK', 'Tulisan Sabuk sekarang', 'Sabuk sekarang', 230, 1036, 23, '#5a6a82', false, 320), tulis('SABUK', 'Sabuk sekarang', '{{SABUK}}', 230, 1088, 44, g, true, 320),
    tulis('J_NAIK', 'Tulisan Naik ke', 'Naik ke', 670, 1036, 23, '#6f5a1d', false, 320), tulis('NAIK', 'Naik ke', '{{NAIK_KE}}', 670, 1088, 44, g, true, 320),
    tulis('J_NOMOR', 'Tulisan Nomor peserta', 'Nomor peserta', 60, 1234, 32, '#ffffff', true, 520, 'start'), tulis('LOKASI', 'Lokasi', '{{LOKASI}}', 60, 1272, 25, '#c3d0e6', false, 540, 'start'), tulis('NOMOR', 'Nomor peserta', '{{NOMOR}}', 840, 1276, 116, '#ffffff', true, 0, 'end')];
}
// Berkas Desain-ID-Card.svg yang dahulu diunggah sama persis dengan desain bawaan, jadi dipindahkan ke sini supaya posisinya bisa diatur.
export const desainSama = (t) => { let h = 5381; for (const c of ((t || '').match(/ (?:x|y|d|width|height|font-size|fill)="[^"]*"/g) || []).join('')) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return h === 3203530945; };
export const latarKartu = (k) => (k.latar ? `<image x="0" y="0" width="${L}" height="${T}" preserveAspectRatio="xMidYMid slice" href="${esc(k.latar)}"/>` : dekor);
export const templatContoh = () => bungkus(`${dekor}\n  ${svgTata(tataBawaan(), { tanda: true })}`);
export const jumlahLogo = (k) => Math.min(3, (k.logoMs ? 1 : 0) + k.logo.length);
export const tataSekarang = (k) => (k.tata && k.tata.length ? k.tata : !k.latar ? tataBawaan() : tataKartu(jumlahLogo(k), k.teksPutih === false ? '#0b1f3a' : '#ffffff'));
export function dataKartu(p) {
  const u = S.ujian;
  return { NAMA: p.nama, NOMOR: nomorPeserta(p), RANTING: namaRanting(p.ranting), SABUK: p.sabuk, NAIK_KE: p.naikKe || '-', UJIAN: u.nama, TANGGAL: u.tanggal ? tglPanjang(u.tanggal) : '', LOKASI: u.lokasi, TANGGAL_LOKASI: [u.tanggal ? tglPanjang(u.tanggal) : '', u.lokasi].filter(Boolean).join(' · ') };
}
export const isiPenanda = (t, data) => t.replace(/\{\{\s*([A-Z_]+)\s*\}\}/gi, (m, k) => data[k.toUpperCase()] ?? '');

// Templat dari luar dibersihkan: tanpa skrip, tanpa alamat luar.
export function bacaTemplat(teks) {
  const d = new DOMParser().parseFromString(teks, 'image/svg+xml'), s = d.documentElement;
  if (d.querySelector('parsererror') || s.localName !== 'svg') throw new Error('Berkas SVG tidak valid.');
  s.querySelectorAll('script,foreignObject,iframe,animate,set,animateTransform,animateMotion,a,use[href^="http"]').forEach((e) => (e.localName === 'a' ? e.replaceWith(...e.childNodes) : e.remove()));
  s.querySelectorAll('style').forEach((e) => { e.textContent = e.textContent.replace(/@import[^;]*;?/g, '').replace(/url\((?!['"]?#)[^)]*\)/g, 'none'); });
  [s, ...s.querySelectorAll('*')].forEach((e) => [...e.attributes].forEach((a) => {
    const v = a.value.trim(); if (/^on/i.test(a.name) || (/(^|:)href$/i.test(a.name) && !/^(#|data:image\/(png|jpe?g|webp);)/i.test(v)) || /url\((?!['"]?#)/i.test(v)) e.removeAttribute(a.name);
  }));
  if (!s.getAttribute('viewBox')) { const w = parseFloat(s.getAttribute('width')), h = parseFloat(s.getAttribute('height')); if (!w || !h) throw new Error('Ukuran gambar SVG tidak ditemukan (viewBox).'); s.setAttribute('viewBox', `0 0 ${w} ${h}`); }
  return s;
}
export function isiTemplat(teks, data, foto, logo) {
  const s = document.importNode(bacaTemplat(teks), true), vb = s.getAttribute('viewBox').split(/[\s,]+/).map(Number), kotak = document.createElement('div');
  kotak.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden'; s.setAttribute('width', vb[2]); s.setAttribute('height', vb[3]); kotak.append(s); document.body.append(kotak);
  try {
    const ganti = (el, src, mode) => {
      if (!src) { el.remove(); return; } let k; try { k = el.getBBox(); } catch (e) { return; }
      const i = document.createElementNS('http://www.w3.org/2000/svg', 'image'); Object.entries({ x: k.x, y: k.y, width: k.width, height: k.height, preserveAspectRatio: mode, href: src }).forEach(([a, v]) => i.setAttribute(a, v)); i.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', src);
      if (el.getAttribute('transform')) i.setAttribute('transform', el.getAttribute('transform')); el.replaceWith(i);
    };
    s.querySelectorAll('[id]').forEach((el) => { const id = el.id.toUpperCase(), g = /^LOGO[ _-]?([123])/.exec(id); if (g) ganti(el, logo[g[1] - 1], 'xMidYMid meet'); else if (/^FOTO/.test(id)) { if (foto) ganti(el, foto, 'xMidYMid slice'); } });
    const isi = (t) => isiPenanda(t, data);
    s.querySelectorAll('text').forEach((t) => { if (/^(FOTO|LOGO ?[123])$/i.test(t.textContent.trim())) t.remove(); }); // tulisan penanda di contoh
    s.querySelectorAll('text').forEach((t) => {
      if (!/\{\{/.test(t.textContent)) return; const w = document.createTreeWalker(t, NodeFilter.SHOW_TEXT), ns = []; while (w.nextNode()) ns.push(w.currentNode);
      if (ns.every((n) => (n.data.match(/\{\{/g) || []).length === (n.data.match(/\}\}/g) || []).length)) ns.forEach((n) => { n.data = isi(n.data); });
      else { ns[0].data = isi(t.textContent); ns.slice(1).forEach((n) => { n.data = ''; }); } // program desain kadang memecah tulisan
      // Nama panjang dikecilkan agar tidak keluar dari kartu.
      const maks = Math.min(vb[2] * 0.92, Number(t.dataset.lebar) || Infinity), p = t.getComputedTextLength(); if (p > maks) { const f = maks / p; [t, ...t.querySelectorAll('tspan')].forEach((e) => { const u = parseFloat(getComputedStyle(e).fontSize); e.dataset.u = u * f; }); [t, ...t.querySelectorAll('tspan')].forEach((e) => { e.style.fontSize = `${e.dataset.u}px`; e.removeAttribute('data-u'); }); }
    });
    return { svg: new XMLSerializer().serializeToString(s), w: vb[2], h: vb[3] };
  } finally { kotak.remove(); }
}
const muat = async (src) => { const i = new Image(); i.src = src; await i.decode(); return i; };
export async function gambarKartu(p, foto, k) {
  const logo = [...(k.logoMs ? [logoUrl()] : []), ...k.logo].slice(0, 3), h = isiTemplat(k.templat || bungkus(`${latarKartu(k)}${svgTata(tataSekarang(k))}`), dataKartu(p), gambarAman(foto), logo), c = document.createElement('canvas'); c.width = 1063; c.height = Math.round(1063 * h.h / h.w);
  const src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(h.svg), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  let i = await muat(src); if (/^((?!chrome|android).)*safari/i.test(navigator.userAgent)) { await new Promise((r) => setTimeout(r, 300)); i = await muat(src); } // Safari terlambat memuat foto di dalam SVG
  g.drawImage(i, 0, 0, c.width, c.height); return c;
}
export async function unduhKartu(p, foto) {
  const k = await muatKartu(), [c] = await Promise.all([gambarKartu(p, foto, k), muatSkrip('jspdf.umd.min.js')]), t = Math.round(90 * c.height / c.width * 10) / 10;
  const d = new window.jspdf.jsPDF({ unit: 'mm', format: [90, t], orientation: t >= 90 ? 'portrait' : 'landscape' });
  d.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 90, t); d.save(`ID-Card-${namaBerkas(p.nama)}.pdf`);
}

