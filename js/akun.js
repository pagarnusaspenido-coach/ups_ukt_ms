// Akun: masuk dengan email/NIK/nama/username, dan peta login. Disalin dari MS CLUB agar kunci dan NIK tetap cocok.
import { F, auth, db } from './state.js';
import { kunciLogin, emailSintetis, NIK_OK } from './util.js';

const { doc, getDoc, setDoc } = F;

// Menulis kunci peta login yang belum ada (hanya create; tidak menimpa milik orang lain).
export async function tulisPeta(dbX, uid, email, { nama, nik, username } = {}) {
  email = String(email || '').toLowerCase();
  const daftar = [['e', email]];
  if (nama) daftar.push(['m', nama]);
  if (NIK_OK(nik)) daftar.push(['n', nik]);
  if (username) daftar.push(['u', username]);
  for (const [jenis, nilai] of daftar) {
    try {
      const ref = doc(dbX, 'login_map', await kunciLogin(jenis, nilai));
      const ada = await getDoc(ref);
      if (!ada.exists()) await setDoc(ref, { uid, email });
    } catch (e) { /* abaikan: peta hanya kemudahan, bukan syarat */ }
  }
}

export async function cariEmail(jenis, nilai) {
  try { const d = await getDoc(doc(db, 'login_map', await kunciLogin(jenis, nilai))); return d.exists() ? d.data().email : null; } catch (e) { return null; }
}

// ---- NIK unik: satu NIK hanya boleh dipakai satu akun (atlet maupun pelatih) ----
const galatNik = () => Object.assign(new Error('NIK sudah terdaftar pada akun lain. Data baru ditolak.'), { code: 'nik-ganda' });
export async function nikTerpakai(dbX, nik, uidSendiri = null) {
  if (!NIK_OK(nik)) return false;
  const d = await getDoc(doc(dbX, 'nik_terdaftar', await kunciLogin('k', nik)));
  return d.exists() && d.data().uid !== uidSendiri;
}
// Mengklaim NIK untuk uid. Gagal (galat 'nik-ganda') bila sudah dimiliki akun lain. Klaim lama dilepas bila NIK diganti.
export async function klaimNik(dbX, uid, nik, nikLama = '') {
  if (!NIK_OK(nik)) return;
  const ref = doc(dbX, 'nik_terdaftar', await kunciLogin('k', nik));
  const d = await getDoc(ref);
  if (d.exists()) { if (d.data().uid !== uid) throw galatNik(); }
  else { try { await setDoc(ref, { uid }); } catch (e) { if (String(e.code).includes('permission-denied')) throw galatNik(); throw e; } }
  if (nikLama && nikLama !== nik && NIK_OK(nikLama)) {
    try { const lama = doc(dbX, 'nik_terdaftar', await kunciLogin('k', nikLama)); const dl = await getDoc(lama); if (dl.exists() && dl.data().uid === uid) await F.deleteDoc(lama); } catch (e) { /* abaikan */ }
  }
}

// Masuk dengan salah satu: email, NIK (16 digit), nama pengguna atau nama lengkap.
export async function masukDengan(pengenal, sandi) {
  const id = String(pengenal || '').trim();
  const kandidat = [];
  const tambah = (e) => { if (e && !kandidat.includes(e)) kandidat.push(String(e).toLowerCase()); };
  if (id.includes('@')) tambah(id);
  else if (NIK_OK(id)) { tambah(await cariEmail('n', id)); tambah(`${id}@msclub.invalid`); }
  else { tambah(await cariEmail('u', id)); tambah(await cariEmail('m', id)); tambah(emailSintetis(id)); }
  let galat = null;
  for (const em of kandidat) {
    try { return await F.signInWithEmailAndPassword(auth, em, sandi); } catch (e) {
      galat = e; if (String(e.code).includes('too-many-requests')) break;
    }
  }
  throw galat || Object.assign(new Error('Data masuk atau kata sandi salah.'), { code: 'auth/invalid-credential' });
}

