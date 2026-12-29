# Ujian MS CLUB

Aplikasi ujian sabuk untuk admin dan peserta. Repositorinya terpisah dari MS CLUB, tetapi memakai proyek Firebase yang sama (`ms-club-af0c3`), sehingga akun dan biodata atlet langsung terbaca. Cukup paket gratis (Spark).

## Pasang
1. **Rules.** Firebase Console → Firestore Database → Rules. Salin dulu rules yang sekarang sebagai cadangan. Tempel seluruh isi `firestore.rules` dari folder ini, lalu **Publish**. Isinya rules MS CLUB Revisi 20 tanpa perubahan, ditambah bagian ujian.
2. **GitHub.** Buat repositori baru bernama `ujian`, unggah semua isi folder ini, lalu Settings → Pages → Deploy from a branch → `main` / root.
3. **Buat ujian.** Buka situsnya, masuk dengan akun admin MS CLUB, isi nama ujian di Pengaturan, lalu sesuaikan tanggal, lokasi, dan target fisik.
4. **Poster.** Di MS CLUB buka menu Poster, tempel alamat situs ujian di kolom tautan.

Ganti juga `firestore.rules` di repositori MS CLUB dengan file ini. Satu database hanya punya satu rules; bila rules lama di-Publish lagi, aplikasi ujian berhenti bekerja.

## Hari ujian
1. Peserta: tandai yang sudah bayar. Nomor peserta dan ID card terbuka otomatis.
2. Absensi: buat sesi, buka sesinya, tampilkan kode QR di layar panitia. Kode berganti tiap 30 detik, jadi halaman harus tetap terbuka.
3. Tes tulis: isi Bank soal (manual atau Excel), baru buat sesi tes. Soal disalin saat sesi dibuat.
4. Selama tes, biarkan satu halaman admin terbuka. Di situlah peserta terkunci muncul dan jawaban dinilai. Kunci jawaban tidak pernah dikirim ke HP peserta.
5. Rekap nilai: peringkat pesilat dan ranting, lalu unduh PDF.

## Cara menghitung
- Fisik: hasil dibagi target tingkatan x 100, paling tinggi 100, lalu dirata-rata.
- Teknik dan seni: rata-rata nilai 0-100.
- Tes tulis: jawaban benar dibagi jumlah soal x 100.
- Kraepelin: (benar - salah) dibagi (target x jumlah lajur) x 100. Ini rumus buatan aplikasi, bukan norma psikotes baku.
- Nilai akhir: rata-rata sesuai bobot. Yang belum diisi dihitung 0 dan ditandai "Belum lengkap".
- Ranting: rata-rata nilai akhir peserta yang tidak gugur.
- Gugur: tidak hadir pada sesi absensi yang sudah berakhir untuk tingkatannya.

## Batas pengamanan tes
Tes terkunci bila peserta pindah aplikasi, mematikan layar, keluar dari layar penuh, membagi layar, menekan kembali, atau memuat ulang. Browser tidak bisa mendeteksi tombol daya, tangkapan layar, atau semua asisten AI bawaan HP. iPhone umumnya tidak mendukung layar penuh. Pengawas di ruangan tetap diperlukan.

## Data
Koleksi baru: `ujian`, `ujian_soal`, `ujian_pengaturan`. Pendaftar baru juga membuat akun MS CLUB berstatus menunggu persetujuan pelatih; ujian tetap bisa diikuti sebelum disetujui. Menghapus atlet di MS CLUB tidak menghapus data ujiannya; hapus lewat menu Peserta.

Jatah gratis Firestore: 50.000 baca dan 20.000 tulis per hari. Jawaban disimpan berkala, bukan setiap ketukan, supaya hemat.
