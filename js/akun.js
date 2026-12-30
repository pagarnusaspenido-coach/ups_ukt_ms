// Masuk dengan nama, NIK, atau email, dan pembuatan akun peserta/panitia.
import { F, S, auth, db } from './state.js';
import { kunciLogin, emailSintetis, NIK_OK, sha256, slugNama } from './util.js';

const { doc, getDoc, setDoc, writeBatch, serverTimestamp } = F;
// Kata sandi awal semua akun peserta. Peserta bisa menggantinya di menu Profil.
export const SANDI_PESERTA = 'Peserta2027';
export const loginRef = async (nama) => doc(db, 'ujian_login', await sha256(`ujian|${slugNama(nama)}`));
const emailBaru = (nama) => `${slugNama(nama) || 'peserta'}.${Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0')).join('')}@ujian.invalid`;

// NIK/email milik akun MS CLUB (kunci dan bentuknya mengikuti MS CLUB).
export async function cariEmail(jenis, nilai) {
  try { const d = await getDoc(doc(db, 'login_map', await kunciLogin(jenis, nilai))); return d.exists() ? d.data().email : null; } catch (e) { return null; }
}
export async function masukDengan(pengenal, sandi) {
  const id = String(pengenal || '').trim(), kandidat = [];
  const tambah = (e) => { if (e && !kandidat.includes(e)) kandidat.push(String(e).toLowerCase()); };
  if (id.includes('@')) tambah(id);
  else if (NIK_OK(id)) { tambah(await cariEmail('n', id)); tambah(`${id}@msclub.invalid`); }
  else { const u = await getDoc(await loginRef(id)); if (u.exists()) tambah(u.data().email); tambah(await cariEmail('u', id)); tambah(await cariEmail('m', id)); tambah(emailSintetis(id)); }
  let galat = null;
  for (const em of kandidat) { try { return await F.signInWithEmailAndPassword(auth, em, sandi); } catch (e) { galat = e; if (String(e.code).includes('too-many-requests')) break; } }
  throw galat || Object.assign(new Error('Data masuk atau kata sandi salah.'), { code: 'auth/invalid-credential' });
}

// Nama login = nama peserta. Bila sudah dipakai orang lain di ujian ini, ditambah angka: "Budi Santoso 2".
export async function namaLoginBebas(nama) {
  for (let i = 1; i < 60; i++) { const n = i === 1 ? nama : `${nama} ${i}`, d = await getDoc(await loginRef(n)); if (!d.exists() || (d.data().pid !== S.pid && d.data().pid !== '*')) return n; }
  throw new Error('Nama ini terlalu banyak dipakai. Tambahkan nama belakang.');
}
async function buat(nama, sandi, tulis) {
  const k = F.authKedua(), email = emailBaru(nama), cred = await F.createUserWithEmailAndPassword(k, email, sandi);
  try { await tulis(cred.user.uid, email); } catch (e) { try { await cred.user.delete(); } catch (x) { /* abaikan */ } throw e; } finally { try { await F.signOut(k); } catch (x) { /* abaikan */ } }
}
// Dipakai admin/panitia. Memanggil lagi untuk peserta yang sama berarti mengatur ulang akunnya.
export async function buatAkunPeserta(p) {
  const nama = p.login || await namaLoginBebas(p.nama), ref = await loginRef(nama), akun = (u) => doc(db, 'ujian', S.pid, 'akun', u);
  await buat(nama, SANDI_PESERTA, async (uid, email) => {
    const b = writeBatch(db);
    b.set(doc(db, 'users', uid), { nama: p.nama, email, role: 'peserta', dibuatPada: serverTimestamp() });
    b.set(ref, { uid, email, pid: S.pid }); b.set(akun(uid), { peserta: p.id }); if (p.uid) b.delete(akun(p.uid));
    b.update(doc(db, 'ujian', S.pid, 'peserta', p.id), { login: nama, uid }); await b.commit();
  });
  return nama;
}
// role: panitia atau penguji. tes: daftar tes yang boleh diisi penguji.
export async function buatAkunPanitia(nama, sandi, role = 'panitia', tes = []) {
  const ref = await loginRef(nama); if ((await getDoc(ref)).exists()) throw new Error('Nama login ini sudah dipakai.');
  await buat(nama, sandi, async (uid, email) => { const b = writeBatch(db); b.set(doc(db, 'users', uid), { nama, email, role, ...(role === 'penguji' ? { tes } : {}), dibuatPada: serverTimestamp() }); b.set(ref, { uid, email, pid: '*' }); await b.commit(); });
}
// Peserta baru mendaftar sendiri: akun dibuat di sesi ini, lalu langsung masuk.
export async function daftarMandiri(nama) {
  const login = await namaLoginBebas(nama), email = emailBaru(nama), cred = await F.createUserWithEmailAndPassword(auth, email, SANDI_PESERTA), uid = cred.user.uid;
  await setDoc(doc(db, 'users', uid), { nama, email, role: 'peserta', dibuatPada: serverTimestamp() });
  await setDoc(await loginRef(login), { uid, email, pid: S.pid });
  return { cred, login };
}
