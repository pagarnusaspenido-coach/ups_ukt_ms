// Menyimpan nilai beserta nama pengisinya, dan mencegah nilai orang lain tertimpa diam-diam.
import { F, S, esc, db, rd, tanya, tgl, jam, tglJam, benarManual } from './state.js';

const { runTransaction, serverTimestamp } = F;
// Kunci kotak isian, mis. "fisik_pushup", "jurus_tunggal", atau "tulis".
export const kunciIsian = (b, k) => (b === 'tulis' ? 'tulis' : `${b}_${k}`);
export const nilaiKini = (d, b, k) => (b === 'tulis' ? (d.tulis ? benarManual(d.tulis) : null) : (d[b] || {})[k]) ?? null;
const catatan = () => ({ u: S.user.uid, n: S.prof.nama || 'Tanpa nama', w: serverTimestamp() });
export const catatOleh = (kunci) => ({ oleh: { [kunci]: catatan() } });
export const teksOleh = (o) => { if (!o) return ''; const hari = tgl(o.w), kini = tgl({ toDate: () => new Date() }); return `${o.n}${o.w ? `, ${hari === kini ? jam(o.w) : tglJam(o.w)}` : ''}`; };
const baris = (x) => `<li><b>${esc(x.nama)}</b>: ${x.lama} (${x.o ? esc(teksOleh(x.o)) : 'pengisi tidak tercatat'}) menjadi <b>${x.v ?? 'kosong'}</b></li>`;
export const tanyaTimpa = (ds) => tanya(`<h3>Nilai ini sudah diisi</h3><ul>${ds.map(baris).join('')}</ul><p>Ganti dengan isian Anda?</p>`, 'Ganti nilainya', 'bahaya');

// ds: [{ b, k, nama, v, awal, tulis }]; awal = nilai yang terlihat saat mulai mengisi, tulis = isi lengkap kolom tes tulis.
// Mengembalikan false bila pengisi membatalkan karena nilainya sudah diisi orang lain.
export async function simpanNilai(id, ds) {
  const yakin = new Map();
  for (;;) {
    const bentrok = await runTransaction(db, async (tx) => {
      const s = await tx.get(rd('nilai', id)), d = s.exists() ? s.data() : {}, oleh = d.oleh || {}, tabrak = [], isi = { oleh: {} };
      for (const x of ds) {
        const kunci = kunciIsian(x.b, x.k), lama = nilaiKini(d, x.b, x.k), o = oleh[kunci];
        if (x.b === 'tulis' && d.tulis && !d.tulis.manual) throw new Error('Nilai tes tulis peserta ini berasal dari tes online, jadi tidak bisa diisi manual.');
        if (lama !== null && lama !== x.v && yakin.get(kunci) !== lama && (!o || o.u !== S.user.uid || lama !== x.awal)) tabrak.push({ nama: x.nama, lama, v: x.v, o, kunci });
        if (x.b === 'tulis') isi.tulis = x.tulis; else isi[x.b] = { ...(isi[x.b] || {}), [x.k]: x.v };
        isi.oleh[kunci] = catatan();
      }
      if (!tabrak.length) tx.set(rd('nilai', id), isi, { merge: true });
      return tabrak;
    });
    if (!bentrok.length) return true;
    if (!await tanyaTimpa(bentrok)) return false;
    bentrok.forEach((x) => yakin.set(x.kunci, x.lama));
  }
}
