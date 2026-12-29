// Peserta: profil + ID card, serta nilai dan rekap miliknya sendiri.
import { F, S, $, esc, toast, pesanError, kerangka, judul, db, rd, rc, isi, namaRanting, tglPanjang, gambarAman, galatHtml, KOMPONEN, itemKomponen, skorFisik, hitungNilai, cekGugur, kini } from './state.js';
import { unduhKartu, nomorPeserta } from './idcard.js';
import { pdfPeserta, d1 } from './pdf.js';

const { doc, getDoc, getDocs } = F;

export async function halamanProfil() {
  kerangka('<p class="loading">Memuat...</p>', 'a/profil');
  try {
    const [ps, pr] = await Promise.all([getDoc(rd('peserta', S.user.uid)), getDoc(doc(db, 'anggota', S.user.uid, 'pribadi', 'data'))]);
    if (!ps.exists()) { S.peserta = null; S.rute(); return; }
    const p = S.peserta = isi(ps), foto = pr.exists() ? pr.data().foto || '' : '', u = S.ujian;
    $('#main').innerHTML = `${judul('Profil peserta', `${esc(u.nama)}${u.tanggal ? ' · ' + tglPanjang(u.tanggal) : ''}${u.lokasi ? ' · ' + esc(u.lokasi) : ''}`)}
      <div class="grid g2"><div class="card profil">${gambarAman(foto) ? `<img class="foto" src="${gambarAman(foto)}" alt="Foto ${esc(p.nama)}">` : ''}
        <dl class="data"><dt>Nama</dt><dd>${esc(p.nama)}</dd><dt>Nomor peserta</dt><dd>${p.nomor ? nomorPeserta(p) : 'Diberikan setelah lunas'}</dd><dt>Ranting</dt><dd>${esc(namaRanting(p.ranting))}</dd><dt>Tingkatan</dt><dd>${esc(p.sabuk)}</dd></dl></div>
      <div class="card"><h2>Pembayaran dan ID card</h2><p><span class="pill ${p.lunas ? 'pill-hijau' : 'pill-kuning'}">${p.lunas ? 'Sudah bayar' : 'Belum bayar'}</span></p>
        <p>${p.lunas ? 'ID card siap diunduh. Cetak dan bawa saat ujian.' : 'ID card bisa diunduh setelah panitia menandai pembayaran Anda.'}</p>
        <button id="uk" ${p.lunas ? '' : 'disabled'}>Unduh ID card</button></div></div>
      ${foto ? '' : `<div class="ban">Foto belum ada. Tambahkan lewat menu Profil di aplikasi ${esc(S.web.namaTim)} supaya muncul di ID card.</div>`}`;
    $('#uk').addEventListener('click', async (e) => { e.target.disabled = true; try { await unduhKartu(p, foto); } catch (er) { toast(pesanError(er), true); } e.target.disabled = false; });
  } catch (e) { $('#main').innerHTML = galatHtml(e); }
}

export async function halamanNilaiSaya() {
  kerangka('<p class="loading">Memuat...</p>', 'a/nilai');
  try {
    const uid = S.user.uid, p = S.peserta, u = S.ujian;
    const [ns, ab] = await Promise.all([getDoc(rd('nilai', uid)), getDocs(rc('absensi'))]);
    const n = ns.exists() ? ns.data() : {}, h = hitungNilai(n, u, p.sabuk);
    const sesi = ab.docs.map(isi).map((s) => ({ ...s, selesaiMs: s.selesai.toMillis() }));
    const hadir = new Set((await Promise.all(sesi.map((s) => getDoc(rd('absensi', s.id, 'hadir', uid))))).map((x, i) => (x.exists() ? sesi[i].id : null)));
    const gugur = cekGugur({ sabuk: p.sabuk, daftarMs: p.daftarPada.toMillis() }, sesi, (id) => hadir.has(id), kini());
    const kkm = Number(u.kkm) || 0;
    const rinci = (k) => (k === 'tulis' ? (n.tulis ? `<tr><td>Jawaban benar</td><td class="angka">${n.tulis.benar} dari ${n.tulis.total}</td><td class="angka">${d1(h.tulis.nilai)}</td></tr>` : '')
      : k === 'kraepelin' ? (n.kraepelin ? `<tr><td>Benar / salah</td><td class="angka">${n.kraepelin.benar} / ${n.kraepelin.salah}</td><td class="angka">${d1(h.kraepelin.nilai)}</td></tr>` : '')
        : itemKomponen(u, k).map(([id, t]) => { const v = (n[k] || {})[id]; return `<tr><td>${t}</td><td class="angka">${v ?? '-'}</td><td class="angka">${d1(k === 'fisik' ? skorFisik(u, p.sabuk, id, v) : v)}</td></tr>`; }).join(''));
    $('#main').innerHTML = `${judul('Nilai dan rekap', 'Nilai diisi panitia dan hanya bisa dilihat di sini.')}
      <div class="card ringkas"><div><span class="muted">Nilai akhir</span><b class="besar">${gugur ? '-' : h.ada ? d1(h.akhir) : '-'}</b></div>
        <p>${gugur ? '<span class="pill pill-merah">Gugur</span> Anda tidak tercatat hadir pada sesi absensi.' : !h.ada ? 'Belum ada nilai yang masuk.' : !h.lengkap ? 'Nilai sementara. Ujian yang belum dinilai masih dihitung 0.' : kkm ? (h.akhir >= kkm ? '<span class="pill pill-hijau">Lulus</span>' : `<span class="pill pill-kuning">Belum lulus</span> Batas lulus ${d1(kkm)}.`) : 'Semua ujian sudah dinilai.'}</p>
        <button id="up" ${h.ada ? '' : 'disabled'}>Unduh hasil (PDF)</button></div>
      <div class="grid g2">${KOMPONEN.map(([k, t]) => `<div class="card"><h2>${t} <span class="nilai-kanan">${d1(h[k].nilai)}</span></h2>${rinci(k) ? `<table><thead><tr><th>Ujian</th><th class="angka">Hasil</th><th class="angka">Nilai</th></tr></thead><tbody>${rinci(k)}</tbody></table>` : '<p class="muted">Belum ada nilai.</p>'}</div>`).join('')}</div>`;
    $('#up').addEventListener('click', async (e) => { e.target.disabled = true; try { await pdfPeserta(p, n, h, gugur); } catch (er) { toast(pesanError(er), true); } e.target.disabled = false; });
  } catch (e) { $('#main').innerHTML = galatHtml(e); }
}
