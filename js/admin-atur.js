// Admin: membuat/mengganti ujian aktif, bobot, target nilai, dan aturan tes.
import { F, S, $, $$, esc, toast, pesanError, kerangka, judul, db, muatUjian, KOMPONEN, FISIK, TINGKATAN, UJIAN_BAWAAN, tanya } from './state.js';
import { mulaiPantau } from './admin-tes.js';

const { doc, collection, getDocs, setDoc, updateDoc, serverTimestamp } = F;
async function aktifkan(pid) { await setDoc(doc(db, 'ujian_pengaturan', 'aktif'), { pid }); await muatUjian(pid); await mulaiPantau(); }

export async function adminAtur() {
  kerangka('<p class="loading">Memuat...</p>', 'admin/atur');
  let semua = []; try { semua = (await getDocs(collection(db, 'ujian'))).docs.map((d) => ({ id: d.id, ...d.data() })); } catch (e) { toast(pesanError(e), true); }
  const u = S.ujian, num = (id, t, v, min, max, ket = '') => `<div><label for="${id}">${t}</label><input id="${id}" type="number" min="${min}" max="${max}" step="any" value="${v}">${ket ? `<span class="muted">${ket}</span>` : ''}</div>`;
  $('#main').innerHTML = `${judul('Pengaturan')}
    ${u ? `<form id="fa"><div class="card"><h2>Ujian yang aktif</h2><div class="row"><div><label for="nm">Nama ujian</label><input id="nm" maxlength="80" value="${esc(u.nama)}"></div><div><label for="tgu">Tanggal</label><input id="tgu" type="date" value="${esc(u.tanggal)}"></div><div><label for="lk">Lokasi</label><input id="lk" maxlength="100" value="${esc(u.lokasi)}"></div></div>
      <label class="centang"><input type="checkbox" id="pd" ${u.pendaftaran ? 'checked' : ''}> Pendaftaran dibuka</label><label class="centang"><input type="checkbox" id="lr" ${u.lariAktif ? 'checked' : ''}> Pakai tes lari (jarak dalam meter)</label></div>
    <div class="card"><h2>Bobot nilai</h2><p class="muted">Angka yang sama berarti semua ujian sama berat. Isi 0 untuk ujian yang tidak dipakai.</p><div class="row">${KOMPONEN.map(([k, n]) => num('b_' + k, n, u.bobot[k], 0, 100)).join('')}</div></div>
    <div class="card"><h2>Aturan</h2><div class="row">${num('bk', 'Batas keluar dari tes (kali)', u.batasKeluar, 1, 10)}${num('tk', 'Target Kraepelin per lajur', u.targetKraepelin, 1, 100, 'Jumlah benar yang bernilai 100')}${num('kk', 'Batas lulus', u.kkm, 0, 100, 'Isi 0 bila tidak dipakai')}</div></div>
    <div class="card"><h2>Target fisik per tingkatan</h2><p class="muted">Jumlah yang bernilai 100. Angka awal ini hanya contoh, sesuaikan dengan ketentuan panitia. Roll tingkatan Dasar minimal 5.</p><div class="gulir"><table class="tabel-tes"><thead><tr><th>Tingkatan</th>${FISIK.map(([, n]) => `<th>${n}</th>`).join('')}</tr></thead><tbody>${TINGKATAN.map((t) => `<tr><td class="nm">${t}</td>${FISIK.map(([k, n]) => `<td><input type="number" min="1" max="10000" data-s="${t}" data-k="${k}" value="${u.target[t][k] ?? ''}" aria-label="${n} ${t}"></td>`).join('')}</tr>`).join('')}</tbody></table></div><button type="submit">Simpan pengaturan</button></div></form>` : '<div class="ban">Belum ada ujian. Buat ujian pertama supaya pendaftaran bisa dibuka.</div>'}
    <div class="card"><h2>${u ? 'Buat ujian baru' : 'Buat ujian pertama'}</h2><p class="muted">Peserta dan nilai setiap ujian tersimpan terpisah. Bank soal dan pengaturan dipakai bersama sebagai awalan.</p><form id="fb" class="baris"><input id="nb" maxlength="80" placeholder="Contoh: Ujian Sabuk Januari 2027" aria-label="Nama ujian baru"><button>Buat ujian</button></form>
      ${semua.length > 1 ? `<h3 class="mt">Semua ujian</h3>${semua.map((x) => `<div class="baris butir"><b>${esc(x.nama)}</b>${x.id === S.pid ? '<span class="pill pill-hijau">Aktif</span>' : `<button class="kecil alt" data-ak="${esc(x.id)}">Aktifkan</button>`}</div>`).join('')}` : ''}</div>`;
  if (u) $('#fa').addEventListener('submit', async (e) => {
    e.preventDefault(); const n = (i) => Number($('#' + i).value), b = $('#fa button'), target = {}; let salah = '';
    $$('[data-s]').forEach((i) => { const v = Number(i.value); if (!(v > 0)) salah = 'Semua target fisik harus lebih dari 0.'; (target[i.dataset.s] = target[i.dataset.s] || {})[i.dataset.k] = v; });
    const bobot = Object.fromEntries(KOMPONEN.map(([k]) => [k, n('b_' + k)]));
    if (Object.values(bobot).some((x) => !(x >= 0)) || !Object.values(bobot).some((x) => x > 0)) salah = 'Isi minimal satu bobot lebih dari 0.'; if (!$('#nm').value.trim()) salah = 'Nama ujian wajib diisi.';
    if (!Number.isInteger(n('bk')) || n('bk') < 1 || !(n('tk') > 0) || !(n('kk') >= 0 && n('kk') <= 100)) salah = 'Periksa angka pada bagian Aturan.';
    if (salah) { toast(salah, true); return; } b.disabled = true;
    try { await updateDoc(doc(db, 'ujian', S.pid), { nama: $('#nm').value.trim(), tanggal: $('#tgu').value, lokasi: $('#lk').value.trim(), pendaftaran: $('#pd').checked, lariAktif: $('#lr').checked, bobot, target, batasKeluar: n('bk'), targetKraepelin: n('tk'), kkm: n('kk') }); await muatUjian(); toast('Pengaturan tersimpan.'); } catch (er) { toast(pesanError(er), true); } b.disabled = false;
  });
  $('#fb').addEventListener('submit', async (e) => {
    e.preventDefault(); const nama = $('#nb').value.trim(); if (!nama) { toast('Isi nama ujian.', true); return; }
    if (u && !await tanya(`<h3>Buat dan aktifkan "${esc(nama)}"?</h3><p>Peserta perlu mendaftar lagi untuk ujian ini. Data ${esc(u.nama)} tetap tersimpan.</p>`, 'Buat ujian')) return;
    try { const r = doc(collection(db, 'ujian')); await setDoc(r, { ...UJIAN_BAWAAN, ...(u || {}), nama, tanggal: '', pendaftaran: true, dibuatPada: serverTimestamp() }); await aktifkan(r.id); toast('Ujian dibuat. Lengkapi tanggal, lokasi, dan target nilai.'); adminAtur(); } catch (er) { toast(pesanError(er), true); }
  });
  $$('[data-ak]').forEach((b) => { b.onclick = async () => { try { await aktifkan(b.dataset.ak); toast('Ujian aktif diganti.'); adminAtur(); } catch (er) { toast(pesanError(er), true); } }; });
}
