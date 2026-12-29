// Isian biodata peserta (dipakai pendaftaran mandiri, tambah manual, dan ubah data) serta pengambilan foto.
import { F, $, esc, db, rd, toast, modal, kompresGambar, gambarAman, hariIni, WA_OK, TINGKATAN, optNaik, optRanting } from './state.js';

const { writeBatch } = F;
export function bioHtml(v = {}, { kunci = false } = {}) {
  const sb = v.sabuk || '';
  return `<div class="foto-kotak"><div class="pratinjau foto34" id="b_prev"></div><div><b>Foto</b><div class="aksi"><button type="button" class="alt kecil" id="b_kam">Ambil foto</button><button type="button" class="alt kecil" id="b_gal">Pilih dari galeri atau berkas</button></div><input type="file" id="b_file" accept="image/png,image/jpeg,image/webp" hidden></div></div>
    <label for="b_nama">Nama lengkap</label><input id="b_nama" maxlength="80" value="${esc(v.nama)}" ${kunci ? 'readonly' : ''}>
    <div class="row"><div><label for="b_tempat">Tempat lahir</label><input id="b_tempat" maxlength="60" value="${esc(v.tempatLahir)}"></div><div><label for="b_tgl">Tanggal lahir</label><input id="b_tgl" type="date" max="${hariIni()}" value="${esc(v.tglLahir)}"></div></div>
    <div class="row"><div><label for="b_ranting">Asal ranting/rayon</label><select id="b_ranting" ${kunci ? 'disabled' : ''}>${optRanting(v.ranting).replace('Semua ranting', '-- pilih ranting --')}</select></div>
      <div><label for="b_sabuk">Sabuk sekarang</label><select id="b_sabuk" ${kunci && sb ? 'disabled' : ''}><option value="">-- pilih --</option>${TINGKATAN.map((t) => `<option ${t === sb ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div><label for="b_naik">Naik ke</label><select id="b_naik">${sb ? optNaik(sb, v.naikKe) : '<option value="">Pilih sabuk dahulu</option>'}</select></div></div>
    <div class="row"><div><label for="b_wa">No. WhatsApp</label><input id="b_wa" inputmode="tel" maxlength="20" value="${esc(v.noWa)}"></div><div><label for="b_alamat">Alamat</label><input id="b_alamat" maxlength="200" value="${esc(v.alamat)}"></div></div>`;
}
export function pasangBio(foto = '') {
  let nilai = foto || ''; const tampil = () => { $('#b_prev').innerHTML = gambarAman(nilai) ? `<img src="${gambarAman(nilai)}" alt="Foto peserta">` : '<span class="muted">belum ada foto</span>'; }; tampil();
  $('#b_sabuk').addEventListener('change', () => { const s = $('#b_sabuk').value; $('#b_naik').innerHTML = s ? optNaik(s) : '<option value="">Pilih sabuk dahulu</option>'; });
  const pakai = async (f) => { try { nilai = await kompresGambar(f, { maxDim: 480, maksChar: 110000 }); tampil(); } catch (e) { toast(e.message, true); } };
  $('#b_gal').onclick = () => $('#b_file').click(); $('#b_file').onchange = () => { const f = $('#b_file').files[0]; if (f) pakai(f); $('#b_file').value = ''; };
  $('#b_kam').onclick = async () => { try { const f = await jepret(); if (f) await pakai(f); } catch (e) { toast(e.message, true); } };
  return { foto: () => nilai };
}
// wajib: 'manual' = hanya yang pokok; 'penuh' = semua termasuk WhatsApp, alamat, dan foto.
export function bacaBio(foto, wajib) {
  const g = (k) => $('#b_' + k).value.trim(), d = { nama: g('nama').replace(/\s+/g, ' '), tempatLahir: g('tempat'), tglLahir: g('tgl'), ranting: g('ranting'), sabuk: g('sabuk'), naikKe: g('naik'), noWa: g('wa'), alamat: g('alamat') };
  const nama = { nama: 'nama', tempatLahir: 'tempat lahir', tglLahir: 'tanggal lahir', ranting: 'asal ranting', sabuk: 'sabuk sekarang', naikKe: 'naik ke', noWa: 'no. WhatsApp', alamat: 'alamat' };
  const kurang = Object.keys(nama).filter((k) => !d[k] && (wajib === 'penuh' || !['noWa', 'alamat'].includes(k))).map((k) => nama[k]); if (wajib === 'penuh' && !foto) kurang.push('foto');
  if (kurang.length) throw new Error(`Lengkapi dahulu: ${kurang.join(', ')}.`);
  if (!WA_OK(d.noWa)) throw new Error('Nomor WhatsApp tidak valid.');
  return d;
}
// Menyimpan data peserta. Data kontak dipisah agar tidak ikut terbaca saat daftar peserta dibuka.
export async function simpanPeserta(id, utama, d, foto, { baru }) {
  const b = writeBatch(db); if (baru) b.set(rd('peserta', id), utama); else b.update(rd('peserta', id), utama);
  b.set(rd('peserta', id, 'bio', 'data'), { tempatLahir: d.tempatLahir || '', tglLahir: d.tglLahir || '', noWa: d.noWa || '', alamat: d.alamat || '' });
  if (foto) b.set(rd('peserta', id, 'bio', 'foto'), { foto }); await b.commit();
}
function jepret() {
  return new Promise((res, rej) => {
    if (!navigator.mediaDevices) { rej(new Error('Kamera tidak tersedia. Pilih foto dari galeri.')); return; }
    const m = modal('<h3>Ambil foto</h3><div class="kamera"><video autoplay playsinline muted></video></div><div class="aksi"><button type="button" id="kj">Jepret</button><button type="button" class="alt" id="kt">Ganti kamera</button><button type="button" class="alt" id="kb">Batal</button></div>', { lebar: 480 });
    const v = $('video', m.kotak); let st = null, arah = 'environment', tamat = false; const mati = () => { if (st) st.getTracks().forEach((t) => t.stop()); };
    const buka = async () => { mati(); try { st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: arah, width: { ideal: 1280 } }, audio: false }); if (tamat) mati(); else v.srcObject = st; } catch (e) { selesai(null); rej(new Error('Kamera tidak bisa dibuka. Izinkan akses kamera, atau pilih foto dari galeri.')); } };
    const selesai = (f) => { tamat = true; mati(); m.tutup(); res(f); };
    $('#kb', m.kotak).onclick = () => selesai(null); m.el.addEventListener('mousedown', (e) => { if (e.target === m.el) selesai(null); });
    $('#kt', m.kotak).onclick = () => { arah = arah === 'user' ? 'environment' : 'user'; buka(); };
    $('#kj', m.kotak).onclick = () => { if (!v.videoWidth) return; const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0); c.toBlob(selesai, 'image/jpeg', 0.9); };
    buka();
  });
}

