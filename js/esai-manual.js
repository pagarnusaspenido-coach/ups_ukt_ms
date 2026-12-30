// Menyalin jawaban esai dari kertas: diketik atau dibacakan, lalu bisa dianalisa. Dipakai admin dan penguji tes tulis.
import { F, S, $, $$, esc, toast, pesanError, db, rd, rc, isi, tingkatUji, tanya, galatHtml } from './state.js';
import { adaSuara, pasangSuara, hentikanSuara } from './suara.js';
import { bagianAnalisa } from './admin-esai.js';
import { teksOleh } from './nilai-simpan.js';

const { getDoc, getDocs, runTransaction, serverTimestamp } = F;
export const soalEsai = (t, tk) => (t.esai || []).filter((q) => !q.sabuk || q.sabuk === tk);

export function isianEsai(p, el) {
  const tk = tingkatUji(p); let kotor = () => false; el.innerHTML = '<p class="loading">Memuat...</p>';
  getDocs(rc('tes')).then((s) => {
    if (!el.isConnected) return; const sesi = s.docs.map(isi).filter((t) => t.tipe === 'tulis' && t.sabuk.includes(tk) && soalEsai(t, tk).length).sort((a, b) => (b.mode === 'manual') - (a.mode === 'manual') || b.mulai.toMillis() - a.mulai.toMillis());
    if (!sesi.length) { el.innerHTML = `<div class="ban mt">Belum ada sesi tes tulis yang memuat soal esai untuk naik ke ${esc(tk)}. Admin membuat sesinya di menu Tes tulis, setelah soal esainya diisi.</div>`; return; }
    el.innerHTML = `${sesi.length > 1 ? `<label for="ses">Sesi</label><select id="ses">${sesi.map((t) => `<option value="${t.id}">${esc(t.nama)}${t.mode === 'manual' ? ' (manual)' : ' (online)'}</option>`).join('')}</select>` : ''}<div id="esai"></div>`;
    let kini = sesi[0].id; const buka = (id) => { kini = id; formEsai(p, sesi.find((t) => t.id === id), $('#esai')).then((f) => { kotor = f; }).catch((e) => { if ($('#esai')) $('#esai').innerHTML = galatHtml(e); }); };
    if ($('#ses')) $('#ses').onchange = async (e) => { const v = e.target.value; if (kotor() && !await tanya('<h3>Jawaban belum disimpan</h3><p>Ganti sesi tanpa menyimpan?</p>', 'Ganti sesi', 'bahaya')) { $('#ses').value = kini; return; } buka(v); };
    buka(kini);
  }).catch((e) => { el.innerHTML = galatHtml(e); });
  return () => kotor();
}
async function formEsai(p, t, el) {
  hentikanSuara(); const soal = soalEsai(t, tingkatUji(p)), ref = rd('tes', t.id, 'esai', p.id), d = await getDoc(ref), h = d.exists() ? d.data() : null; if (!el || !el.isConnected) return () => false;
  if (h && !h.oleh) { // dikirim peserta sendiri lewat HP: jawabannya tidak diubah orang lain
    el.innerHTML = `<p class="mt"><b>Dikirim sendiri oleh peserta.</b></p>${soal.map((q, i) => `<div class="butir"><b>${i + 1}. ${esc(q.soal)}</b><p class="draf">${esc(h.jawaban['e' + i] || '(tidak dijawab)')}</p></div>`).join('')}<div id="ai"></div>`;
    await bagianAnalisa($('#ai', el), { t, id: p.id, nama: p.nama, soal, jawaban: () => h.jawaban }); return () => false;
  }
  const kl = `ujian_salin_${t.id}_${p.id}`; let simpanan = h ? h.jawaban : {}, draf = null; try { draf = JSON.parse(sessionStorage.getItem(kl)); } catch (e) { /* abaikan */ }
  const tampil = draf || simpanan;
  el.innerHTML = `<form class="mt">${soal.map((q, i) => `<div class="butir"><label for="e${i}">${i + 1}. ${esc(q.soal)}</label><textarea id="e${i}" rows="4" maxlength="1500" placeholder="Kosongkan bila tidak dijawab">${esc(tampil['e' + i] || '')}</textarea>${adaSuara() ? `<div class="aksi"><button type="button" class="kecil alt" data-sr="${i}">Isi dengan suara</button><span class="muted" data-st="${i}" aria-live="polite"></span></div>` : ''}</div>`).join('')}
    <p class="muted">${adaSuara() ? 'Bacakan jawabannya saja, tanpa menyebut nama anak, karena suara diolah layanan pengenal suara milik browser. Periksa lagi tulisannya sebelum disimpan.' : 'Browser ini tidak punya pengenal suara. Pakai Chrome, atau tombol mikrofon di papan ketik HP.'}</p><p class="muted" id="siapa"></p><button class="penuh">Simpan jawaban</button></form><div id="ai"></div>`;
  let oleh = h ? { ...h.oleh, w: h.waktu } : null; const siapa = () => { $('#siapa', el).textContent = oleh ? `Terakhir disimpan ${teksOleh(oleh)}` : ''; }; siapa();
  const baca = () => Object.fromEntries(soal.map((_, i) => ['e' + i, $(`#e${i}`, el).value.trim()])), beda = () => el.isConnected && !!$('#e0', el) && soal.some((_, i) => $(`#e${i}`, el).value.trim() !== (simpanan['e' + i] || ''));
  const ai = await bagianAnalisa($('#ai', el), { t, id: p.id, nama: p.nama, soal, jawaban: () => (oleh ? simpanan : null), siap: () => !!oleh && !beda() });
  $$('[data-sr]', el).forEach((b) => pasangSuara(b, $(`#e${b.dataset.sr}`, el), $(`[data-st="${b.dataset.sr}"]`, el)));
  $('form', el).addEventListener('input', () => { ai.segar(); try { sessionStorage.setItem(kl, JSON.stringify(baca())); } catch (e) { /* abaikan */ } });
  $('form', el).onsubmit = async (e) => {
    e.preventDefault(); hentikanSuara(); const b = $('form > button', el), j = baca(); if (!Object.values(j).some(Boolean)) { toast('Isi minimal satu jawaban.', true); return; } b.disabled = true; let yakin = null;
    try {
      for (;;) {
        const lain = await runTransaction(db, async (tx) => {
          const s = await tx.get(ref), x = s.exists() ? s.data() : null; if (x && !x.oleh) throw new Error('Peserta sudah mengirim jawabannya sendiri. Tampilkan lagi ID-nya untuk melihat.');
          const cap = x && JSON.stringify(soal.map((_, i) => x.jawaban['e' + i] || '')), awal = JSON.stringify(soal.map((_, i) => simpanan['e' + i] || ''));
          if (x && cap !== yakin && cap !== awal) return { cap, oleh: { ...x.oleh, w: x.waktu } };
          tx.set(ref, { jawaban: j, waktu: serverTimestamp(), oleh: { u: S.user.uid, n: S.prof.nama || '' } }); return null;
        });
        if (!lain) break; if (!await tanya(`<h3>Jawaban ini sudah disalin</h3><p>Disimpan ${esc(teksOleh(lain.oleh))}. Ganti dengan isian Anda?</p>`, 'Ganti jawabannya', 'bahaya')) { b.disabled = false; return; } yakin = lain.cap;
      }
      simpanan = j; oleh = { n: S.prof.nama || '', w: { toDate: () => new Date() } }; try { sessionStorage.removeItem(kl); } catch (x) { /* abaikan */ } siapa(); ai.segar(); toast(`Jawaban ${p.nama} tersimpan.`);
    } catch (er) { toast('Belum tersimpan. ' + pesanError(er), true); }
    b.disabled = false;
  };
  return beda;
}
