// Penguji: mengisi nilai satu peserta setelah mengetik ID-nya, sesuai tes yang ditugaskan admin.
import { F, S, $, $$, esc, toast, pesanError, kerangka, judul, rd, rc, isi, sub, KOMPONEN, SENI, itemKomponen, targetItem, skorItem, batasIsi, tingkatUji, targetTulis, skorTulis, galatHtml } from './state.js';
import { stopwatchHtml, pasangStopwatch } from './admin-nilai.js';
import { panelAwas } from './admin-tes.js';
import { cariHtml, pasangCari } from './cari-id.js';
import { isianEsai } from './esai-manual.js';
import { simpanNilai, kunciIsian, nilaiKini, teksOleh } from './nilai-simpan.js';
import { d1 } from './pdf.js';

const { getDocs, onSnapshot } = F;
const KET = { fisik: 'Isi hasil hitungan sebenarnya, boleh melebihi target.', teknik: 'Isi jumlah teknik yang bisa diperagakan dengan benar.', tunggal: 'Isi jumlah jurus tunggal yang benar, paling banyak 14.', paket: 'Isi jumlah jurus paket yang benar, paling banyak 9.', tulis: 'Tes tulis di kertas: isi jumlah jawaban yang benar.' };
export const tesPenguji = () => KOMPONEN.filter(([k]) => ((S.prof || {}).tes || []).includes(k));
const itemUntuk = (k) => (['tunggal', 'paket'].includes(k) ? { b: 'jurus', kt: 'seni', item: SENI.filter(([id]) => id === k) } : { b: k, kt: k, item: itemKomponen(S.ujian, k) });

export function halamanPenguji(k, bagian) {
  if (k === 'tulis' && bagian) { if (bagian === 'esai') halamanEsaiPenguji(); else halamanAwas(); return; }
  kerangka(`${judul(KOMPONEN.find(([x]) => x === k)[1], KET[k])}${k === 'tulis' ? tab('') : ''}${k === 'fisik' ? stopwatchHtml : ''}${cariHtml()}`, `p/${k}`);
  if (k === 'fisik') pasangStopwatch();
  const c = pasangCari((p, el) => (k === 'tulis' ? isianTulis(p, el, c) : isianNilai(p, el, c, k)));
}
const tab = (a) => `<div class="tab">${[['', 'Isi nilai'], ['esai', 'Jawaban esai'], ['awas', 'Pengawas tes online']].map(([h, t]) => `<a href="#/p/tulis${h ? '/' + h : ''}" class="${a === h ? 'on' : ''}">${t}</a>`).join('')}</div>`;
function halamanEsaiPenguji() { kerangka(`${judul('Tes tulis', 'Salin jawaban esai dari kertas. Bisa diketik atau dibacakan.')}${tab('esai')}${cariHtml()}`, 'p/tulis'); pasangCari(isianEsai); }
function halamanAwas() { kerangka(`${judul('Tes tulis', 'Peserta yang keluar dari halaman tes muncul di sini. Izinkan atau hentikan tesnya.')}${tab('awas')}<div id="kunci"></div><div class="card"><div class="gulir"><table><thead><tr><th>Nama</th><th>Ranting</th><th>Sesi</th><th>Status</th><th class="angka">Keluar</th></tr></thead><tbody id="tb"></tbody></table></div></div>`, 'p/tulis'); panelAwas(); }

// Kotak isian yang mengikuti database: kotak yang belum disentuh ikut berubah bila penguji lain mengisi.
function pasangIsian(p, el, c, ds, { siapkan = () => ({}), skor, periksa = () => {} }) {
  const awal = {}; let ada = {}, terkini = false; const kotak = (x) => $(`[data-k="${x.k}"]`, el), baca = (x) => { const v = kotak(x).value.trim(); return v === '' ? null : Number(v); }, ubah = (x) => baca(x) !== (awal[x.k] ?? null);
  const segar = () => ds.forEach((x) => { const v = baca(x); $(`[data-n="${x.k}"]`, el).textContent = v === null ? '-' : d1(skor(x, v)); });
  const terima = (d) => {
    ada = d; ds.forEach((x) => { const v = nilaiKini(d, x.b, x.k), sentuh = terkini && ubah(x), o = v === null ? null : (d.oleh || {})[kunciIsian(x.b, x.k)]; if (!sentuh) { awal[x.k] = v; kotak(x).value = v ?? ''; } $(`[data-o="${x.k}"]`, el).textContent = v === null ? '' : `${sentuh && v !== awal[x.k] ? `Baru saja diisi ${v}. ` : ''}${o ? `Diisi ${teksOleh(o)}` : 'Sudah diisi'}`; });
    terkini = true; periksa(ada); segar();
  };
  $('form', el).addEventListener('input', (e) => { e.target.classList.remove('salah', 'simpan'); segar(); });
  $('form', el).onsubmit = async (e) => {
    e.preventDefault(); const kirim = [], b = $('form button', el);
    for (const x of ds) { const v = baca(x), mx = Number(kotak(x).max); if (v !== null && (!Number.isFinite(v) || v < 0 || v > mx || (x.b === 'tulis' && !Number.isInteger(v)))) { kotak(x).classList.add('salah'); kotak(x).focus(); toast(`Isi ${x.nama} dengan angka 0 sampai ${mx}.`, true); return; } if (ubah(x)) kirim.push({ ...x, v, awal: awal[x.k] ?? null, ...siapkan(v) }); }
    if (!kirim.length) { toast('Belum ada nilai yang diubah.', true); return; } b.disabled = true;
    try { if (await simpanNilai(p.id, kirim)) { kirim.forEach((x) => { awal[x.k] = x.v; }); toast(`Nilai ${p.nama} tersimpan.`); c.kosongkan(); } } catch (er) { toast('Belum tersimpan. ' + pesanError(er), true); }
    b.disabled = false;
  };
  const stop = sub(onSnapshot(rd('nilai', p.id), (s) => { if (!el.isConnected) { stop(); return; } terima(s.exists() ? s.data({ serverTimestamps: 'estimate' }) : {}); }, (e) => { el.innerHTML = galatHtml(e); }));
  return () => terkini && el.isConnected && ds.some((x) => kotak(x)) && ds.some(ubah);
}
const kotakHtml = (x, mx, ket) => `<div class="isian-nilai"><label for="n_${x.k}">${x.nama}</label><input id="n_${x.k}" type="number" inputmode="decimal" min="0" max="${mx}" step="any" data-k="${x.k}"><div class="muted">${ket}, nilai <b data-n="${x.k}">-</b></div><div class="muted" data-o="${x.k}"></div></div>`;
function isianNilai(p, el, c, k) {
  const { b, kt, item } = itemUntuk(k), tk = tingkatUji(p), ds = item.map(([id, nama]) => ({ b, k: id, nama }));
  el.innerHTML = `<form class="mt" novalidate><div class="grid-nilai">${ds.map((x) => kotakHtml(x, batasIsi(kt, x.k), `target ${targetItem(S.ujian, tk, kt, x.k)}`)).join('')}</div><button class="penuh">Simpan nilai</button></form>`;
  $('input', el).focus(); return pasangIsian(p, el, c, ds, { skor: (x, v) => skorItem(S.ujian, tk, kt, x.k, v) });
}
function isianTulis(p, el, c) {
  let cek = () => false; const tk = tingkatUji(p); el.innerHTML = '<p class="loading">Memuat...</p>';
  getDocs(rc('tes')).then((s) => {
    if (!el.isConnected) return; const sesi = s.docs.map(isi).filter((t) => t.tipe === 'tulis' && t.mode === 'manual' && t.sabuk.includes(tk)).sort((a, b) => b.mulai.toMillis() - a.mulai.toMillis());
    if (!sesi.length) { el.innerHTML = `<div class="ban mt">Belum ada sesi tes tulis manual untuk naik ke ${esc(tk)}. Admin membuatnya di menu Tes tulis.</div>`; return; }
    const x = { b: 'tulis', k: 'benar', nama: 'Jumlah jawaban benar' }, mx = targetTulis(S.ujian, tk);
    el.innerHTML = `<form class="mt" novalidate>${sesi.length > 1 ? `<label for="ses">Sesi</label><select id="ses">${sesi.map((t) => `<option value="${t.id}">${esc(t.nama)}</option>`).join('')}</select>` : ''}<div class="grid-nilai">${kotakHtml(x, mx, `dari ${mx} soal`)}</div><button class="penuh">Simpan nilai</button></form><div id="onl"></div>`; $('[data-k]', el).focus();
    cek = pasangIsian(p, el, c, [x], {
      skor: (_, v) => skorTulis(S.ujian, tk, { manual: true, benar: v }),
      siapkan: (v) => ({ tulis: v === null ? null : { manual: true, benar: v, tid: $('#ses') ? $('#ses').value : sesi[0].id, skor: null } }),
      periksa: (d) => { const o = !!d.tulis && !d.tulis.manual; $$('input, button', el).forEach((i) => { i.disabled = o; }); $('#onl').innerHTML = o ? '<div class="ban mt">Nilai peserta ini sudah keluar dari tes online, jadi tidak perlu diisi.</div>' : ''; },
    });
  }).catch((e) => { el.innerHTML = galatHtml(e); });
  return () => cek();
}
