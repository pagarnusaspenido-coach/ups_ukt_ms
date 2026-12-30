// Mencari satu peserta lewat ID (nomor peserta). Dipakai halaman penguji dan isian esai admin.
import { F, S, $, esc, toast, pesanError, rd, rc, isi, namaRanting, tingkatUji, gambarAman, tanya } from './state.js';
import { urutkanNomor } from './admin-peserta.js';
import { nomorPeserta } from './idcard.js';
import { hadirSaya } from './hadir.js';

const { getDoc, onSnapshot } = F;
// Daftar peserta cukup dibaca satu kali per login, lalu mengikuti perubahan.
let ds = null, stop = null; const tunggu = new Set();
export function hentikanCari() { if (stop) stop(); stop = null; ds = null; }
function muat() {
  if (!stop) stop = onSnapshot(rc('peserta'), (s) => { ds = urutkanNomor(s.docs.map(isi), S.ujian.nomorAkhir).daftar; tunggu.forEach((f) => f()); tunggu.clear(); }, (e) => { stop = null; toast(pesanError(e), true); });
  return ds ? Promise.resolve() : new Promise((r) => { tunggu.add(r); });
}
export const cariHtml = () => `<div class="card"><form id="fid" class="baris"><label for="idp">Masukkan ID peserta</label><input id="idp" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="Contoh: 001"><button>Tampilkan</button></form></div><div id="orang"></div>`;
// saatKetemu(peserta, kotak) menggambar isian dan mengembalikan fungsi () => boolean yang memberi tahu ada isian yang belum disimpan.
export function pasangCari(saatKetemu) {
  let kotor = () => false, versi = 0; muat();
  const kosongkan = () => { kotor = () => false; versi++; $('#orang').innerHTML = ''; $('#idp').value = ''; $('#idp').focus(); };
  $('#fid').onsubmit = async (e) => {
    e.preventDefault(); const n = Number($('#idp').value.trim()), v = ++versi; if (!Number.isInteger(n) || n < 1) { toast('Isi ID peserta berupa angka, seperti di ID card.', true); return; }
    if (kotor() && !await tanya('<h3>Isian belum disimpan</h3><p>Pindah peserta tanpa menyimpan?</p>', 'Pindah peserta', 'bahaya')) return;
    kotor = () => false; const el = $('#orang'); el.innerHTML = '<p class="loading">Mencari...</p>';
    try {
      await muat(); if (v !== versi || !el.isConnected) return; const p = ds.find((x) => x.nomor === n);
      if (!p) { el.innerHTML = `<div class="ban err">Tidak ada peserta dengan ID ${esc(String(n).padStart(3, '0'))}. Cocokkan lagi dengan ID card.</div>`; return; }
      const [f, h] = await Promise.all([getDoc(rd('peserta', p.id, 'bio', 'foto')), hadirSaya(p)]); if (v !== versi || !el.isConnected) return; const foto = f.exists() ? gambarAman(f.data().foto) : '';
      el.innerHTML = `<div class="card"><div class="profil orang"><b class="nomor-besar">${nomorPeserta(p)}</b>${foto ? `<img class="foto" src="${foto}" alt="Foto ${esc(p.nama)}">` : '<div class="foto kosong">belum ada foto</div>'}<div><h2>${esc(p.nama)}</h2><p>${esc(namaRanting(p.ranting))}<br>Naik ke <b>${esc(tingkatUji(p))}</b>${p.lunas ? '' : '<br><span class="pill pill-abu">Belum bayar</span>'}</p></div></div><div id="isian"></div></div>`;
      if (h.gugur) { $('#isian').innerHTML = '<div class="ban err mt">Peserta ini tidak tercatat hadir, jadi tidak bisa dinilai. Hubungi panitia bila anaknya ada di sini.</div>'; return; }
      kotor = saatKetemu(p, $('#isian')) || (() => false);
    } catch (er) { el.innerHTML = `<div class="ban err">${esc(pesanError(er))}</div>`; }
  };
  $('#idp').focus(); return { kosongkan };
}
