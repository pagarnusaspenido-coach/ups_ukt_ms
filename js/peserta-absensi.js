// Peserta: absen dengan memindai kode QR di layar panitia.
import { F, S, $, esc, toast, pesanError, kerangka, judul, rd, rc, isi, rentang, modal, muatSkrip, galatHtml, kini, jam, tingkatUji } from './state.js';

const { getDoc, getDocs, setDoc, serverTimestamp } = F;

export async function prosesKode(sid, kode) {
  kerangka('<p class="loading">Mencatat kehadiran...</p>', 'a/absensi');
  const p = S.peserta; let hasil;
  try {
    const ref = rd('absensi', sid, 'hadir', S.peserta.id);
    const ada = await getDoc(ref);
    if (ada.exists()) hasil = ada.data().status === 'absen' ? ['ban err', 'Panitia sudah menandai Anda tidak hadir. Hubungi panitia.'] : ['sukses', 'Anda sudah tercatat hadir di sesi ini.'];
    else { await setDoc(ref, { nama: p.nama, ranting: p.ranting, sabuk: p.sabuk, kode, waktu: serverTimestamp(), oleh: 'peserta', status: 'present' }); hasil = ['sukses', 'Kehadiran Anda tercatat.']; }
  } catch (e) {
    hasil = ['ban err', String(e.code).includes('permission-denied') ? 'Kode tidak berlaku. Kode berganti setiap 30 detik dan hanya berlaku pada jam sesi untuk tingkatan yang ditentukan. Pindai lagi kode yang sedang tampil di layar panitia.' : pesanError(e)];
  }
  await halamanAbsensiSaya(hasil);
}

export async function halamanAbsensiSaya(hasil) {
  if (!hasil) kerangka('<p class="loading">Memuat...</p>', 'a/absensi');
  else history.replaceState(null, '', '#/a/absensi');
  try {
    const p = S.peserta;
    const sesi = (await getDocs(rc('absensi'))).docs.map(isi).filter((s) => s.sabuk.includes(tingkatUji(p))).sort((a, b) => a.mulai.toMillis() - b.mulai.toMillis());
    const hd = await Promise.all(sesi.map((s) => getDoc(rd('absensi', s.id, 'hadir', S.peserta.id))));
    const t = kini();
    $('#main').innerHTML = `${judul('Absensi', 'Pindai kode QR yang ditampilkan panitia di lokasi ujian.')}${hasil ? `<div class="${hasil[0]}" role="status">${esc(hasil[1])}</div>` : ''}
      <div class="card"><button id="scan">Pindai kode QR</button><p class="muted">Izinkan akses kamera saat diminta.</p></div>
      <div class="card"><h2>Sesi absensi</h2>${sesi.length ? `<div class="gulir"><table><thead><tr><th>Sesi</th><th>Waktu</th><th>Status</th></tr></thead><tbody>${sesi.map((s, i) => { const ada = hd[i].exists();
        const absen = ada && hd[i].data().status === 'absen', man = s.mode === 'manual';
        const st = absen ? ['pill-merah', 'Tidak hadir'] : ada ? ['pill-hijau', 'Hadir ' + jam(hd[i].data().waktu)] : man ? ['pill-abu', 'Diisi panitia'] : t > s.selesai.toMillis() ? ['pill-merah', 'Tidak hadir'] : t < s.mulai.toMillis() ? ['pill-abu', 'Belum dibuka'] : ['pill-kuning', 'Sedang dibuka'];
        return `<tr><td>${esc(s.nama)}</td><td>${rentang(s)}</td><td><span class="pill ${st[0]}">${st[1]}</span></td></tr>`; }).join('')}</tbody></table></div>` : '<p class="muted">Panitia belum membuat sesi absensi.</p>'}</div>`;
    $('#scan').addEventListener('click', pindai);
  } catch (e) { $('#main').innerHTML = galatHtml(e); }
}

async function pindai() {
  const m = modal('<h3>Arahkan ke kode QR</h3><div class="kamera"><video autoplay playsinline muted></video></div><button type="button" class="alt" id="bt">Batal</button>', { lebar: 480 });
  const v = $('video', m.kotak); let strm = null, jalan = true;
  const tutup = () => { jalan = false; if (strm) strm.getTracks().forEach((t) => t.stop()); m.tutup(); };
  $('#bt', m.kotak).onclick = tutup; m.el.addEventListener('mousedown', (e) => { if (e.target === m.el) tutup(); });
  window.addEventListener('hashchange', tutup, { once: true });
  try {
    if (!navigator.mediaDevices) throw new Error('Kamera tidak tersedia di browser ini.');
    await muatSkrip('jsQR.js');
    strm = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    if (!jalan) { strm.getTracks().forEach((t) => t.stop()); return; }
    v.srcObject = strm; await v.play();
  } catch (e) { tutup(); toast(e.name === 'NotAllowedError' ? 'Akses kamera ditolak. Izinkan kamera untuk situs ini, atau pindai dengan aplikasi kamera HP.' : `Kamera tidak bisa dibuka. ${e.message}`, true); return; }
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
  const cek = () => {
    if (!jalan) return;
    if (v.videoWidth) {
      const sk = Math.min(1, 640 / v.videoWidth); c.width = v.videoWidth * sk; c.height = v.videoHeight * sk; g.drawImage(v, 0, 0, c.width, c.height);
      const q = window.jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
      const h = q && /#\/absen\/([\w-]+)\/([\w-]+)$/.exec(q.data);
      if (h) { tutup(); prosesKode(h[1], h[2]); return; }
    }
    setTimeout(cek, 150);
  };
  cek();
}
