// Mengubah suara menjadi teks memakai pengenal suara bawaan browser (paling lancar di Chrome Android dan komputer).
import { toast } from './util.js';

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
export const adaSuara = () => !!SR;
let aktif = null;
export function hentikanSuara() { if (aktif) aktif(); }
// Chrome Android kadang mengirim hasil yang sama berulang dan makin panjang, jadi hasil yang memuat hasil sebelumnya menggantikannya.
export function gabungHasil(ds) {
  let h = '';
  for (const t of ds.map((x) => String(x).trim()).filter(Boolean)) h = t.toLowerCase().startsWith(h.toLowerCase()) ? t : h.toLowerCase().endsWith(t.toLowerCase()) ? h : `${h} ${t}`;
  return h;
}
// Tombol yang sama memulai dan menghentikan. Hasilnya ditambahkan di akhir kotak isian.
export function pasangSuara(tombol, kotak, status) {
  const label = tombol.textContent; let jalan = false, rek = null, kosong = 0;
  const berhenti = () => { jalan = false; if (aktif === berhenti) aktif = null; tombol.textContent = label; tombol.classList.remove('bahaya'); status.textContent = ''; try { if (rek) rek.stop(); } catch (e) { /* sudah berhenti */ } };
  const tambah = (t) => {
    const l = kotak.value.replace(/\s+$/, ''), awal = !l || /[.!?]$/.test(l);
    kotak.value = `${l}${l ? ' ' : ''}${awal ? t[0].toUpperCase() + t.slice(1) : t}`.slice(0, kotak.maxLength > 0 ? kotak.maxLength : undefined); kotak.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const mulai = () => {
    let teks = ''; rek = new SR(); rek.lang = 'id-ID'; rek.continuous = false; rek.interimResults = true; rek.maxAlternatives = 1;
    rek.onresult = (e) => { teks = gabungHasil(Array.from(e.results, (r) => r[0].transcript)); if (jalan) status.textContent = teks; };
    rek.onerror = (e) => {
      if (['no-speech', 'aborted'].includes(e.error)) return;
      const p = { 'not-allowed': 'Mikrofon belum diizinkan. Buka izin mikrofon untuk situs ini.', 'service-not-allowed': 'Pengenal suara tidak diizinkan di browser ini.', 'audio-capture': 'Mikrofon tidak ditemukan.', network: 'Pengenal suara butuh internet. Ketik saja dahulu.' }[e.error] || 'Pengenal suara berhenti. Coba lagi atau ketik.';
      berhenti(); toast(p, true);
    };
    // Setiap jeda bicara mengakhiri satu bagian. Selama belum dihentikan, bagian berikutnya langsung didengarkan.
    rek.onend = () => {
      if (teks && kotak.isConnected) { tambah(teks); kosong = 0; } else kosong++;
      if (!jalan) return; if (!kotak.isConnected || kosong >= 4) { berhenti(); return; }
      status.textContent = 'Mendengarkan...'; setTimeout(() => { if (jalan) mulai(); }, 150);
    };
    try { rek.start(); } catch (e) { berhenti(); toast('Mikrofon sedang dipakai. Coba lagi.', true); }
  };
  tombol.onclick = () => { if (jalan) { berhenti(); return; } hentikanSuara(); jalan = true; kosong = 0; aktif = berhenti; tombol.textContent = 'Berhenti'; tombol.classList.add('bahaya'); status.textContent = 'Mendengarkan...'; mulai(); };
}
