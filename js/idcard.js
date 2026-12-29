// ID card. Desain berupa templat SVG (posisi logo, foto, dan tulisan ditentukan desainer) atau gambar latar PNG/JPG.
import { F, S, logoUrl, namaRanting, gambarAman, muatSkrip, tglPanjang, rd, esc } from './state.js';

const { getDoc } = F;
export const nomorPeserta = (p) => (p.nomor ? String(p.nomor).padStart(3, '0') : '-');
export const namaBerkas = (s) => String(s).normalize('NFKD').replace(/[^A-Za-z0-9 ]/g, '').trim().replace(/\s+/g, '-') || 'berkas';
export const KARTU_BAWAAN = { templat: '', latar: '', logoMs: true, logo: [] };
export async function muatKartu() { const d = await getDoc(rd('kartu', 'desain')); return { ...KARTU_BAWAAN, ...(d.exists() ? d.data() : {}) }; }

const L = 900, T = 1300;
// Kolom isian pada posisi bawaan. n = jumlah logo, supaya logo selalu di tengah.
function kolom(n, gelap) {
  const w = 110, j = 26, x0 = (L - n * w - (n - 1) * j) / 2, t = (y, s, isi, warna, tebal = 700) => `<text x="450" y="${y}" font-size="${s}" font-weight="${tebal}" fill="${warna}" text-anchor="middle" font-family="Arial, sans-serif">${isi}</text>`;
  return `${Array.from({ length: n }, (_, i) => `<rect id="LOGO${i + 1}" x="${x0 + i * (w + j)}" y="34" width="${w}" height="${w}" fill="#cfd8e6"/>`).join('')}
  ${t(212, 46, '{{UJIAN}}', gelap, 800)}${t(268, 30, '{{TANGGAL}}', gelap, 500)}
  <rect id="FOTO" x="285" y="370" width="330" height="420" fill="#cfd8e6" stroke="#0b1f3a" stroke-width="6"/>
  ${t(875, 58, '{{NAMA}}', '#12202f', 800)}${t(935, 38, '{{RANTING}}', '#41506a', 500)}${t(990, 38, '{{SABUK}} ke {{NAIK_KE}}', '#41506a', 600)}${t(1145, 140, '{{NOMOR}}', '#0b1f3a', 800)}`;
}
const bungkus = (isi) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${L} ${T}" width="${L}" height="${T}">${isi}</svg>`;
export const templatContoh = (n = 3) => bungkus(`<rect width="${L}" height="${T}" fill="#ffffff"/><rect width="${L}" height="330" fill="#0b1f3a"/><rect y="1190" width="${L}" height="110" fill="#0b1f3a"/>
  ${kolom(n, '#ffffff')}<text x="450" y="1262" font-size="48" font-weight="800" fill="#ffffff" text-anchor="middle" font-family="Arial, sans-serif">PESERTA</text>`);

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
    const isi = (t) => t.replace(/\{\{\s*([A-Z_]+)\s*\}\}/gi, (m, k) => data[k.toUpperCase()] ?? '');
    s.querySelectorAll('text').forEach((t) => {
      if (!/\{\{/.test(t.textContent)) return; const w = document.createTreeWalker(t, NodeFilter.SHOW_TEXT), ns = []; while (w.nextNode()) ns.push(w.currentNode);
      if (ns.every((n) => (n.data.match(/\{\{/g) || []).length === (n.data.match(/\}\}/g) || []).length)) ns.forEach((n) => { n.data = isi(n.data); });
      else { ns[0].data = isi(t.textContent); ns.slice(1).forEach((n) => { n.data = ''; }); } // program desain kadang memecah tulisan
      // Nama panjang dikecilkan agar tidak keluar dari kartu.
      const maks = vb[2] * 0.92, p = t.getComputedTextLength(); if (p > maks) { const f = maks / p; [t, ...t.querySelectorAll('tspan')].forEach((e) => { const u = parseFloat(getComputedStyle(e).fontSize); e.dataset.u = u * f; }); [t, ...t.querySelectorAll('tspan')].forEach((e) => { e.style.fontSize = `${e.dataset.u}px`; e.removeAttribute('data-u'); }); }
    });
    return { svg: new XMLSerializer().serializeToString(s), w: vb[2], h: vb[3] };
  } finally { kotak.remove(); }
}
const muat = async (src) => { const i = new Image(); i.src = src; await i.decode(); return i; };
export async function gambarKartu(p, foto, k) {
  const logo = [...(k.logoMs ? [logoUrl()] : []), ...k.logo].slice(0, 3), u = S.ujian;
  const data = { NAMA: p.nama, NOMOR: nomorPeserta(p), RANTING: namaRanting(p.ranting), SABUK: p.sabuk, NAIK_KE: p.naikKe || '-', UJIAN: u.nama, TANGGAL: [u.tanggal ? tglPanjang(u.tanggal) : '', k.templat ? '' : u.lokasi].filter(Boolean).join(' · '), LOKASI: u.lokasi };
  const dasar = k.templat || (k.latar ? bungkus(`<image x="0" y="0" width="${L}" height="${T}" preserveAspectRatio="xMidYMid slice" href="${esc(k.latar)}"/>${kolom(logo.length, k.teksPutih === false ? '#0b1f3a' : '#ffffff')}`) : templatContoh(logo.length));
  const h = isiTemplat(dasar, data, gambarAman(foto), logo), c = document.createElement('canvas'); c.width = 1063; c.height = Math.round(1063 * h.h / h.w);
  const src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(h.svg), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  let i = await muat(src); if (/^((?!chrome|android).)*safari/i.test(navigator.userAgent)) { await new Promise((r) => setTimeout(r, 300)); i = await muat(src); } // Safari terlambat memuat foto di dalam SVG
  g.drawImage(i, 0, 0, c.width, c.height); return c;
}
export async function unduhKartu(p, foto) {
  const k = await muatKartu(), [c] = await Promise.all([gambarKartu(p, foto, k), muatSkrip('jspdf.umd.min.js')]), t = Math.round(90 * c.height / c.width * 10) / 10;
  const d = new window.jspdf.jsPDF({ unit: 'mm', format: [90, t], orientation: t >= 90 ? 'portrait' : 'landscape' });
  d.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 90, t); d.save(`ID-Card-${namaBerkas(p.nama)}.pdf`);
}

