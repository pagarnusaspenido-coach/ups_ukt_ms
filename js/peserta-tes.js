// Peserta: daftar sesi tes, pengerjaan tes tulis dan Kraepelin, serta layar terkunci.
import { F, S, $, $$, esc, toast, pesanError, kerangka, judul, rd, rc, isi, rentang, sub, kini, setJam, tanya, galatHtml, urutanAcak, lajurKraepelin, tingkatUji } from './state.js';
import { hadirSaya } from './hadir.js';
import { mulaiJaga, masukPenuh, keluarPenuh, bisaPenuh } from './pengaman.js';

const { getDoc, getDocFromServer, setDoc, updateDoc, onSnapshot, serverTimestamp } = F;
const NAMA = { tulis: 'Tes tulis', kraepelin: 'Kraepelin' };
const LABEL = { berjalan: ['pill-kuning', 'Sedang dikerjakan'], terkunci: ['pill-merah', 'Terkunci'], diizinkan: ['pill-kuning', 'Boleh dilanjutkan'], selesai: ['pill-hijau', 'Selesai'], dihentikan: ['pill-merah', 'Dihentikan'] };
export const labelStatus = (s) => `<span class="pill ${LABEL[s][0]}">${LABEL[s][1]}</span>`;
export const menit = (d) => [d >= 60 ? `${Math.floor(d / 60)} menit` : '', d % 60 ? `${d % 60} detik` : ''].filter(Boolean).join(' ');
const jamSisa = (md) => { const d = Math.max(0, Math.ceil(md / 1000)); return `${String(Math.floor(d / 60)).padStart(2, '0')}:${String(d % 60).padStart(2, '0')}`; };
const esaiSaya = (t) => (t.esai || []).filter((q) => !q.sabuk || q.sabuk === tingkatUji(S.peserta));
const kunciLokal = (tid) => `ujian_jwb_${tid}_${S.peserta.id}`;
const bacaLokal = (tid) => { try { return JSON.parse(localStorage.getItem(kunciLokal(tid))) || {}; } catch (e) { return {}; } };
const tulisLokal = (tid, j) => { try { localStorage.setItem(kunciLokal(tid), JSON.stringify(j)); } catch (e) { /* abaikan */ } };
const hapusLokal = (tid) => { try { localStorage.removeItem(kunciLokal(tid)); } catch (e) { /* abaikan */ } };

const tidakHadir = '<div class="card"><h2>Anda tidak tercatat hadir</h2><p>Absensi sudah ditutup dan nama Anda belum tercatat, jadi tes tidak bisa dibuka. Hubungi panitia bila Anda sebenarnya hadir.</p></div>';
export async function halamanTesSaya(tipe, tid) {
  if (tid) { await halamanSatuTes(tipe, tid); return; }
  kerangka(`${judul(NAMA[tipe], 'Tes muncul di sini sesuai tingkatan dan jam yang ditentukan panitia.')}<div id="isi"><p class="loading">Memuat...</p></div>`, `a/${tipe}`);
  let versi = 0, data = null;
  const gambar = () => { const el = $('#isi'); if (!el || !data) return; const { ds, kj, es, gugur } = data; if (gugur) { el.innerHTML = tidakHadir; return; }
    el.innerHTML = ds.length ? ds.map((t, i) => { const k = kj[i] && kj[i].exists() ? kj[i].data() : null, w = kini(), buka = w >= t.mulai.toMillis() && w <= t.selesai.toMillis();
      if (t.mode === 'manual') return `<div class="card baris"><div><h2>${esc(t.nama)}</h2><p class="muted">${rentang(t)}</p><p>Pilihan ganda dikerjakan di kertas. Soal esainya bisa diisi di sini.</p></div><div>${es[i] && es[i].exists() ? '<span class="pill pill-hijau">Esai terkirim</span>' : w >= t.mulai.toMillis() && w <= t.selesai.toMillis() + 7200000 ? `<a class="btn" href="#/a/${tipe}/${t.id}">Isi soal esai</a>` : `<span class="pill pill-abu">${w < t.mulai.toMillis() ? 'Belum dibuka' : 'Sudah ditutup'}</span>`}</div></div>`;
      return `<div class="card baris"><div><h2>${esc(t.nama)}</h2><p class="muted">${rentang(t)} · ${menit(t.durasiDetik)}${t.jumlahSoal ? ` · ${t.jumlahSoal[tingkatUji(S.peserta)] || 0} soal` : ''}</p></div>
        <div>${k && ['selesai', 'dihentikan'].includes(k.status) ? (es[i] && !es[i].exists() && w <= t.selesai.toMillis() + 7200000 ? `<a class="btn" href="#/a/${tipe}/${t.id}">Isi soal esai</a>` : labelStatus(k.status)) : k ? `<a class="btn" href="#/a/${tipe}/${t.id}">Lanjutkan</a>` : buka ? `<a class="btn" href="#/a/${tipe}/${t.id}">Buka tes</a>` : `<span class="pill pill-abu">${w < t.mulai.toMillis() ? 'Belum dibuka' : 'Sudah ditutup'}</span>`}</div></div>`; }).join('') : '<div class="card"><p>Belum ada tes untuk tingkatan Anda.</p></div>';
  };
  sub(onSnapshot(rc('tes'), async (s) => {
    const v = ++versi;
    const ds = s.docs.map(isi).filter((t) => t.tipe === tipe && (t.mode !== 'manual' || esaiSaya(t).length) && t.sabuk.includes(tingkatUji(S.peserta))).sort((a, b) => a.mulai.toMillis() - b.mulai.toMillis());
    const [kj, es] = await Promise.all([Promise.all(ds.map((t) => getDoc(rd('tes', t.id, 'pengerjaan', S.peserta.id)).catch(() => null))), Promise.all(ds.map((t) => (esaiSaya(t).length ? getDoc(rd('tes', t.id, 'esai', S.peserta.id)).catch(() => null) : null)))]);
    const { gugur } = await hadirSaya().catch(() => ({ gugur: false })); if (v !== versi) return; data = { ds, kj, es, gugur }; gambar();
  }, (e) => { const el = $('#isi'); if (el) el.innerHTML = galatHtml(e); }));
  // Segarkan status buka/tutup dari data yang sudah ada, tanpa membaca ulang database.
  const iv = setInterval(gambar, 20000); sub(() => clearInterval(iv));
}

async function halamanSatuTes(tipe, tid) {
  kerangka('<p class="loading">Memuat...</p>', `a/${tipe}`);
  const ref = rd('tes', tid, 'pengerjaan', S.peserta.id), p = S.peserta;
  let t, paket = null, terakhir = null, ulang = 0, sesi = null; // sesi: tes yang sedang berjalan di layar ini
  try { const d = await getDoc(rd('tes', tid)); if (!d.exists()) throw new Error('Tes tidak ditemukan.'); t = isi(d); } catch (e) { $('#main').innerHTML = galatHtml(e); return; }

  if (t.mode === 'manual') { // tes di kertas: di HP hanya mengisi esai
    if ((await hadirSaya().catch(() => ({ gugur: false }))).gugur) { $('#main').innerHTML = tidakHadir; return; }
    const w = kini(), e = await getDoc(rd('tes', tid, 'esai', p.id)).catch(() => null), q = esaiSaya(t);
    if (!q.length || (e && e.exists()) || w < t.mulai.toMillis() || w > t.selesai.toMillis() + 7200000) { location.replace(`#/a/${tipe}`); return; }
    layarEsai(q); return;
  }
  // ----- layar di luar pengerjaan -----
  async function layarAwal() {
    if ((await hadirSaya().catch(() => ({ gugur: false }))).gugur) { $('#main').innerHTML = tidakHadir; return; }
    $('#main').innerHTML = `<div class="kotak lebar"><div class="card"><h1>${esc(t.nama)}</h1><p>Waktu mengerjakan <b>${menit(t.durasiDetik)}</b>${t.jumlahSoal ? `, <b>${t.jumlahSoal[tingkatUji(p)]} soal</b> untuk naik ke ${esc(tingkatUji(p))}` : ''}.</p>
      ${tipe === 'kraepelin' ? `<p>Jumlahkan dua angka yang disorot, lalu tekan <b>angka satuannya saja</b>. Contoh: 8 + 7 = 15, tekan <b>5</b>. Lajur berganti otomatis setiap ${t.detikLajur} detik, terus kerjakan sampai waktu habis.</p>` : ''}
      <div class="ban"><b>Setelah tes dimulai, jangan keluar dari halaman ini.</b> Pindah aplikasi, membagi layar, menurunkan panel notifikasi, atau mematikan layar akan mengunci tes sampai panitia mengizinkan. Batasnya ${S.ujian.batasKeluar} kali, setelah itu tes dihentikan.</div>
      <ul><li>Aktifkan mode Jangan Ganggu supaya tidak ada telepon atau notifikasi masuk.</li><li>Pastikan baterai dan internet cukup.</li>${bisaPenuh() ? '' : '<li>Perangkat ini tidak mendukung layar penuh. Aturan yang lain tetap berlaku.</li>'}</ul>
      <button id="mulai" class="penuh">Mulai tes</button><p class="tengah"><a href="#/a/${tipe}">Kembali</a></p></div></div>`;
    $('#mulai').addEventListener('click', async (e) => {
      e.target.disabled = true; const penuh = masukPenuh(); // harus dipanggil langsung dari sentuhan pengguna
      try {
        await penuh; hapusLokal(tid); const s = Date.now(); S.tesAktif = true;
        await setDoc(ref, { nama: p.nama, ranting: p.ranting, sabuk: tingkatUji(p), status: 'berjalan', jawaban: {}, keluar: 0, tambahan: 0, mulaiPada: serverTimestamp(), diperbarui: serverTimestamp() });
        await jalankan(s, 'mulaiPada');
      } catch (er) { S.tesAktif = false; keluarPenuh(); toast(String(er.code).includes('permission-denied') ? 'Tes tidak bisa dimulai. Periksa jam tes dan tingkatan Anda.' : pesanError(er), true); e.target.disabled = false; }
    });
  }
  function layarKunci(k) {
    $('#main').innerHTML = `<div class="kotak"><div class="card tengah kunci"><h1>Tes terkunci</h1><p>Anda keluar dari halaman tes (${k.keluar} dari ${S.ujian.batasKeluar} kesempatan). Nama Anda sudah muncul di layar panitia.</p><p><b>Tunggu panitia mengizinkan.</b> Halaman ini terbuka sendiri, tidak perlu dimuat ulang.</p>
      <p class="muted">${tipe === 'kraepelin' ? 'Waktu Kraepelin tetap berjalan selama terkunci.' : 'Waktu tes dihentikan sementara selama terkunci. Jawaban Anda tersimpan.'}</p></div></div>`;
  }
  function layarLanjut() {
    $('#main').innerHTML = `<div class="kotak"><div class="card tengah"><h1>Panitia mengizinkan</h1><p>Waktu sudah berjalan lagi. Tekan tombol untuk melanjutkan.</p><button id="lanjut" class="penuh">Lanjutkan tes</button></div></div>`;
    $('#lanjut').addEventListener('click', async (e) => {
      e.target.disabled = true; const penuh = masukPenuh();
      try { await penuh; const s = Date.now(); S.tesAktif = true; await updateDoc(ref, { status: 'berjalan', diperbarui: serverTimestamp() }); await jalankan(s, 'diperbarui'); } catch (er) { S.tesAktif = false; toast(pesanError(er), true); e.target.disabled = false; }
    });
  }
  async function layarAkhir(k) {
    hapusLokal(tid);
    const q = esaiSaya(t);
    if (q.length && kini() <= t.selesai.toMillis() + 7200000) { try { if (!(await getDoc(rd('tes', tid, 'esai', S.peserta.id))).exists()) { layarEsai(q); return; } } catch (e) { /* tampilkan layar selesai biasa */ } }
    $('#main').innerHTML = `<div class="kotak"><div class="card tengah"><h1>${k.status === 'selesai' ? 'Tes selesai' : 'Tes dihentikan'}</h1><p>${k.status === 'selesai' ? 'Jawaban Anda sudah terkirim.' : 'Batas keluar dari halaman tes sudah habis, atau panitia menghentikan tes. Jawaban yang sudah diisi tetap dinilai.'}</p><p>Nilai muncul di menu Nilai dan rekap setelah diproses panitia.</p><a class="btn" href="#/a/nilai">Lihat nilai</a></div></div>`;
  }

  // Esai diisi setelah pilihan ganda terkirim. Tidak dinilai dan tidak dikunci, karena papan ketik HP mengubah ukuran layar.
  function layarEsai(q) {
    const kl = `ujian_esai_${tid}_${S.peserta.id}`; let lama = {}; try { lama = JSON.parse(localStorage.getItem(kl)) || {}; } catch (e) { /* abaikan */ }
    $('#main').innerHTML = `<div class="kotak lebar"><div class="card"><h1>Soal esai</h1><p>${t.mode === 'manual' ? 'Isi setelah lembar pilihan gandamu selesai.' : 'Jawaban pilihan ganda sudah terkirim.'} Pertanyaan berikut tidak ada benar atau salahnya dan tidak memengaruhi nilai. Jawab dengan jujur memakai kata-katamu sendiri. Jawaban dibaca panitia, dan bisa diringkas dengan bantuan AI untuk pelatih.</p>
      <form id="fe">${q.map((x, i) => `<label for="e${i}">${i + 1}. ${esc(x.soal)}</label><textarea id="e${i}" rows="4" maxlength="1500">${esc(lama['e' + i] || '')}</textarea>`).join('')}<button class="penuh">Kirim jawaban esai</button></form></div></div>`;
    const ambil = () => Object.fromEntries(q.map((x, i) => ['e' + i, $('#e' + i).value.trim()]));
    $('#fe').addEventListener('input', () => { try { localStorage.setItem(kl, JSON.stringify(ambil())); } catch (e) { /* abaikan */ } });
    $('#fe').addEventListener('submit', async (e) => {
      e.preventDefault(); const j = ambil(), kosong = Object.values(j).filter((x) => !x).length; if (kosong && !await tanya(`<h3>${kosong} pertanyaan belum dijawab</h3><p>Tetap kirim?</p>`, 'Tetap kirim')) return; $('#fe button').disabled = true;
      try { await setDoc(rd('tes', tid, 'esai', S.peserta.id), { jawaban: j, waktu: serverTimestamp() }); try { localStorage.removeItem(kl); } catch (x) { /* abaikan */ } toast('Jawaban esai terkirim.'); location.hash = `#/a/${tipe}`; } catch (er) { toast(pesanError(er), true); $('#fe button').disabled = false; }
    });
  }

  // ----- pengerjaan -----
  async function jalankan(sebelum, kolom) {
    const d = isi(await getDocFromServer(ref)); if (sebelum) setJam(d[kolom], sebelum);
    if (tipe === 'tulis' && !paket) paket = (await getDoc(rd('tes', tid, 'paket', tingkatUji(p)))).data().soal;
    terakhir = 'berjalan';
    const jawaban = { ...d.jawaban, ...bacaLokal(tid) };
    const mulai = d.mulaiPada.toMillis(), batas = mulai + (t.durasiDetik + (d.tambahan || 0)) * 1000;
    let kotor = 0, tersimpan = Date.now(), selesaiSudah = false, iv = null;
    const simpan = (paksa) => { if (!kotor || (!paksa && kotor < 5 && Date.now() - tersimpan < 30000)) return; kotor = 0; tersimpan = Date.now(); updateDoc(ref, { jawaban: { ...jawaban }, diperbarui: serverTimestamp() }).catch(() => { kotor = 1; }); };
    const catat = (k, v) => { jawaban[k] = v; kotor++; tulisLokal(tid, jawaban); simpan(false); };
    const hentikan = () => { selesaiSudah = true; clearInterval(iv); berhentiJaga(); S.tesAktif = false; sesi = null; document.onkeydown = null; };
    const selesai = async () => {
      if (selesaiSudah) return; hentikan(); keluarPenuh(); terakhir = null;
      kerangka('<p class="loading">Mengirim jawaban...</p>', `a/${tipe}`);
      try { await updateDoc(ref, { status: 'selesai', jawaban, selesaiPada: serverTimestamp(), diperbarui: serverTimestamp() }); } catch (e) {
        $('#main').innerHTML = `<div class="kotak"><div class="card"><h2>Jawaban belum terkirim</h2><p>${esc(pesanError(e))}</p><button id="kirim">Kirim lagi</button></div></div>`; $('#kirim').onclick = () => location.reload();
      }
    };
    const berhentiJaga = mulaiJaga((sebab) => {
      hentikan(); keluarPenuh(); terakhir = null; const n = (d.keluar || 0) + 1;
      if (location.hash !== `#/a/${tipe}/${tid}`) history.replaceState(null, '', `#/a/${tipe}/${tid}`);
      kerangka('', `a/${tipe}`); layarKunci({ keluar: n });
      updateDoc(ref, { status: n >= S.ujian.batasKeluar ? 'dihentikan' : 'terkunci', keluar: n, jawaban, terkunciPada: serverTimestamp(), diperbarui: serverTimestamp() }).catch((e) => toast(pesanError(e), true));
      void sebab;
    });
    sesi = { hentikan };
    const papan = tipe === 'tulis' ? papanTulis(jawaban, catat, selesai) : papanKraepelin(jawaban, catat, mulai);
    const detak = () => { const sisa = batas - kini(); if (sisa <= 0) { selesai(); return; } const w = $('#waktu'); if (w) { w.textContent = jamSisa(sisa); w.classList.toggle('mepet', sisa < 60000); } papan(); simpan(false); };
    detak(); if (!selesaiSudah) iv = setInterval(detak, 200);
  }

  function papanTulis(jawaban, catat, selesai) {
    const urut = urutanAcak(paket.length, `${tid}|${S.peserta.id}`); let i = 0;
    $('#app').innerHTML = `<div class="tes"><header class="tes-atas"><b>${esc(t.nama)}</b><span id="waktu" class="waktu"></span></header><div id="soal" class="tes-isi"></div><nav id="nomor" class="nomor" aria-label="Nomor soal"></nav></div>`;
    const terisi = () => paket.filter((_, k) => jawaban['s' + k]).length;
    const gambar = () => {
      const q = paket[urut[i]], k = 's' + urut[i];
      $('#soal').innerHTML = `<p class="muted">Soal ${i + 1} dari ${paket.length}</p><h2 class="teks-soal">${esc(q.soal)}</h2>
        <div class="opsi" role="radiogroup">${q.opsi.map((o, x) => { const h = 'ABCD'[x]; return `<button type="button" role="radio" aria-checked="${jawaban[k] === h}" data-h="${h}" class="${jawaban[k] === h ? 'pilih' : ''}"><b>${h}</b><span>${esc(o)}</span></button>`; }).join('')}</div>
        <div class="aksi navigasi"><button type="button" class="alt" id="mundur" ${i ? '' : 'disabled'}>Sebelumnya</button>${i < paket.length - 1 ? '<button type="button" id="maju">Berikutnya</button>' : '<button type="button" class="hijau" id="akhiri">Selesai</button>'}</div>`;
      $$('.opsi button').forEach((b) => { b.onclick = () => { catat(k, b.dataset.h); gambar(); }; });
      $('#mundur').onclick = () => { i--; gambar(); };
      if ($('#maju')) $('#maju').onclick = () => { i++; gambar(); };
      if ($('#akhiri')) $('#akhiri').onclick = akhiri;
      $('#nomor').innerHTML = urut.map((s, x) => `<button type="button" class="${jawaban['s' + s] ? 'isi' : ''} ${x === i ? 'kini' : ''}" data-x="${x}">${x + 1}</button>`).join('') + '<button type="button" class="hijau lebar" id="akhiri2">Selesai</button>';
      $$('#nomor [data-x]').forEach((b) => { b.onclick = () => { i = Number(b.dataset.x); gambar(); }; }); $('#akhiri2').onclick = akhiri;
    };
    const akhiri = async () => { const kosong = paket.length - terisi(); if (await tanya(`<h3>Kirim jawaban?</h3><p>${kosong ? `<b>${kosong} soal belum dijawab.</b> ` : 'Semua soal sudah dijawab. '}Setelah dikirim, jawaban tidak bisa diubah.</p>`, 'Kirim jawaban')) selesai(); };
    gambar(); return () => {};
  }

  function papanKraepelin(jawaban, catat, mulai) {
    let lajur = -1, angka = [];
    $('#app').innerHTML = `<div class="tes krp"><header class="tes-atas"><b id="lajur"></b><span id="waktu" class="waktu"></span></header><div class="bar"><i id="maju-lajur"></i></div><div id="deret" class="deret"></div><div class="tombol-angka">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((n) => `<button type="button" data-n="${n}">${n}</button>`).join('')}</div></div>`;
    const gambar = () => { // dikerjakan dari bawah ke atas seperti lembar Kraepelin
      const n = (jawaban['k' + lajur] || '').length; let h = '';
      for (let k = n + 4; k >= n - 1; k--) h += k < 0 || k >= angka.length ? '<div>&nbsp;</div>' : `<div class="${k === n || k === n + 1 ? 'sorot' : ''}">${angka[k]}</div>`;
      $('#deret').innerHTML = h;
    };
    const tekan = (n) => { const k = 'k' + lajur, j = jawaban[k] || ''; if (lajur < 0 || j.length >= angka.length - 1) return; jawaban[k] = j + n; tulisLokal(tid, jawaban); gambar(); };
    $$('.tombol-angka button').forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); tekan(b.dataset.n); }));
    document.onkeydown = (e) => { if (/^\d$/.test(e.key) && !e.repeat) tekan(e.key); };
    return () => {
      const jalan = (kini() - mulai) / 1000, k = Math.max(0, Math.min(t.lajur - 1, Math.floor(jalan / t.detikLajur)));
      if (k !== lajur) { if (lajur >= 0 && jawaban['k' + lajur]) catat('k' + lajur, jawaban['k' + lajur]); lajur = k; angka = lajurKraepelin(`${tid}|${S.peserta.id}`, k, t.detikLajur); $('#lajur').textContent = `Lajur ${k + 1} dari ${t.lajur}`; gambar(); }
      $('#maju-lajur').style.width = `${Math.min(100, (jalan - k * t.detikLajur) / t.detikLajur * 100)}%`;
    };
  }

  // ----- mengikuti status dari server -----
  sub(onSnapshot(ref, async (s) => {
    if (!s.exists()) { if (sesi) { sesi.hentikan(); keluarPenuh(); kerangka('', `a/${tipe}`); } terakhir = null; if (!S.tesAktif) layarAwal(); return; }
    const k = isi(s);
    if (sesi) { if (k.status === 'berjalan') return; sesi.hentikan(); keluarPenuh(); terakhir = null; }
    if (S.tesAktif || k.status === terakhir) return;
    if (k.status === 'berjalan') {
      // Lembar kerja berjalan tetapi layar ini baru dibuka: halaman pernah ditutup atau dimuat ulang.
      if (++ulang > 3) return; // jangan mencoba terus bila server menolak
      terakhir = 'berjalan'; const habis = kini() > k.mulaiPada.toMillis() + (t.durasiDetik + (k.tambahan || 0)) * 1000, n = (k.keluar || 0) + 1;
      const ubah = habis ? { status: 'selesai', selesaiPada: serverTimestamp() } : { status: n >= S.ujian.batasKeluar ? 'dihentikan' : 'terkunci', keluar: n, terkunciPada: serverTimestamp() };
      try { await updateDoc(ref, { ...ubah, jawaban: { ...k.jawaban, ...bacaLokal(tid) }, diperbarui: serverTimestamp() }); } catch (e) {
        try { await updateDoc(ref, { ...ubah, diperbarui: serverTimestamp() }); } catch (e2) { toast(pesanError(e2), true); }
      }
      return;
    }
    terakhir = k.status;
    if (!$('#main')) kerangka('', `a/${tipe}`);
    if (k.status === 'terkunci') layarKunci(k); else if (k.status === 'diizinkan') layarLanjut(); else layarAkhir(k);
  }, (e) => { if (!$('#main')) kerangka('', `a/${tipe}`); $('#main').innerHTML = galatHtml(e); }));
}

