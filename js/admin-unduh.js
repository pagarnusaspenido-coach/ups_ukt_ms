// Admin: mengunduh banyak sertifikat sekaligus dari menu Rekap.
import { F, S, $, $$, esc, toast, pesanError, modal, db, rd, namaRanting, urutNama, statusSertifikat, lencanaKat } from './state.js';
import { unduhBanyak } from './sertifikat.js';
import { namaBerkas } from './idcard.js';

const { writeBatch, updateDoc } = F;
const LABEL = { siap: ['pill-hijau', 'Siap'], sudah: ['pill-abu', 'Sudah diunduh'], remedi: ['pill-merah', 'Remedi'], bayar: ['pill-kuning', 'Belum bayar'], lengkap: ['pill-kuning', 'Nilai belum lengkap'], gugur: ['pill-merah', 'Gugur'] };
const URUT = ['siap', 'sudah', 'remedi', 'lengkap', 'bayar', 'gugur'], PER_BERKAS = 100;
// Predikat yang diunduh dicatat, sehingga peserta yang nilainya berubah otomatis berstatus Siap lagi.
export const tandaiUnduh = (p, kategori) => updateDoc(rd('peserta', p.id), { sertifikat: kategori });

export function dialogSertifikat(semua, tanggal) {
  const ds = semua.map((p) => ({ p, st: statusSertifikat(p, p.h, p.gugur, S.ujian) })).sort((a, b) => URUT.indexOf(a.st) - URUT.indexOf(b.st) || namaRanting(a.p.ranting).localeCompare(namaRanting(b.p.ranting)) || urutNama(a.p, b.p));
  const n = (s) => ds.filter((x) => x.st === s).length, boleh = (s) => s === 'siap' || s === 'sudah';
  const m = modal(`<h2>Unduh sertifikat</h2><p>${n('siap')} siap, ${n('sudah')} sudah diunduh, ${n('remedi')} remedi. Yang siap otomatis tercentang.</p>${n('sudah') ? '<label class="centang"><input type="checkbox" id="cs"> Centang semua yang sudah diunduh</label>' : ''}
    <div class="gulir tinggi"><table><thead><tr><th></th><th>Nama</th><th>Ranting</th><th>Predikat</th><th>Status</th></tr></thead><tbody>${ds.map(({ p, st }) => `<tr><td><input type="checkbox" class="cp" data-id="${esc(p.id)}" data-st="${st}" aria-label="${esc(p.nama)}" ${st === 'siap' ? 'checked' : ''} ${boleh(st) ? '' : 'disabled'}></td><td>${esc(p.nama)}</td><td>${esc(namaRanting(p.ranting))}</td><td>${p.gugur ? '-' : lencanaKat(p.h.kategori)}</td><td><span class="pill ${LABEL[st][0]}">${LABEL[st][1]}</span></td></tr>`).join('')}</tbody></table></div>
    <p id="maju" role="status" class="muted"></p><div class="aksi"><button id="ud"></button><button class="alt" id="tp">Tutup</button></div>`, { lebar: 760 });
  const pilih = () => $$('.cp:checked', m.kotak), hitung = () => { const j = pilih().length; $('#ud').textContent = `Unduh ${j} sertifikat`; $('#ud').disabled = !j; }; hitung();
  m.kotak.addEventListener('change', (e) => { if (e.target.id === 'cs') $$('.cp[data-st=sudah]', m.kotak).forEach((c) => { c.checked = e.target.checked; }); hitung(); });
  $('#tp').onclick = m.tutup;
  $('#ud').onclick = async () => {
    const id = new Set(pilih().map((c) => c.dataset.id)), ambil = ds.filter((x) => id.has(x.p.id)).map(({ p }) => ({ p, kategori: p.h.kategori })), bagian = Math.ceil(ambil.length / PER_BERKAS); $('#ud').disabled = true;
    try {
      for (let b = 0; b < bagian; b++) {
        const isi = ambil.slice(b * PER_BERKAS, (b + 1) * PER_BERKAS); await unduhBanyak(isi, tanggal, `Sertifikat-${namaBerkas(S.ujian.nama)}${bagian > 1 ? `-${b + 1}` : ''}`, (i) => { if ($('#maju')) $('#maju').textContent = `Membuat sertifikat ${b * PER_BERKAS + i} dari ${ambil.length}. Jangan tutup halaman ini.`; });
        const w = writeBatch(db); isi.forEach(({ p, kategori }) => w.update(rd('peserta', p.id), { sertifikat: kategori })); await w.commit();
      }
      m.tutup(); toast(`${ambil.length} sertifikat diunduh${bagian > 1 ? ` dalam ${bagian} berkas` : ''}.`);
    } catch (e) { toast(pesanError(e), true); if ($('#maju')) $('#maju').textContent = ''; if ($('#ud')) hitung(); }
  };
}
