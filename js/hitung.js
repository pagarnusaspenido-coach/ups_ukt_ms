// Perhitungan nilai (tanpa Firebase dan tanpa DOM, sehingga bisa diuji dengan Node).
export const TINGKATAN = ['Dasar', 'Putih', 'Kuning', 'Merah', 'Biru', 'Cokelat', 'Hitam I', 'Hitam II', 'Hitam III'];
export const FISIK = [['pushup', 'Push up'], ['situp', 'Sit up'], ['backup', 'Back up'], ['squat', 'Squat jump'], ['roll', 'Roll'], ['lari', 'Lari (meter)']];
export const TEKNIK = [['kuda', 'Kuda-kuda'], ['pukulan', 'Pukulan'], ['tendangan', 'Tendangan'], ['serangan', 'Teknik serangan'], ['bertahan', 'Teknik bertahan']];
export const SENI = [['tunggal', 'Seni tunggal'], ['paket', 'Jurus paket']];
export const KOMPONEN = [['fisik', 'Fisik'], ['teknik', 'Teknik'], ['seni', 'Seni'], ['tulis', 'Tes tulis'], ['kraepelin', 'Kraepelin']];

// Target contoh: jumlah yang bernilai 100. Admin menyesuaikannya di menu Pengaturan.
export function targetBawaan() {
  const t = {};
  TINGKATAN.forEach((s, i) => { t[s] = { pushup: 20 + i * 4, situp: 25 + i * 4, backup: 25 + i * 4, squat: 25 + i * 4, roll: 5 + i * 2, lari: 800 + i * 100 }; });
  return t;
}
export const UJIAN_BAWAAN = {
  nama: '', tanggal: '', lokasi: '', pendaftaran: true, lariAktif: false, batasKeluar: 3, targetKraepelin: 12, kkm: 0,
  bobot: { fisik: 20, teknik: 20, seni: 20, tulis: 20, kraepelin: 20 }, target: targetBawaan(),
};
export const lengkapiUjian = (u) => ({ ...UJIAN_BAWAAN, ...u, bobot: { ...UJIAN_BAWAAN.bobot, ...(u.bobot || {}) }, target: { ...UJIAN_BAWAAN.target, ...(u.target || {}) } });
export const itemFisik = (u) => FISIK.filter(([k]) => k !== 'lari' || u.lariAktif);
export const itemKomponen = (u, k) => (k === 'fisik' ? itemFisik(u) : k === 'teknik' ? TEKNIK : k === 'seni' ? SENI : []);

const jepit = (x) => Math.max(0, Math.min(100, x));
const angka = (x) => typeof x === 'number' && Number.isFinite(x);
export const skorFisik = (u, sabuk, kunci, hasil) => {
  if (!angka(hasil)) return null;
  const t = Number(((u.target || {})[sabuk] || {})[kunci]) || 0;
  return t > 0 ? jepit(hasil / t * 100) : 0;
};
// Item yang belum diisi dihitung 0 pada nilai, tetapi ditandai belum lengkap.
export function hitungNilai(n, u, sabuk) {
  n = n || {};
  const hasil = {}; let total = 0, bobot = 0, lengkap = true, ada = false;
  for (const [k] of KOMPONEN) {
    let nilai = null, penuh = true;
    if (k === 'tulis' || k === 'kraepelin') { nilai = n[k] && angka(n[k].skor) ? n[k].skor : null; penuh = nilai !== null; } else {
      const item = itemKomponen(u, k); const isi = n[k] || {};
      const skor = item.map(([id]) => (k === 'fisik' ? skorFisik(u, sabuk, id, isi[id]) : angka(isi[id]) ? jepit(isi[id]) : null));
      penuh = skor.every((x) => x !== null);
      if (skor.some((x) => x !== null)) nilai = skor.reduce((a, x) => a + (x ?? 0), 0) / item.length;
    }
    const b = Number(u.bobot[k]) || 0;
    bobot += b; total += (nilai ?? 0) * b;
    if (b > 0 && !penuh) lengkap = false;
    if (nilai !== null) ada = true;
    hasil[k] = { nilai, penuh };
  }
  return { ...hasil, akhir: bobot > 0 ? total / bobot : 0, lengkap, ada };
}

// daftar: [{id, nama, ranting, sabuk, gugur, h}] -> diberi peringkat; peserta gugur di bawah tanpa peringkat.
export function peringkat(daftar) {
  const ikut = daftar.filter((x) => !x.gugur).sort((a, b) => b.h.akhir - a.h.akhir || String(a.nama).localeCompare(String(b.nama)));
  ikut.forEach((x, i) => { x.rank = i > 0 && Math.abs(ikut[i - 1].h.akhir - x.h.akhir) < 1e-9 ? ikut[i - 1].rank : i + 1; });
  const gugur = daftar.filter((x) => x.gugur).sort((a, b) => String(a.nama).localeCompare(String(b.nama)));
  gugur.forEach((x) => { x.rank = null; });
  return [...ikut, ...gugur];
}
export function peringkatRanting(daftar) {
  const m = new Map();
  daftar.forEach((x) => {
    const r = m.get(x.ranting) || { ranting: x.ranting, peserta: 0, gugur: 0, jumlah: 0, terbaik: null };
    if (x.gugur) r.gugur++; else { r.peserta++; r.jumlah += x.h.akhir; if (!r.terbaik || x.h.akhir > r.terbaik.h.akhir) r.terbaik = x; }
    m.set(x.ranting, r);
  });
  const ds = [...m.values()].map((r) => ({ ...r, rata: r.peserta ? r.jumlah / r.peserta : 0 })).sort((a, b) => b.rata - a.rata || b.peserta - a.peserta);
  ds.forEach((r, i) => { r.rank = i > 0 && Math.abs(ds[i - 1].rata - r.rata) < 1e-9 ? ds[i - 1].rank : i + 1; });
  return ds;
}
// Gugur: ada sesi absensi untuk tingkatannya yang sudah selesai, dimulai setelah ia mendaftar, tetapi ia tidak hadir.
export const cekGugur = (p, sesi, hadir, kini) => sesi.some((s) => s.sabuk.includes(p.sabuk) && s.selesaiMs < kini && s.selesaiMs > (p.daftarMs || 0) && !hadir(s.id));

// ---------- tes tulis ----------
export function nilaiTulis(jawaban, kunci) {
  const total = kunci.length; let benar = 0;
  kunci.forEach((k, i) => { if (jawaban && jawaban['s' + i] === k) benar++; });
  return { skor: total ? benar / total * 100 : 0, benar, total };
}

// ---------- acak berbenih ----------
export function acakBenih(teks) {
  let h = 2166136261;
  for (let i = 0; i < teks.length; i++) { h ^= teks.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h |= 0; h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export function urutanAcak(n, benih) {
  const r = acakBenih(benih), a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// ---------- Kraepelin ----------
// Tiap lajur berisi angka 1-9. Dua angka berdekatan dijumlahkan, yang ditulis hanya angka satuannya.
export const angkaPerLajur = (detik) => Math.min(120, detik * 2 + 2);
export function lajurKraepelin(benih, lajur, detik) {
  const r = acakBenih(`${benih}|${lajur}`);
  return Array.from({ length: angkaPerLajur(detik) }, () => 1 + Math.floor(r() * 9));
}
// Nilai = (benar - salah) dibanding target benar seluruh lajur.
export function nilaiKraepelin(jawaban, benih, jumlahLajur, detik, target) {
  let benar = 0, salah = 0; const per = [];
  for (let k = 0; k < jumlahLajur; k++) {
    const a = lajurKraepelin(benih, k, detik), j = String((jawaban || {})['k' + k] || ''); let b = 0;
    for (let i = 0; i < j.length && i < a.length - 1; i++) { if (Number(j[i]) === (a[i] + a[i + 1]) % 10) b++; else salah++; }
    benar += b; per.push(b);
  }
  const dijawab = benar + salah;
  return {
    skor: jepit((benar - salah) / Math.max(1, target * jumlahLajur) * 100), benar, salah,
    kecepatan: jumlahLajur ? dijawab / jumlahLajur : 0, ketelitian: dijawab ? benar / dijawab * 100 : 0, tertinggi: Math.max(0, ...per), terendah: per.length ? Math.min(...per) : 0,
  };
}
