// Admin: sesi absensi dengan kode QR yang berganti setiap 30 detik.
import { F, S, $, $$, esc, toast, pesanError, kerangka, judul, db, rd, rc, isi, sub, hariIni, urutNama, namaRanting, rentang, waktuMs, kini, jam, tanya, muatSkrip, galatHtml, TINGKATAN, tingkatUji } from './state.js';
import { status } from './hadir.js';

const { addDoc, getDoc, getDocs, setDoc, deleteDoc, onSnapshot, serverTimestamp, Timestamp, writeBatch } = F;
export const centangTingkat = (pilih = TINGKATAN) => `<fieldset><legend>Peserta yang naik ke</legend><div class="pilih-tk">${TINGKATAN.map((t) => `<label><input type="checkbox" name="tk" value="${t}" ${pilih.includes(t) ? 'checked' : ''}> ${t}</label>`).join('')}</div></fieldset>`;
export const bacaTingkat = () => $$('input[name=tk]:checked').map((x) => x.value);
export const isianWaktu = () => `<div class="row"><div><label for="tg">Tanggal</label><input id="tg" type="date" value="${S.ujian.tanggal && S.ujian.tanggal >= hariIni() ? S.ujian.tanggal : hariIni()}"></div><div><label for="jm">Jam mulai</label><input id="jm" type="time" value="08:00"></div><div><label for="js">Jam selesai</label><input id="js" type="time" value="09:00"></div></div>`;
export function bacaWaktu() {
  const t = $('#tg').value, a = $('#jm').value, b = $('#js').value; if (!t || !a || !b) throw new Error('Isi tanggal, jam mulai, dan jam selesai.');
  const m = waktuMs(t, a), s = waktuMs(t, b); if (s <= m) throw new Error('Jam selesai harus setelah jam mulai.');
  return { mulai: Timestamp.fromMillis(m), selesai: Timestamp.fromMillis(s) };
}

export function adminAbsensi() {
  kerangka(`${judul('Absensi', 'Yang tidak tercatat hadir sampai jam selesai dianggap gugur dan namanya hilang dari semua halaman penilaian. Bila keliru, tandai hadir di sini, namanya muncul lagi.')}
    <div class="grid g2"><div class="card"><h2>Buat sesi</h2><form id="fs"><label for="nm">Nama sesi</label><input id="nm" maxlength="80" value="Kehadiran ujian"><fieldset><legend>Cara absen</legend><label class="centang"><input type="radio" name="md" value="online" checked> Online: peserta memindai kode QR di lokasi</label><label class="centang"><input type="radio" name="md" value="manual"> Manual: panitia menandai Present atau Absen</label></fieldset>${isianWaktu()}${centangTingkat()}<button>Buat sesi absensi</button></form></div>
    <div class="card"><h2>Daftar sesi</h2><div id="isi"><p class="muted">Memuat...</p></div></div></div>`, 'admin/absensi');
  $('#fs').addEventListener('submit', async (e) => {
    e.preventDefault(); const b = $('#fs button');
    try { const w = bacaWaktu(), sabuk = bacaTingkat(); if (!$('#nm').value.trim() || !sabuk.length) throw new Error('Isi nama sesi dan pilih tingkatan.'); b.disabled = true; await addDoc(rc('absensi'), { nama: $('#nm').value.trim(), ...w, sabuk, mode: $('input[name=md]:checked').value, dibuatPada: serverTimestamp() }); toast('Sesi dibuat. Tekan Buka untuk mulai.'); } catch (er) { toast(pesanError(er), true); }
    b.disabled = false;
  });
  $('#isi').addEventListener('click', (e) => { if (e.target.dataset.hapus) hapusSesi(e.target.dataset.hapus); });
  sub(onSnapshot(rc('absensi'), (s) => {
    const ds = s.docs.map(isi).sort((a, b) => b.mulai.toMillis() - a.mulai.toMillis());
    $('#isi').innerHTML = ds.map((x) => `<div class="baris butir"><div><b>${esc(x.nama)}</b> <span class="pill pill-abu">${x.mode === 'manual' ? 'Manual' : 'Online'}</span><div class="muted">${rentang(x)}<br>${x.sabuk.length === TINGKATAN.length ? 'Semua tingkatan' : x.sabuk.map(esc).join(', ')}</div></div><div class="aksi"><a class="btn kecil" href="#/admin/absensi/${x.id}">Buka</a><button class="kecil alt" data-hapus="${x.id}">Hapus</button></div></div>`).join('') || '<p class="muted">Belum ada sesi.</p>';
  }, (e) => { $('#isi').innerHTML = galatHtml(e); }));
}

async function hapusSesi(sid) {
  if (!await tanya('<h3>Hapus sesi absensi ini?</h3><p>Seluruh catatan kehadiran di sesi ini ikut terhapus.</p>', 'Hapus sesi', 'bahaya')) return;
  try { await hapusIsi(rd('absensi', sid), [rc('absensi', sid, 'hadir'), rc('absensi', sid, 'kode')]); toast('Sesi dihapus.'); if (location.hash !== '#/admin/absensi') location.hash = '#/admin/absensi'; } catch (er) { toast(pesanError(er), true); }
}
// Absen manual: panitia menandai setiap peserta.
function absenManual(x) {
  let ps = [], hd = new Map();
  $('#main').innerHTML = `${judul(x.nama, `Absen manual · ${rentang(x)}`)}<p><a href="#/admin/absensi">Kembali ke daftar sesi</a></p><div class="card"><div class="baris"><h2>Daftar peserta</h2><span id="jml" class="muted"></span></div><input id="q" type="search" placeholder="Cari nama" aria-label="Cari nama"><div class="gulir mt"><table><thead><tr><th>No.</th><th>Nama</th><th>Asal ranting</th><th>Naik ke</th><th>Kehadiran</th></tr></thead><tbody id="tb"></tbody></table></div><button class="bahaya kecil" id="hps">Hapus sesi ini</button></div>`;
  const gambar = () => {
    const t = ps.filter((p) => x.sabuk.includes(tingkatUji(p))), n = (s) => t.filter((p) => status(hd.get(p.id)) === s).length, q = $('#q').value.trim().toLowerCase(); $('#jml').textContent = `${n('present')} present, ${n('absen')} absen, ${n(null)} belum diisi`;
    $('#tb').innerHTML = t.map((p, i) => { const s = status(hd.get(p.id)); return p.nama.toLowerCase().includes(q) ? `<tr><td>${i + 1}</td><td>${esc(p.nama)}</td><td>${esc(namaRanting(p.ranting))}</td><td>${esc(p.naikKe || '-')}</td><td><div class="sw"><button data-id="${esc(p.id)}" data-s="present" aria-pressed="${s === 'present'}" class="${s === 'present' ? 'on-present' : ''}">Present</button><button data-id="${esc(p.id)}" data-s="absen" aria-pressed="${s === 'absen'}" class="${s === 'absen' ? 'on-absen' : ''}">Absen</button></div></td></tr>` : ''; }).join('') || '<tr><td colspan="5">Belum ada peserta untuk tingkatan ini.</td></tr>';
  };
  $('#q').oninput = gambar; $('#hps').onclick = () => hapusSesi(x.id);
  sub(onSnapshot(rc('peserta'), (s) => { ps = s.docs.map(isi).sort(urutNama); gambar(); }, (e) => toast(pesanError(e), true)));
  sub(onSnapshot(rc('absensi', x.id, 'hadir'), (s) => { hd = new Map(s.docs.map((y) => [y.id, isi(y)])); gambar(); }, (e) => toast(pesanError(e), true)));
  $('#tb').addEventListener('click', async (e) => {
    const { id, s } = e.target.dataset; if (!id) return; const p = ps.find((y) => y.id === id), ref = rd('absensi', x.id, 'hadir', id);
    try { if (status(hd.get(id)) === s) await deleteDoc(ref); else await setDoc(ref, { nama: p.nama, ranting: p.ranting, sabuk: p.sabuk, kode: '', waktu: serverTimestamp(), oleh: S.kedudukan, status: s }); } catch (er) { toast(pesanError(er), true); }
  });
}
export { status };

const kodeAcak = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 14);
export async function adminAbsensiDetail(sid) {
  kerangka('<p class="loading">Memuat...</p>', 'admin/absensi');
  const d = await getDoc(rd('absensi', sid)); if (!d.exists()) { location.hash = '#/admin/absensi'; return; }
  const x = isi(d); if (x.mode === 'manual') { absenManual(x); return; } await muatSkrip('qrcode.js');
  $('#main').innerHTML = `${judul(x.nama, rentang(x))}<p><a href="#/admin/absensi">Kembali ke daftar sesi</a></p><div class="grid g2"><div class="card tengah"><div id="qr" class="qr"></div><p id="ket" class="muted"></p><button class="alt" id="besar">Layar penuh</button></div>
    <div class="card"><h2>Kehadiran <span id="jml" class="nilai-kanan"></span></h2><p class="muted">Tandai manual bila HP peserta bermasalah.</p><div class="gulir tinggi"><table><thead><tr><th>Nama</th><th>Ranting</th><th>Status</th></tr></thead><tbody id="tb"></tbody></table></div><button class="bahaya kecil" id="hps">Hapus sesi ini</button></div></div>`;
  let ps = [], hd = new Map(), kode = '', ganti = 0, sibuk = false;
  const gambar = () => {
    const t = ps.filter((p) => x.sabuk.includes(tingkatUji(p))); $('#jml').textContent = `${t.filter((p) => hd.has(p.id)).length} / ${t.length}`;
    const lewat = kini() > x.selesai.toMillis();
    $('#tb').innerHTML = t.map((p) => { const h = hd.get(p.id); return `<tr><td>${esc(p.nama)}<div class="muted">naik ke ${esc(tingkatUji(p))}</div></td><td>${esc(namaRanting(p.ranting))}</td><td><button class="kecil ${h ? 'hijau' : 'alt'}" data-id="${esc(p.id)}">${h ? 'Hadir ' + jam(h.waktu) : lewat ? 'Tidak hadir' : 'Belum hadir'}</button></td></tr>`; }).join('') || '<tr><td colspan="3">Belum ada peserta untuk tingkatan ini.</td></tr>';
  };
  sub(onSnapshot(rc('peserta'), (s) => { ps = s.docs.map(isi).sort(urutNama); gambar(); }, (e) => toast(pesanError(e), true)));
  sub(onSnapshot(rc('absensi', sid, 'hadir'), (s) => { hd = new Map(s.docs.map((y) => [y.id, isi(y)])); gambar(); }, (e) => toast(pesanError(e), true)));
  $('#tb').addEventListener('click', async (e) => {
    const id = e.target.dataset.id; if (!id) return; const p = ps.find((y) => y.id === id), h = hd.get(id);
    if (h && !await tanya(`<h3>Batalkan kehadiran ${esc(p.nama)}?</h3><p>Setelah sesi berakhir, peserta ini dihitung gugur.</p>`, 'Batalkan kehadiran', 'bahaya')) return;
    try { if (h) await deleteDoc(rd('absensi', sid, 'hadir', id)); else await setDoc(rd('absensi', sid, 'hadir', id), { nama: p.nama, ranting: p.ranting, sabuk: p.sabuk, kode: '', waktu: serverTimestamp(), oleh: S.kedudukan, status: 'present' }); } catch (er) { toast(pesanError(er), true); }
  });
  $('#besar').onclick = () => $('#qr').requestFullscreen && $('#qr').requestFullscreen();
  $('#hps').onclick = () => hapusSesi(sid);
  const detak = async () => {
    const t = kini(), q = $('#qr'); if (!q || sibuk) return;
    if (t < x.mulai.toMillis() || t > x.selesai.toMillis()) { q.innerHTML = `<p>${t < x.mulai.toMillis() ? `Kode QR muncul pukul ${jam(x.mulai)}` : 'Sesi sudah berakhir'}</p>`; $('#ket').textContent = ''; return; }
    if (t >= ganti) {
      sibuk = true; const baru = kodeAcak();
      try {
        // Kode sebelumnya masih diterima satu putaran, supaya pindaian di detik terakhir tidak gagal.
        const ada = await getDoc(rd('absensi', sid, 'kode', 'aktif')); // bisa berasal dari layar panitia lain
        await setDoc(rd('absensi', sid, 'kode', 'aktif'), { kode: baru, lama: ada.exists() ? ada.data().kode : baru, sampai: Timestamp.fromMillis(t + 60000) });
        kode = baru; ganti = t + 30000;
        const k = window.qrcode(0, 'M'); k.addData(`${location.origin}${location.pathname}#/absen/${sid}/${kode}`); k.make(); if ($('#qr')) $('#qr').innerHTML = k.createSvgTag({ scalable: true, margin: 2 });
      } catch (er) { ganti = kini() + 5000; toast(pesanError(er), true); }
      sibuk = false;
    }
    if ($('#ket')) $('#ket').textContent = `Kode berganti dalam ${Math.max(0, Math.ceil((ganti - kini()) / 1000))} detik. Biarkan halaman ini terbuka.`;
  };
  detak(); const iv = setInterval(detak, 1000); sub(() => clearInterval(iv));
}
// Menghapus dokumen beserta isi subkoleksinya.
export async function hapusIsi(ref, koleksi) {
  const ds = (await Promise.all(koleksi.map((c) => getDocs(c)))).flatMap((s) => s.docs.map((y) => y.ref)); ds.push(ref);
  for (let i = 0; i < ds.length; i += 400) { const b = writeBatch(db); ds.slice(i, i + 400).forEach((r) => b.delete(r)); await b.commit(); }
}
