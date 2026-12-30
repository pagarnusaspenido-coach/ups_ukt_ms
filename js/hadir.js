// Kehadiran: menentukan peserta gugur. Dipakai semua halaman penilaian dan halaman peserta.
import { F, S, rd, rc, isi, sub, kini, toast, pesanError, cekGugur, tingkatUji } from './state.js';

const { getDoc, getDocs, onSnapshot } = F;
export const status = (h) => (h ? h.status || 'present' : null);
const bentuk = (d) => { const s = isi(d); return { ...s, selesaiMs: s.selesai.toMillis() }; };
const data = (p) => ({ sabuk: tingkatUji(p), daftarMs: p.daftarPada ? p.daftarPada.toMillis() : 0 });

// Admin: mengikuti absensi secara langsung. Mengembalikan fungsi gugur(peserta); saatBerubah dipanggil bila ada perubahan.
export function pantauHadir(saatBerubah, daftar = sub) {
  const sesi = new Map(), hadir = new Map(), stop = new Map(); let siap = false;
  const lengkap = () => siap && [...sesi.keys()].every((id) => hadir.has(id));
  const beri = () => { if (lengkap()) saatBerubah(); }, gagal = (e) => toast(pesanError(e), true);
  daftar(onSnapshot(rc('absensi'), (q) => {
    sesi.clear(); q.docs.forEach((d) => sesi.set(d.id, bentuk(d)));
    stop.forEach((f, id) => { if (!sesi.has(id)) { f(); stop.delete(id); hadir.delete(id); } });
    sesi.forEach((s, id) => { if (!stop.has(id)) stop.set(id, onSnapshot(rc('absensi', id, 'hadir'), (h) => { hadir.set(id, new Map(h.docs.map((d) => [d.id, status(d.data())]))); beri(); }, gagal)); });
    siap = true; beri();
  }, gagal));
  daftar(() => stop.forEach((f) => f()));
  const iv = setInterval(beri, 30000); daftar(() => clearInterval(iv)); // sesi bisa berakhir saat halaman terbuka
  return { siap: lengkap, gugur: (p) => cekGugur(data(p), [...sesi.values()], (id) => (hadir.get(id) || new Map()).get(p.id) || null, kini()) };
}
// Satu peserta (bawaannya pemilik akun): apakah gugur, dan tanggal absensi pertama (tanggal di sertifikat).
export async function hadirSaya(p = S.peserta) {
  const sesi = (await getDocs(rc('absensi'))).docs.map(bentuk), h = new Map(await Promise.all(sesi.map(async (s) => { const d = await getDoc(rd('absensi', s.id, 'hadir', p.id)); return [s.id, status(d.exists() ? d.data() : null)]; })));
  return { gugur: cekGugur(data(p), sesi, (id) => h.get(id), kini()), sesi };
}
export const absensiPertama = (sesi) => (sesi.length ? sesi.reduce((a, b) => (b.mulai.toMillis() < a.mulai.toMillis() ? b : a)).mulai.toDate() : null);
