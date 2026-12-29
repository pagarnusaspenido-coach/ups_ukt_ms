// Admin dan panitia: pemasukan, pengeluaran, dan laporan pertanggungjawaban (LPJ) keuangan.
import { F, S, $, esc, toast, pesanError, kerangka, judul, rd, rc, isi, sub, rupiah, hariIni, tglPanjang, tanya, galatHtml, modal, muatXlsx } from './state.js';
import { siap, kop, gaya, kaki } from './pdf.js';
import { namaBerkas } from './idcard.js';

const { addDoc, updateDoc, deleteDoc, onSnapshot, serverTimestamp } = F;
const SARAN = { masuk: ['Uang pendaftaran', 'Iuran', 'Sponsor', 'Donasi', 'Kas ranting'], keluar: ['Konsumsi', 'Sertifikat dan sabuk', 'ID card dan cetak', 'Perlengkapan', 'Transportasi', 'Sewa tempat', 'Honor penguji'] };
export const total = (ds, j) => ds.filter((x) => x.jenis === j).reduce((a, x) => a + x.jumlah, 0);
const perKategori = (ds, j) => { const m = new Map(); ds.filter((x) => x.jenis === j).forEach((x) => m.set(x.kategori || 'Lain-lain', (m.get(x.kategori || 'Lain-lain') || 0) + x.jumlah)); return [...m].sort((a, b) => b[1] - a[1]); };

export function adminKeuangan() {
  let ds = [], ubah = null;
  kerangka(`${judul('Keuangan', esc(S.ujian.nama))}<div class="grid g3" id="rk"></div>
    <div class="grid g2"><div class="card"><h2 id="jf">Catat transaksi</h2><form id="fk"><div class="aksi"><label><input type="radio" name="jn" value="masuk" checked> Pemasukan</label><label><input type="radio" name="jn" value="keluar"> Pengeluaran</label></div>
      <div class="row"><div><label for="kt">Tanggal</label><input id="kt" type="date" value="${hariIni()}"></div><div><label for="kj">Jumlah (Rp)</label><input id="kj" inputmode="numeric" placeholder="150.000"></div></div><label for="kk">Kategori</label><input id="kk" list="dk" maxlength="60"><datalist id="dk"></datalist><label for="kn">Keterangan</label><input id="kn" maxlength="200"><div class="aksi"><button>Simpan</button><button type="button" class="alt" id="batal" hidden>Batal ubah</button></div></form></div>
    <div class="card"><h2>Laporan</h2><p>LPJ berisi rekap per kategori, rincian transaksi, saldo, dan kolom tanda tangan.</p><div class="aksi"><button id="lpj">Buat LPJ (PDF)</button><button id="xl" class="alt">Unduh Excel</button></div></div></div>
    <div class="card"><h2>Riwayat transaksi</h2><div class="gulir"><table><thead><tr><th>Tanggal</th><th>Kategori</th><th>Keterangan</th><th class="angka">Pemasukan</th><th class="angka">Pengeluaran</th><th class="angka">Saldo</th><th></th></tr></thead><tbody id="tb"></tbody></table></div></div>`, 'admin/keuangan');
  const saran = () => { $('#dk').innerHTML = SARAN[$('input[name=jn]:checked').value].map((x) => `<option value="${x}">`).join(''); }; saran(); $('#fk').addEventListener('change', (e) => { if (e.target.name === 'jn') saran(); });
  $('#kj').addEventListener('input', () => { const a = $('#kj').value.replace(/\D/g, '').slice(0, 10); $('#kj').value = a ? Number(a).toLocaleString('id-ID') : ''; });
  const kosong = () => { ubah = null; const t = $('#kt').value, j = $('input[name=jn]:checked').value; $('#fk').reset(); $('#kt').value = t; $(`input[name=jn][value=${j}]`).checked = true; $('#jf').textContent = 'Catat transaksi'; $('#batal').hidden = true; }; $('#batal').onclick = kosong;
  $('#fk').addEventListener('submit', async (e) => {
    e.preventDefault(); const jumlah = Number($('#kj').value.replace(/\D/g, '')), d = { tanggal: $('#kt').value, jenis: $('input[name=jn]:checked').value, kategori: $('#kk').value.trim(), keterangan: $('#kn').value.trim(), jumlah }; if (!d.tanggal || !jumlah || !(d.kategori || d.keterangan)) { toast('Isi tanggal, jumlah, dan kategori atau keterangan.', true); return; } if (jumlah > 1e9) { toast('Jumlah maksimal Rp 1.000.000.000.', true); return; }
    const b = $('#fk button'); b.disabled = true; try { if (ubah) await updateDoc(rd('kas', ubah), d); else await addDoc(rc('kas'), { ...d, oleh: S.prof.nama || '', dibuatPada: serverTimestamp() }); kosong(); toast('Transaksi disimpan.'); } catch (er) { toast(pesanError(er), true); } b.disabled = false;
  });
  $('#tb').addEventListener('click', async (e) => {
    const { ub, hp } = e.target.dataset, x = ds.find((y) => y.id === (ub || hp)); if (!x) return;
    if (ub) { ubah = ub; $(`input[name=jn][value=${x.jenis}]`).checked = true; saran(); $('#kt').value = x.tanggal; $('#kj').value = x.jumlah.toLocaleString('id-ID'); $('#kk').value = x.kategori; $('#kn').value = x.keterangan; $('#jf').textContent = 'Ubah transaksi'; $('#batal').hidden = false; $('#jf').scrollIntoView({ block: 'center' }); }
    else if (await tanya(`<h3>Hapus transaksi ini?</h3><p>${esc(x.kategori || x.keterangan)}, ${rupiah(x.jumlah)}</p>`, 'Hapus transaksi', 'bahaya')) { try { await deleteDoc(rd('kas', hp)); } catch (er) { toast(pesanError(er), true); } }
  });
  $('#lpj').onclick = () => { if (ds.length) dialogLpj(ds); else toast('Belum ada transaksi.', true); };
  $('#xl').onclick = async () => { if (!ds.length) { toast('Belum ada transaksi.', true); return; } try { const X = await muatXlsx(), w = X.utils.book_new(); let s = 0; const r = ds.map((x) => { s += x.jenis === 'masuk' ? x.jumlah : -x.jumlah; return [x.tanggal, x.kategori, x.keterangan, x.jenis === 'masuk' ? x.jumlah : '', x.jenis === 'keluar' ? x.jumlah : '', s]; }), h = X.utils.aoa_to_sheet([['Tanggal', 'Kategori', 'Keterangan', 'Pemasukan', 'Pengeluaran', 'Saldo'], ...r, ['', '', 'Total', total(ds, 'masuk'), total(ds, 'keluar'), s]]); h['!cols'] = [12, 24, 40, 16, 16, 16].map((c) => ({ wch: c })); X.utils.book_append_sheet(w, h, 'Keuangan'); X.writeFile(w, `Keuangan-${namaBerkas(S.ujian.nama)}.xlsx`); } catch (e) { toast(pesanError(e), true); } };
  sub(onSnapshot(rc('kas'), (q) => {
    ds = q.docs.map(isi).sort((a, b) => a.tanggal.localeCompare(b.tanggal) || (a.dibuatPada ? a.dibuatPada.toMillis() : 0) - (b.dibuatPada ? b.dibuatPada.toMillis() : 0)); const m = total(ds, 'masuk'), k = total(ds, 'keluar'); let s = 0;
    $('#rk').innerHTML = [['Pemasukan', m], ['Pengeluaran', k], ['Saldo', m - k]].map(([t, v]) => `<div class="card juara"><span class="muted">${t}</span><b>${rupiah(v)}</b></div>`).join('');
    $('#tb').innerHTML = ds.map((x) => { s += x.jenis === 'masuk' ? x.jumlah : -x.jumlah; return `<tr><td>${esc(tglPanjang(x.tanggal))}</td><td>${esc(x.kategori || '-')}</td><td>${esc(x.keterangan || '-')}</td><td class="angka">${x.jenis === 'masuk' ? rupiah(x.jumlah) : ''}</td><td class="angka">${x.jenis === 'keluar' ? rupiah(x.jumlah) : ''}</td><td class="angka">${rupiah(s)}</td><td><div class="aksi"><button class="kecil alt" data-ub="${x.id}">Ubah</button><button class="kecil alt" data-hp="${x.id}">Hapus</button></div></td></tr>`; }).join('') || '<tr><td colspan="7">Belum ada transaksi.</td></tr>';
  }, (e) => { $('#main').innerHTML = galatHtml(e); }));
}
function dialogLpj(ds) {
  let v = {}; try { v = JSON.parse(localStorage.getItem('ujian_lpj')) || {}; } catch (e) { /* abaikan */ }
  const m = modal(`<h2>Buat LPJ keuangan</h2><form id="fl"><label for="l1">Nama ketua panitia</label><input id="l1" maxlength="80" value="${esc(v.ketua)}"><label for="l2">Nama bendahara</label><input id="l2" maxlength="80" value="${esc(v.bendahara)}"><label for="l3">Kota</label><input id="l3" maxlength="60" value="${esc(v.kota)}"><label for="l4">Catatan (boleh kosong)</label><textarea id="l4" rows="3" maxlength="800"></textarea><div class="aksi"><button>Unduh PDF</button><button type="button" class="alt" id="lb">Batal</button></div></form>`, { lebar: 480 });
  $('#lb', m.kotak).onclick = m.tutup; $('#fl', m.kotak).onsubmit = async (e) => { e.preventDefault(); const o = { ketua: $('#l1').value.trim(), bendahara: $('#l2').value.trim(), kota: $('#l3').value.trim(), catatan: $('#l4').value.trim() }; try { localStorage.setItem('ujian_lpj', JSON.stringify({ ...o, catatan: '' })); } catch (x) { /* abaikan */ } try { await pdfLpj(ds, o); m.tutup(); } catch (er) { toast(pesanError(er), true); } };
}
async function pdfLpj(ds, o) {
  const d = await siap('portrait'), kanan = { halign: 'right' }, tebal = { fontStyle: 'bold' }, m = total(ds, 'masuk'), k = total(ds, 'keluar'); kop(d, 'Laporan pertanggungjawaban keuangan'); let y = 30;
  const bagian = (t) => { if (y > 255) { d.addPage(); y = 18; } d.setFont('helvetica', 'bold'); d.setFontSize(11); d.text(t, 14, y); y += 3; };
  bagian('1. Ringkasan'); d.autoTable({ ...gaya, startY: y, body: [['Total pemasukan', { content: rupiah(m), styles: kanan }], ['Total pengeluaran', { content: rupiah(k), styles: kanan }], [{ content: m >= k ? 'Sisa saldo' : 'Kekurangan', styles: tebal }, { content: rupiah(Math.abs(m - k)), styles: { ...kanan, ...tebal } }]] }); y = d.lastAutoTable.finalY + 9;
  [['masuk', 'Pemasukan'], ['keluar', 'Pengeluaran']].forEach(([j, n], i) => {
    const r = ds.filter((x) => x.jenis === j), t = total(ds, j); bagian(`${i + 2}. ${n}`);
    d.autoTable({ ...gaya, startY: y, head: [['Kategori', { content: 'Jumlah', styles: kanan }]], body: perKategori(ds, j).map(([a, b]) => [a, { content: rupiah(b), styles: kanan }]) });
    d.autoTable({ ...gaya, startY: d.lastAutoTable.finalY + 3, head: [['No.', 'Tanggal', 'Kategori', 'Keterangan', { content: 'Jumlah', styles: kanan }]], body: [...r.map((x, q) => [q + 1, tglPanjang(x.tanggal), x.kategori || '-', x.keterangan || '-', { content: rupiah(x.jumlah), styles: kanan }]), [{ content: `Total ${n.toLowerCase()}`, colSpan: 4, styles: tebal }, { content: rupiah(t), styles: { ...kanan, ...tebal } }]] }); y = d.lastAutoTable.finalY + 9;
  });
  if (o.catatan) { bagian('4. Catatan'); d.setFont('helvetica', 'normal'); d.setFontSize(10); const t = d.splitTextToSize(o.catatan, 180); d.text(t, 14, y + 3); y += t.length * 5 + 8; }
  if (y > 235) { d.addPage(); y = 20; } d.setFont('helvetica', 'normal'); d.setFontSize(10); d.text(`${o.kota ? o.kota + ', ' : ''}${tglPanjang(hariIni())}`, 140, y); y += 8; d.text('Ketua panitia', 20, y); d.text('Bendahara', 140, y); d.text(o.ketua || '(.............................)', 20, y + 28); d.text(o.bendahara || '(.............................)', 140, y + 28);
  kaki(d); d.save(`LPJ-${namaBerkas(S.ujian.nama)}.pdf`);
}
