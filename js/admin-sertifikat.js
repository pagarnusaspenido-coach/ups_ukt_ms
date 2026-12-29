// Admin: Pengaturan > Sertifikat (syarat unduh, penanda tangan, logo, dan desain).
import { F, S, $, esc, db, rd, toast, pesanError, kompresGambar, gambarAman, unduhTeks, muatUjian, KATEGORI } from './state.js';
import { bacaTemplat } from './idcard.js';
import { muatSertifikat, gambarSertifikat, contohSertifikat } from './sertifikat.js';

const { doc, setDoc, updateDoc } = F;
export async function aturSertifikat() {
  let k; try { k = await muatSertifikat(); } catch (e) { toast(pesanError(e), true); return; } if (!$('#isi')) return;
  const teks = (id, l, v) => `<div><label for="${id}">${l}</label><input id="${id}" maxlength="80" value="${esc(v)}"></div>`;
  $('#isi').innerHTML = `<form id="fa"><div class="card"><h2>Syarat unduh</h2><p>Sertifikat terbuka bila peserta sudah bayar, tidak gugur, semua nilainya terisi, dan predikatnya memenuhi batas ini. Di bawah batas berarti remedi dahulu.</p><label for="mn">Predikat paling rendah</label><select id="mn">${KATEGORI.map(([, a, n]) => `<option value="${a}" ${a === S.ujian.minSertifikat ? 'selected' : ''}>${n} (${a})</option>`).join('')}</select></div>
    <div class="grid g2"><div class="card"><h2>Penanda tangan</h2><div class="row">${teks('jl', 'Jabatan kiri', k.jabatanKiri)}${teks('nl', 'Nama kiri', k.namaKiri)}</div><div class="row">${teks('jr', 'Jabatan kanan', k.jabatanKanan)}${teks('nr', 'Nama kanan', k.namaKanan)}</div>
      <h2 style="margin-top:1rem">Logo</h2><label class="centang"><input type="checkbox" id="lm" ${k.logoMs ? 'checked' : ''}> Tampilkan logo ${esc(S.web.namaTim)}</label><p class="muted">Paling banyak 3 logo. Logo pertama di kiri, logo kedua di kanan.</p><div id="dl" class="aksi"></div><label for="lf">Tambah logo lain (PNG/JPG)</label><input id="lf" type="file" accept="image/png,image/jpeg">
      <h2 style="margin-top:1rem">Desain</h2><p id="ds"></p><label for="tf">Unggah desain (SVG, PNG, atau JPG)</label><input id="tf" type="file" accept=".svg,image/svg+xml,image/png,image/jpeg"><button type="button" class="alt" id="bw">Pakai desain bawaan</button></div>
    <div class="card tengah"><h2>Pratinjau</h2><div id="pv"></div><button type="submit">Simpan sertifikat</button></div></div></form>
    <div class="card"><h2>Contoh untuk desainer</h2><div class="aksi"><button type="button" class="alt" id="cs">Unduh contoh SVG</button><button type="button" class="alt" id="cp">Unduh panduan PNG</button></div>
      <p><b>SVG</b>: semua posisi bebas diubah. Pertahankan kotak bernama <code>LOGO1</code>, <code>LOGO2</code>, <code>LOGO3</code> dan tulisan ini: <code>{{NAMA}}</code>, <code>{{RANTING}}</code>, <code>{{KETERANGAN}}</code>, <code>{{SABUK}}</code>, <code>{{NAIK_KE}}</code>, <code>{{PREDIKAT}}</code>, <code>{{LOKASI}}</code>, <code>{{TANGGAL}}</code>, <code>{{TEMPAT_TANGGAL}}</code>, <code>{{UJIAN}}</code>, <code>{{NOMOR}}</code>, <code>{{JABATAN_KIRI}}</code>, <code>{{NAMA_KIRI}}</code>, <code>{{JABATAN_KANAN}}</code>, <code>{{NAMA_KANAN}}</code>.</p>
      <p><code>{{KETERANGAN}}</code> terisi otomatis: "Ujian Pengambilan Sabuk Dasar" untuk Pemula, atau "Ujian Kenaikan Tingkat dari Putih ke Kuning" untuk yang sudah bersabuk.</p>
      <p><b>PNG/JPG</b>: buat latar A4 mendatar, 2376 x 1680 piksel, tanpa tulisan isian. Posisi tulisan tetap seperti di panduan.</p></div>`;
  const contoh = { nama: 'Nama Lengkap Peserta', nomor: 1, ranting: (S.ranting[0] || {}).id || 'Nama Ranting', sabuk: 'Putih', naikKe: 'Kuning' }; let urut = 0;
  const gambar = async () => {
    const u = ++urut, mx = k.logoMs ? 2 : 3; if (k.logo.length > mx) k.logo = k.logo.slice(0, mx);
    $('#dl').innerHTML = k.logo.map((l, i) => `<span class="logo-kecil"><img src="${gambarAman(l)}" alt="Logo ${i + 1}"><button type="button" class="kecil alt" data-hl="${i}">Hapus</button></span>`).join(''); $('#lf').disabled = k.logo.length >= mx;
    $('#ds').textContent = k.templat ? 'Memakai templat SVG yang diunggah.' : k.latar ? 'Memakai gambar latar yang diunggah.' : 'Memakai desain bawaan, serasi dengan ID card.';
    try { const c = await gambarSertifikat(contoh, 'B', null, k); if (u !== urut || !$('#pv')) return; c.style.cssText = 'width:100%;height:auto;border:1px solid #dbe3ef;border-radius:8px'; $('#pv').replaceChildren(c); } catch (e) { if ($('#pv')) $('#pv').innerHTML = `<div class="ban err">Pratinjau gagal. ${esc(pesanError(e))}</div>`; }
  };
  [['jl', 'jabatanKiri'], ['nl', 'namaKiri'], ['jr', 'jabatanKanan'], ['nr', 'namaKanan']].forEach(([i, n]) => { $('#' + i).oninput = () => { k[n] = $('#' + i).value.trim(); }; $('#' + i).onchange = gambar; });
  $('#lm').onchange = () => { k.logoMs = $('#lm').checked; gambar(); }; $('#bw').onclick = () => { k.templat = ''; k.latar = ''; gambar(); };
  $('#dl').onclick = (e) => { if (e.target.dataset.hl) { k.logo.splice(Number(e.target.dataset.hl), 1); gambar(); } };
  $('#lf').onchange = async () => { try { k.logo.push(await kompresGambar($('#lf').files[0], { maxDim: 300, maksChar: 80000, png: true })); gambar(); } catch (e) { toast(e.message, true); } $('#lf').value = ''; };
  $('#tf').onchange = async () => {
    const f = $('#tf').files[0]; if (!f) return;
    try {
      if (/svg/i.test(f.type) || /\.svg$/i.test(f.name)) {
        const s = bacaTemplat(await f.text()), b = new XMLSerializer().serializeToString(s), kurang = ['NAMA', 'PREDIKAT'].filter((x) => !new RegExp(`\\{\\{\\s*${x}\\s*\\}\\}`, 'i').test(s.textContent)); if (b.length > 550000) throw new Error('Berkas SVG terlalu besar (maksimal sekitar 550 KB).');
        k.templat = b; k.latar = ''; if (kurang.length) toast(`Desain terpasang, tetapi tulisan ${kurang.map((x) => `{{${x}}}`).join(' dan ')} tidak ditemukan.`, true);
      } else { k.latar = await kompresGambar(f, { maxDim: 2376, maksChar: 550000 }); k.templat = ''; }
      await gambar();
    } catch (e) { toast(pesanError(e), true); } $('#tf').value = '';
  };
  $('#cs').onclick = () => unduhTeks('Contoh-Sertifikat.svg', contohSertifikat(), 'image/svg+xml');
  $('#cp').onclick = async () => { const i = new Image(); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(contohSertifikat()); await i.decode(); const c = document.createElement('canvas'); c.width = 2376; c.height = 1680; const g = c.getContext('2d'); g.drawImage(i, 0, 0, 2376, 1680); g.fillStyle = '#0a1a33'; g.font = '700 44px Arial'; g.textAlign = 'center'; [[130, 1], [1058, 2], [924, 3]].forEach(([x, n]) => g.fillText(`LOGO ${n}`, x * 2, 264)); const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = 'Panduan-Sertifikat.png'; a.click(); };
  $('#fa').addEventListener('submit', async (e) => {
    e.preventDefault(); const b = $('#fa button[type=submit]'); b.disabled = true;
    try { await setDoc(rd('kartu', 'sertifikat'), { templat: k.templat, latar: k.latar, logoMs: k.logoMs, logo: k.logo, jabatanKiri: k.jabatanKiri, namaKiri: k.namaKiri, jabatanKanan: k.jabatanKanan, namaKanan: k.namaKanan }); await updateDoc(doc(db, 'ujian', S.pid), { minSertifikat: $('#mn').value }); await muatUjian(); toast('Pengaturan sertifikat tersimpan.'); } catch (er) { toast(pesanError(er), true); } b.disabled = false;
  });
  gambar();
}
