// Unduhan PDF: rekap global (admin) dan hasil per peserta.
import { S, muatSkrip, namaRanting, tglPanjang, hariIni, KOMPONEN, itemKomponen } from './state.js';
import { nomorPeserta, namaBerkas } from './idcard.js';

export const d1 = (x) => (x == null ? '-' : Number(x).toFixed(1).replace('.', ','));
async function siap(arah) { await muatSkrip('jspdf.umd.min.js'); await muatSkrip('jspdf.plugin.autotable.min.js'); return new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', orientation: arah }); }
function kop(d, sub) {
  d.setFont('helvetica', 'bold'); d.setFontSize(15); d.text(S.ujian.nama || 'Ujian', 14, 16);
  d.setFont('helvetica', 'normal'); d.setFontSize(10); d.text([sub, S.ujian.tanggal ? tglPanjang(S.ujian.tanggal) : '', S.ujian.lokasi].filter(Boolean).join('  |  '), 14, 22);
}
const gaya = { theme: 'grid', styles: { fontSize: 9, cellPadding: 1.8 }, headStyles: { fillColor: [18, 49, 92] }, margin: { left: 14, right: 14 } };
function kaki(d) {
  const n = d.getNumberOfPages();
  for (let i = 1; i <= n; i++) { d.setPage(i); d.setFontSize(8); d.text(`Dicetak ${tglPanjang(hariIni())}  |  Halaman ${i} dari ${n}`, 14, d.internal.pageSize.getHeight() - 7); }
}
export async function pdfGlobal(atlet, ranting) {
  const d = await siap('landscape'); kop(d, 'Rekap nilai seluruh peserta');
  const juara = atlet.filter((x) => x.rank === 1 && x.h.ada), rt = ranting.filter((x) => x.rank === 1 && x.rata > 0);
  d.setFont('helvetica', 'bold'); d.setFontSize(11);
  d.text(`Pesilat terbaik: ${juara.map((x) => `${x.nama} (${namaRanting(x.ranting)}), nilai ${d1(x.h.akhir)}`).join('; ') || '-'}`, 14, 31, { maxWidth: 268 });
  d.text(`Ranting terbaik: ${rt.map((x) => `${namaRanting(x.ranting)}, rata-rata ${d1(x.rata)}`).join('; ') || '-'}`, 14, 38, { maxWidth: 268 });
  d.autoTable({ ...gaya, startY: 45, head: [['Peringkat ranting', 'Ranting', 'Peserta dinilai', 'Gugur', 'Rata-rata', 'Pesilat terbaik']],
    body: ranting.map((r) => [r.peserta ? r.rank : '-', namaRanting(r.ranting), r.peserta, r.gugur, r.peserta ? d1(r.rata) : '-', r.terbaik ? `${r.terbaik.nama} (${d1(r.terbaik.h.akhir)})` : '-']) });
  const kkm = Number(S.ujian.kkm) || 0;
  d.autoTable({ ...gaya, startY: d.lastAutoTable.finalY + 8, head: [['Peringkat', 'No.', 'Nama', 'Ranting', 'Tingkatan', ...KOMPONEN.map(([, n]) => n), 'Nilai akhir', 'Keterangan']],
    body: atlet.map((x) => [x.rank ?? '-', nomorPeserta(x), x.nama, namaRanting(x.ranting), x.sabuk, ...KOMPONEN.map(([k]) => d1(x.h[k].nilai)), x.gugur ? '-' : d1(x.h.akhir), x.gugur ? 'Gugur' : !x.h.lengkap ? 'Belum lengkap' : kkm ? (x.h.akhir >= kkm ? 'Lulus' : 'Belum lulus') : 'Lengkap']) });
  kaki(d); d.save(`Rekap-${namaBerkas(S.ujian.nama)}.pdf`);
}
export async function pdfPeserta(p, n, h, gugur) {
  const d = await siap('portrait'); kop(d, 'Hasil ujian peserta');
  d.autoTable({ ...gaya, theme: 'plain', startY: 28, body: [['Nama', p.nama], ['Nomor peserta', nomorPeserta(p)], ['Ranting', namaRanting(p.ranting)], ['Tingkatan', p.sabuk]], columnStyles: { 0: { cellWidth: 40, fontStyle: 'bold' } } });
  const baris = [];
  for (const [k, nama] of KOMPONEN) {
    if (k === 'tulis') baris.push([nama, n.tulis ? `${n.tulis.benar} benar dari ${n.tulis.total} soal` : '-', d1(h[k].nilai)]);
    else if (k === 'kraepelin') baris.push([nama, n.kraepelin ? `${n.kraepelin.benar} benar, ${n.kraepelin.salah} salah` : '-', d1(h[k].nilai)]);
    else baris.push([nama, itemKomponen(S.ujian, k).map(([id, t]) => `${t}: ${(n[k] || {})[id] ?? '-'}`).join('\n'), d1(h[k].nilai)]);
  }
  const kkm = Number(S.ujian.kkm) || 0;
  baris.push([{ content: 'Nilai akhir', styles: { fontStyle: 'bold' } }, gugur ? 'Gugur (tidak hadir)' : !h.lengkap ? 'Sementara, belum semua dinilai' : kkm ? (h.akhir >= kkm ? 'Lulus' : 'Belum lulus') : 'Lengkap', { content: gugur ? '-' : d1(h.akhir), styles: { fontStyle: 'bold' } }]);
  d.autoTable({ ...gaya, startY: d.lastAutoTable.finalY + 5, head: [['Ujian', 'Rincian', 'Nilai']], body: baris, columnStyles: { 0: { cellWidth: 40 }, 2: { halign: 'right', cellWidth: 25 } } });
  kaki(d); d.save(`Hasil-${namaBerkas(p.nama)}.pdf`);
}
