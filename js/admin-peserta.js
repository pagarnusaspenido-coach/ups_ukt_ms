// Admin: daftar peserta, status bayar, tingkatan, dan ID card.
import { F, S, $, $$, esc, toast, pesanError, kerangka, judul, db, rd, rc, isi, sub, urutNama, namaRanting, optRanting, TINGKATAN, tanya, galatHtml } from './state.js';
import { nomorPeserta, unduhKartu } from './idcard.js';

const { doc, getDoc, updateDoc, deleteDoc, onSnapshot } = F;
export const optTingkat = (v = '', semua = 'Semua tingkatan') => `${semua ? `<option value="">${semua}</option>` : ''}${TINGKATAN.map((t) => `<option ${t === v ? 'selected' : ''}>${t}</option>`).join('')}${v && !TINGKATAN.includes(v) ? `<option selected>${esc(v)}</option>` : ''}`;
// Baris saringan yang dipakai di beberapa halaman admin.
export const saringHtml = (tambahan = '') => `<div class="row saring"><input id="q" type="search" placeholder="Cari nama" aria-label="Cari nama"><select id="fr" aria-label="Ranting">${optRanting()}</select><select id="ft" aria-label="Tingkatan">${optTingkat()}</select>${tambahan}</div>`;
export const saring = (ds) => { const q = $('#q').value.trim().toLowerCase(), r = $('#fr').value, t = $('#ft').value; return ds.filter((p) => (!q || p.nama.toLowerCase().includes(q)) && (!r || p.ranting === r) && (!t || p.sabuk === t)); };

export function adminPeserta() {
  let ds = [];
  kerangka(`${judul('Peserta', esc(S.ujian.nama))}<div class="card">${saringHtml('<select id="fb" aria-label="Status bayar"><option value="">Semua pembayaran</option><option value="1">Sudah bayar</option><option value="0">Belum bayar</option></select>')}<p id="jml" class="muted"></p><div class="gulir"><table><thead><tr><th>No.</th><th>Nama</th><th>Ranting</th><th>Tingkatan</th><th>Pembayaran</th><th></th></tr></thead><tbody id="tb"><tr><td colspan="6">Memuat...</td></tr></tbody></table></div></div>`, 'admin/peserta');
  const gambar = () => {
    const b = $('#fb').value, t = saring(ds).filter((p) => !b || p.lunas === (b === '1'));
    $('#jml').textContent = `${t.length} peserta, ${t.filter((p) => p.lunas).length} sudah bayar`;
    $('#tb').innerHTML = t.map((p) => `<tr data-id="${esc(p.id)}"><td>${nomorPeserta(p)}</td><td><b>${esc(p.nama)}</b></td><td>${esc(namaRanting(p.ranting))}</td><td><select class="tk" aria-label="Tingkatan ${esc(p.nama)}">${optTingkat(p.sabuk, '')}</select></td>
      <td><button class="kecil by ${p.lunas ? 'hijau' : 'alt'}">${p.lunas ? 'Sudah bayar' : 'Belum bayar'}</button></td><td><div class="aksi"><button class="kecil alt kt" ${p.lunas ? '' : 'disabled'}>ID card</button><button class="kecil alt hp">Hapus</button></div></td></tr>`).join('') || '<tr><td colspan="6">Belum ada peserta. Bagikan alamat situs ini lewat Poster di MS CLUB.</td></tr>';
  };
  ['q', 'fr', 'ft', 'fb'].forEach((i) => $('#' + i).addEventListener('input', gambar));
  $('#tb').addEventListener('change', async (e) => { if (!e.target.classList.contains('tk')) return; try { await updateDoc(rd('peserta', e.target.closest('tr').dataset.id), { sabuk: e.target.value }); toast('Tingkatan diubah.'); } catch (er) { toast(pesanError(er), true); } });
  $('#tb').addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return; const p = ds.find((x) => x.id === b.closest('tr').dataset.id); if (!p) return;
    try {
      if (b.classList.contains('by')) {
        if (p.lunas && !await tanya(`<h3>Ubah menjadi belum bayar?</h3><p>${esc(p.nama)} tidak bisa mengunduh ID card lagi. Nomor pesertanya tetap.</p>`, 'Ubah')) return;
        b.disabled = true;
        // Nomor diberikan sekali saat pertama lunas dan tidak dipakai ulang.
        await updateDoc(rd('peserta', p.id), { lunas: !p.lunas, nomor: p.nomor || Math.max(0, ...ds.map((x) => x.nomor || 0)) + 1 });
      } else if (b.classList.contains('kt')) { b.disabled = true; const pr = await getDoc(doc(db, 'anggota', p.id, 'pribadi', 'data')); await unduhKartu(p, pr.exists() ? pr.data().foto : ''); b.disabled = false; }
      else if (await tanya(`<h3>Hapus ${esc(p.nama)} dari ujian?</h3><p>Pendaftaran dan nilai ujiannya dihapus. Akun MS CLUB tidak ikut terhapus.</p>`, 'Hapus peserta', 'bahaya')) { await deleteDoc(rd('nilai', p.id)); await deleteDoc(rd('peserta', p.id)); toast('Peserta dihapus.'); }
    } catch (er) { toast(pesanError(er), true); b.disabled = false; }
  });
  sub(onSnapshot(rc('peserta'), (s) => { ds = s.docs.map(isi).sort(urutNama); gambar(); }, (e) => { $('#main').innerHTML = galatHtml(e); }));
}
