// Admin: rekap semua nilai, peringkat pesilat dan ranting, serta PDF global.
import { F, S, $, esc, toast, pesanError, kerangka, judul, rc, isi, sub, namaRanting, KOMPONEN, lencanaKat, halanganSertifikat, cukupPredikat, hitungNilai, peringkat, peringkatRanting, cekGugur, kini, galatHtml, tingkatUji } from './state.js';
import { saringHtml, saring } from './admin-peserta.js';
import { pdfGlobal, d1 } from './pdf.js';
import { status, absensiPertama } from './hadir.js';
import { unduhSertifikat } from './sertifikat.js';
import { dialogSertifikat, tandaiUnduh } from './admin-unduh.js';

const { getDocs, onSnapshot } = F;
export async function adminRekap() {
  kerangka(`${judul('Rekap nilai', 'Peringkat tersusun otomatis dari nilai tertinggi. Kategori: SB mulai 90, B 70, C 50, K 30, SK di bawah 30.')}<div class="grid g2"><div class="card juara"><span class="muted">Pesilat terbaik</span><b id="j1">-</b><span id="k1"></span></div><div class="card juara"><span class="muted">Ranting terbaik</span><b id="j2">-</b><span id="k2"></span></div></div>
    <div class="card"><div class="baris"><h2>Peringkat pesilat</h2><div class="aksi"><button id="pdf" disabled>Unduh PDF semua data</button><button id="srt" disabled>Unduh sertifikat</button></div></div>${saringHtml('<select id="ur" aria-label="Urutkan"><option value="akhir">Urut nilai akhir</option>' + KOMPONEN.map(([k, n]) => `<option value="${k}">Urut ${n}</option>`).join('') + '<option value="ranting">Urut nama ranting</option></select>')}
    <div class="gulir"><table><thead><tr><th>Peringkat</th><th>Nama</th><th>Ranting</th><th>Sabuk</th><th>Naik ke</th>${KOMPONEN.map(([, n]) => `<th class="angka">${n}</th>`).join('')}<th class="angka">Nilai akhir</th><th>Kategori</th>${S.ujian.krpAktif ? '<th>Kraepelin</th>' : ''}</tr></thead><tbody id="tb"><tr><td colspan="13">Memuat...</td></tr></tbody></table></div></div>
    <div class="card"><h2>Peringkat ranting</h2><p class="muted">Dari rata-rata nilai akhir peserta yang tidak gugur.</p><div class="gulir"><table><thead><tr><th>Peringkat</th><th>Ranting</th><th class="angka">Peserta dinilai</th><th class="angka">Gugur</th><th class="angka">Rata-rata</th><th>Pesilat terbaik</th></tr></thead><tbody id="tr"></tbody></table></div></div>`, 'admin/rekap');
  let ps = null, nl = null, sesi = [], hadir = {}, semua = [], rt = [];
  const gambar = () => {
    if (!ps || !nl) return;
    // Peringkat dihitung ulang untuk hasil saringan, sehingga terbaik per ranting/tingkatan langsung terlihat.
    const t = peringkat(saring(semua).map((x) => ({ ...x }))), u = $('#ur').value;
    if (u === 'ranting') t.sort((a, b) => namaRanting(a.ranting).localeCompare(namaRanting(b.ranting)) || (a.rank ?? 1e9) - (b.rank ?? 1e9)); else if (u !== 'akhir') t.sort((a, b) => (b.h[u].nilai ?? -1) - (a.h[u].nilai ?? -1));
    $('#tb').innerHTML = t.map((x) => `<tr class="${x.rank && x.rank <= 3 && x.h.ada ? 'tiga' : ''}"><td><b>${x.rank ?? '-'}</b></td><td>${esc(x.nama)}</td><td>${esc(namaRanting(x.ranting))}</td><td>${esc(x.sabuk)}</td><td>${esc(x.naikKe || '-')}</td>${KOMPONEN.map(([k]) => `<td class="angka">${d1(x.h[k].nilai)}</td>`).join('')}<td class="angka"><b>${x.gugur ? '-' : d1(x.h.akhir)}</b></td><td>${x.gugur ? '<span class="pill pill-merah">Gugur</span>' : `${lencanaKat(x.h.kategori)}${!x.h.lengkap ? '<div class="muted">belum lengkap</div>' : !cukupPredikat(x.h.kategori, S.ujian.minSertifikat) ? '<div class="muted">remedi</div>' : halanganSertifikat(x, x.h, false, S.ujian) ? '<div class="muted">belum bayar</div>' : `<div><button class="tautan" data-sr="${esc(x.id)}">Sertifikat</button></div>`}${x.sabukMs ? `<div class="muted">${esc(S.web.namaTim)}: sabuk ${esc(x.sabukMs)}</div>` : ''}`}</td>${S.ujian.krpAktif ? `<td>${x.h.krp ? `${lencanaKat(x.h.krp.kategori)}<div class="muted">${x.h.krp.benar} benar, ${x.h.krp.lulus ? 'lulus' : 'belum lulus'}</div>` : '-'}</td>` : ''}</tr>`).join('') || '<tr><td colspan="13">Tidak ada peserta.</td></tr>';
  };
  const olah = () => {
    if (!ps || !nl || !$('#tb')) return; const w = kini();
    semua = peringkat(ps.map((p) => ({ ...p, h: hitungNilai(nl.get(p.id), S.ujian, tingkatUji(p)), gugur: cekGugur({ sabuk: tingkatUji(p), daftarMs: p.daftarPada.toMillis() }, sesi, (id) => status((hadir[id] || new Map()).get(p.id)), w) })));
    rt = peringkatRanting(semua); const a = semua.filter((x) => x.rank === 1 && x.h.ada), b = rt.filter((x) => x.rank === 1 && x.rata > 0);
    $('#j1').textContent = a.map((x) => x.nama).join(', ') || '-'; $('#k1').textContent = a.length ? `${namaRanting(a[0].ranting)}, nilai ${d1(a[0].h.akhir)}` : '';
    $('#j2').textContent = b.map((x) => namaRanting(x.ranting)).join(', ') || '-'; $('#k2').textContent = b.length ? `Rata-rata ${d1(b[0].rata)} dari ${b[0].peserta} peserta` : '';
    $('#tr').innerHTML = rt.map((r) => `<tr><td><b>${r.peserta ? r.rank : '-'}</b></td><td>${esc(namaRanting(r.ranting))}</td><td class="angka">${r.peserta}</td><td class="angka">${r.gugur}</td><td class="angka">${r.peserta ? d1(r.rata) : '-'}</td><td>${r.terbaik ? `${esc(r.terbaik.nama)} (${d1(r.terbaik.h.akhir)})` : '-'}</td></tr>`).join('');
    $('#pdf').disabled = !semua.length; $('#srt').disabled = !semua.length; gambar();
  };
  ['q', 'fr', 'ft', 'ur'].forEach((i) => $('#' + i).addEventListener('input', gambar));
  $('#tb').addEventListener('click', async (e) => { const x = semua.find((y) => y.id === e.target.dataset.sr); if (!x) return; e.target.disabled = true; try { await unduhSertifikat(x, x.h.kategori, absensiPertama(sesi)); await tandaiUnduh(x, x.h.kategori); } catch (er) { toast(pesanError(er), true); } e.target.disabled = false; });
  $('#srt').addEventListener('click', () => dialogSertifikat(semua, absensiPertama(sesi)));
  $('#pdf').addEventListener('click', async (e) => { e.target.disabled = true; try { await pdfGlobal(semua, rt); } catch (er) { toast(pesanError(er), true); } e.target.disabled = false; });
  try {
    sesi = (await getDocs(rc('absensi'))).docs.map(isi).map((s) => ({ ...s, selesaiMs: s.selesai.toMillis() }));
    const h = await Promise.all(sesi.map((s) => getDocs(rc('absensi', s.id, 'hadir')))); sesi.forEach((s, i) => { hadir[s.id] = new Map(h[i].docs.map((x) => [x.id, x.data()])); });
  } catch (e) { $('#main').innerHTML = galatHtml(e); return; }
  if (!$('#tb')) return;
  const gagal = (e) => { $('#main').innerHTML = galatHtml(e); };
  sub(onSnapshot(rc('peserta'), (s) => { ps = s.docs.map(isi); olah(); }, gagal)); sub(onSnapshot(rc('nilai'), (s) => { nl = new Map(s.docs.map((x) => [x.id, x.data()])); olah(); }, gagal));
}
