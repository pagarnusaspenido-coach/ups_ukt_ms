// Admin: sabuk anggota di MS CLUB naik otomatis setelah semua nilai terisi dan predikatnya cukup.
import { F, S, db, rd, rc, isi, toast, pesanError, hitungNilai, cukupPredikat, tingkatUji, SABUK_KINI } from './state.js';
import { pantauHadir } from './hadir.js';

const { doc, onSnapshot, runTransaction } = F;
let stop = [], jam = null;
export function hentikanSabuk() { stop.forEach((f) => f()); stop = []; clearTimeout(jam); }

// 'naik', 'batal' (nilai dikoreksi menjadi kurang), atau '' bila tidak ada yang perlu diubah.
export function tindakanSabuk(p, h, gugur, min) {
  if (['manual', 'mandiri'].includes(p.asal)) return ''; // tidak punya akun MS CLUB
  const layak = h.lengkap && !gugur && cukupPredikat(h.kategori, min);
  if (layak) return p.sabukMs === tingkatUji(p) ? '' : 'naik';
  // Nilai yang dikosongkan (misalnya sesi tes dihapus setelah acara) tidak menurunkan sabuk.
  return p.sabukMs && (gugur || h.lengkap) ? 'batal' : '';
}
async function ubah(p, apa) {
  const ra = doc(db, 'anggota', p.id), rp = rd('peserta', p.id);
  return runTransaction(db, async (tx) => {
    const a = await tx.get(ra), ps = await tx.get(rp); if (!a.exists() || !ps.exists()) return false;
    const d = ps.data(), punya = !!d.sabukMs && a.data().sabuk === d.sabukMs, asal = punya ? d.sabukMsAsal || '' : a.data().sabuk || '', ke = tingkatUji(p);
    if (apa === 'batal') { if (punya) tx.update(ra, { sabuk: asal }); tx.update(rp, { sabukMs: '', sabukMsAsal: '' }); return punya; }
    if (!SABUK_KINI.includes(ke) || SABUK_KINI.indexOf(asal) >= SABUK_KINI.indexOf(ke)) return false; // sabuk di MS CLUB tidak pernah diturunkan
    tx.update(ra, { sabuk: ke }); tx.update(rp, { sabukMs: ke, sabukMsAsal: asal }); return true;
  });
}
export function mulaiSabuk() {
  hentikanSabuk(); let ps = null, nl = null, sibuk = false; const daftar = (f) => { stop.push(f); return f; }, sudah = new Set();
  const olah = async () => {
    if (!ps || !nl || !hd.siap() || !S.ujian) return; if (sibuk) { jadwal(); return; } sibuk = true; let naik = 0, batal = 0;
    for (const p of ps) {
      const apa = tindakanSabuk(p, hitungNilai(nl.get(p.id), S.ujian, tingkatUji(p)), hd.gugur(p), S.ujian.minSertifikat), tanda = `${p.id}|${apa}|${tingkatUji(p)}|${p.sabukMs || ''}`;
      if (!apa || sudah.has(tanda)) continue;
      try { const y = await ubah(p, apa); if (y) { if (apa === 'naik') naik++; else batal++; } else sudah.add(tanda); } catch (e) { sudah.add(tanda); toast(`Sabuk ${p.nama} di ${S.web.namaTim} belum bisa diperbarui. ${pesanError(e)}`, true); }
    }
    sibuk = false; const t = [naik && `${naik} sabuk anggota dinaikkan`, batal && `${batal} sabuk anggota dikembalikan`].filter(Boolean).join(', '); if (t) toast(`${t} di ${S.web.namaTim}.`);
  };
  // Ditunggu beberapa detik supaya koreksi salah ketik tidak langsung mengubah sabuk.
  function jadwal() { clearTimeout(jam); jam = setTimeout(olah, 5000); }
  const gagal = (e) => toast(pesanError(e), true), hd = pantauHadir(jadwal, daftar);
  daftar(onSnapshot(rc('peserta'), (s) => { ps = s.docs.map(isi); jadwal(); }, gagal));
  daftar(onSnapshot(rc('nilai'), (s) => { nl = new Map(s.docs.map((x) => [x.id, x.data()])); jadwal(); }, gagal));
}
