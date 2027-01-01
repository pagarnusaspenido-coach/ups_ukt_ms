// Tata letak ID card dan sertifikat: daftar isian (tulisan, foto, logo) yang bisa digeser admin.
// Satuan posisi mengikuti ukuran kanvas: ID card 900 x 1300, sertifikat 1188 x 840.
import { $, esc } from './state.js';

const HURUF = { biasa: "'Segoe UI', Roboto, Helvetica, Arial, sans-serif", klasik: "Georgia, 'Times New Roman', serif" };
export const tulis = (id, nama, isi, x, y, ukuran, warna = '#0a1a33', tebal = true, lebar = 0, rata = 'middle') => ({ jenis: 'teks', id, nama, isi, x, y, ukuran, warna, tebal, lebar, rata, huruf: 'biasa', tampil: true });
export const kotak = (id, nama, x, y, w, h) => ({ jenis: id === 'FOTO' ? 'foto' : 'logo', id, nama, x, y, w, h, tampil: true });

function svgSatu(e, tanda) {
  if (e.jenis !== 'teks') {
    const s = Math.round(Math.min(e.w, e.h) / 5);
    // Foto bersudut bulat diberi bingkai putih; guntingannya ikut bergeser bersama fotonya.
    const r = e.bulat || 0, buka = r ? `<clipPath id="gunting${esc(e.id)}"><rect x="${e.x}" y="${e.y}" width="${e.w}" height="${e.h}" rx="${r}"/></clipPath><rect x="${e.x - 12}" y="${e.y - 12}" width="${e.w + 24}" height="${e.h + 24}" rx="${r + 10}" fill="#ffffff"/><g clip-path="url(#gunting${esc(e.id)})">` : '';
    return `${buka}<rect id="${esc(e.id)}" x="${e.x}" y="${e.y}" width="${e.w}" height="${e.h}"${r ? ` rx="${r}"` : ''} fill="#cfd8e6"/>${r ? '</g>' : ''}${tanda ? `<text x="${e.x + e.w / 2}" y="${e.y + e.h / 2 + s / 3}" font-size="${s}" font-weight="700" fill="#0a1a33" text-anchor="middle" font-family="Arial, sans-serif">${e.jenis === 'foto' ? 'FOTO' : `LOGO ${e.id.slice(-1)}`}</text>` : ''}`;
  }
  return `<text x="${e.x}" y="${e.y}" font-size="${e.ukuran}" font-weight="${e.tebal ? 800 : 500}" fill="${esc(e.warna)}" text-anchor="${esc(e.rata)}" font-family="${esc(HURUF[e.huruf] || HURUF.biasa)}"${e.lebar ? ` data-lebar="${e.lebar}"` : ''}>${esc(e.isi)}</text>`;
}
// tanda: tulisan "FOTO"/"LOGO 1" di atas kotak, hanya untuk contoh. Sistem membuangnya saat kartu dibuat.
export const svgTata = (tata, { tanda = false } = {}) => tata.filter((e) => e.tampil).map((e) => svgSatu(e, tanda)).join('\n  ');

// Penyunting. opsi: { L, T, latar: () => svg latar, tata, ganti: (teks) => teks contoh, saatUbah }
export function pasangPenyunting(el, { L, T, latar, tata, ganti, saatUbah, jumlahLogo }) {
  let pilih = null; const ada = (e) => e.jenis !== 'logo' || Number(e.id.slice(-1)) <= jumlahLogo(); // logo yang belum diunggah tidak ditampilkan
  el.innerHTML = `<p>Tekan foto, logo, atau tulisan, lalu geser. Di komputer bisa juga digeser dengan tombol panah.</p><div id="tl-kanvas" style="touch-action:pan-y"></div>
    <div class="row"><div><label for="tl-daftar">Bagian yang dipilih</label><select id="tl-daftar"></select></div></div><div id="tl-atur"></div>`;
  const cari = () => tata.find((e) => e.id === pilih);
  const daftar = () => { $('#tl-daftar').innerHTML = `<option value="">-- pilih --</option>${tata.filter(ada).map((e) => `<option value="${esc(e.id)}" ${e.id === pilih ? 'selected' : ''}>${esc(e.nama)}${e.tampil ? '' : ' (disembunyikan)'}</option>`).join('')}`; };
  const gambar = () => {
    $('#tl-kanvas').innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L} ${T}" tabindex="0" role="application" aria-label="Atur posisi" style="width:100%;max-width:${L > T ? 1000 : 460}px;display:block;margin:0 auto;border:1px solid #dbe3ef;border-radius:8px;user-select:none;-webkit-user-select:none">${latar()}${tata.filter((e) => e.tampil && ada(e)).map((e) => `<g data-el="${esc(e.id)}" style="cursor:move;touch-action:none">${svgSatu(e.jenis === 'teks' ? { ...e, isi: ganti(e.isi) || e.nama } : e, true).replace(/ id="[^"]*"/g, '')}</g>`).join('')}<line id="tl-tengah" x1="${L / 2}" x2="${L / 2}" y1="0" y2="${T}" stroke="#e11d48" stroke-width="2" stroke-dasharray="10 8" visibility="hidden"/><rect id="tl-pilih" fill="none" stroke="#2563eb" stroke-width="3" stroke-dasharray="10 6" pointer-events="none" visibility="hidden"/></svg>`;
    tandai();
  };
  // Tulisan yang terlalu lebar dikecilkan, sama seperti hasil akhirnya.
  const tandai = () => {
    const s = $('#tl-kanvas svg'); s.querySelectorAll('text').forEach((t) => { const m = Math.min(L * 0.92, Number(t.dataset.lebar) || Infinity), p = t.getComputedTextLength(); if (p > m) t.setAttribute('font-size', Number(t.getAttribute('font-size')) * m / p); });
    const g = pilih && [...s.querySelectorAll('[data-el]')].find((x) => x.dataset.el === pilih), r = $('#tl-pilih'); if (!g) { r.setAttribute('visibility', 'hidden'); return; }
    const b = g.getBBox(); Object.entries({ x: b.x - 6, y: b.y - 6, width: b.width + 12, height: b.height + 12, visibility: 'visible' }).forEach(([k, v]) => r.setAttribute(k, v));
  };
  const atur = () => {
    const e = cari(), a = $('#tl-atur'); if (!e) { a.innerHTML = ''; return; } const num = (k, l, min, max) => `<div><label for="tl-${k}">${l}</label><input id="tl-${k}" data-k="${k}" type="number" min="${min}" max="${max}" value="${Math.round(e[k])}"></div>`;
    a.innerHTML = `<label class="centang"><input type="checkbox" data-k="tampil" ${e.tampil ? 'checked' : ''}> Tampilkan ${esc(e.nama)}</label><div class="row">${e.jenis === 'teks'
      ? `${num('ukuran', 'Ukuran huruf', 8, 300)}<div><label for="tl-warna">Warna</label><input id="tl-warna" data-k="warna" type="color" value="${esc(e.warna)}" style="padding:.2rem"></div><div><label for="tl-huruf">Jenis huruf</label><select id="tl-huruf" data-k="huruf"><option value="biasa">Biasa</option><option value="klasik" ${e.huruf === 'klasik' ? 'selected' : ''}>Klasik</option></select></div><div><label for="tl-rata">Rata</label><select id="tl-rata" data-k="rata"><option value="start">Kiri</option><option value="middle" ${e.rata === 'middle' ? 'selected' : ''}>Tengah</option><option value="end" ${e.rata === 'end' ? 'selected' : ''}>Kanan</option></select></div>${num('lebar', 'Lebar paling besar (0 = bebas)', 0, L)}`
      : `${num('w', 'Lebar', 20, L)}${num('h', 'Tinggi', 20, T)}`}${num('x', 'Posisi mendatar', -L, L * 2)}${num('y', 'Posisi tegak', -T, T * 2)}</div>${e.jenis === 'teks' ? `<label class="centang"><input type="checkbox" data-k="tebal" ${e.tebal ? 'checked' : ''}> Huruf tebal</label><label for="tl-isi">Tulisan</label><input id="tl-isi" data-k="isi" maxlength="160" value="${esc(e.isi)}"><p class="muted">Bagian berkurung kurawa diisi otomatis, jangan dihapus.</p>` : ''}`;
  };
  const pilihkan = (id) => { pilih = id || null; daftar(); atur(); tandai(); };
  $('#tl-daftar').onchange = () => pilihkan($('#tl-daftar').value);
  $('#tl-atur').addEventListener('input', (ev) => {
    const e = cari(), i = ev.target, k = i.dataset.k; if (!e || !k) return;
    if (i.type === 'checkbox') e[k] = i.checked; else if (i.type === 'number') { const v = Number(i.value); if (i.value === '' || !Number.isFinite(v) || v < Number(i.min) || v > Number(i.max)) return; e[k] = v; } else e[k] = i.value;
    if (k === 'tampil') daftar(); gambar(); saatUbah();
  });
  let seret = null; const titik = (ev) => { const s = $('#tl-kanvas svg'), p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(s.getScreenCTM().inverse()); return [p.x, p.y]; };
  const kanvas = $('#tl-kanvas');
  const jepit = (v, m) => Math.round(Math.max(-m * 0.2, Math.min(m * 1.1, v)));
  kanvas.addEventListener('pointerdown', (ev) => {
    const g = ev.target.closest('[data-el]'); if (!g) { pilihkan(''); return; } pilihkan(g.dataset.el); const e = cari(), [x, y] = titik(ev); seret = { e, g, dx: x - e.x, dy: y - e.y, x0: e.x, y0: e.y }; try { kanvas.setPointerCapture(ev.pointerId); } catch (er) { /* abaikan */ } ev.preventDefault(); $('#tl-kanvas svg').focus({ preventScroll: true });
  });
  kanvas.addEventListener('pointermove', (ev) => {
    if (!seret) return; const { e, g } = seret, [x, y] = titik(ev); e.x = jepit(x - seret.dx, L); e.y = jepit(y - seret.dy, T);
    // Menempel ke garis tengah supaya mudah dibuat simetris.
    const tengah = e.jenis === 'teks' ? (e.rata === 'middle' ? e.x : null) : e.x + e.w / 2, dekat = tengah !== null && Math.abs(tengah - L / 2) < L * 0.012; if (dekat) e.x = Math.round(e.jenis === 'teks' ? L / 2 : (L - e.w) / 2);
    $('#tl-tengah').setAttribute('visibility', dekat ? 'visible' : 'hidden'); g.setAttribute('transform', `translate(${e.x - seret.x0} ${e.y - seret.y0})`); $('#tl-pilih').setAttribute('visibility', 'hidden');
  });
  const lepas = () => { if (!seret) return; const pindah = seret.e.x !== seret.x0 || seret.e.y !== seret.y0; seret = null; gambar(); atur(); if (pindah) saatUbah(); };
  kanvas.addEventListener('pointerup', lepas); kanvas.addEventListener('pointercancel', lepas);
  kanvas.addEventListener('keydown', (ev) => { const e = cari(), a = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key]; if (!e || !a) return; ev.preventDefault(); const n = ev.shiftKey ? 10 : 2; e.x += a[0] * n; e.y += a[1] * n; gambar(); atur(); $('#tl-kanvas svg').focus({ preventScroll: true }); saatUbah(); });
  daftar(); gambar();
  return { gambar };
}

// Gambar panduan untuk Canva dan sejenisnya, seukuran latar yang diunggah.
export async function unduhPanduan(svg, w, h, nama) {
  const i = new Image(); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); await i.decode();
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(i, 0, 0, w, h); const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = nama; a.click();
}
// Bagian "Atur posisi" yang sama untuk ID card dan sertifikat. k.tata baru diisi setelah admin mengubah sesuatu.
export function bagianPosisi(el, k, { ukuran, latar, tata, data, jumlahLogo, saatUbah }) {
  let p = null; const buka = () => {
    if (k.templat) { p = null; el.innerHTML = '<h2>Atur posisi</h2><p>Desain sekarang berupa SVG, jadi posisinya mengikuti berkas itu. Fitur ini dipakai untuk desain bawaan atau latar PNG/JPG, misalnya dari Canva.</p>'; return; }
    el.innerHTML = '<h2>Atur posisi</h2><div id="tl"></div><div class="aksi"><button type="submit" form="fa">Simpan desain</button><button type="button" class="alt" id="tl-awal">Kembalikan posisi bawaan</button></div>';
    const daftar = structuredClone(tata(k));
    p = pasangPenyunting($('#tl'), { ...ukuran, latar: () => latar(k), tata: daftar, ganti: (t) => t.replace(/\{\{\s*([A-Z_]+)\s*\}\}/gi, (m, n) => data()[n.toUpperCase()] ?? ''), jumlahLogo: () => jumlahLogo(k), saatUbah: () => { k.tata = daftar; saatUbah(); } });
    $('#tl-awal').onclick = () => { k.tata = null; buka(); saatUbah(); };
  };
  buka(); return { buka, segar: () => { if (p) p.gambar(); } };
}
