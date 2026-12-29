# Ujian MS CLUB (versi 2)

Aplikasi ujian sabuk untuk admin, panitia, dan peserta. Memakai proyek Firebase MS CLUB (`ms-club-af0c3`), paket gratis (Spark).

## Memperbarui dari versi 1
1. **Rules dulu.** Firebase Console → Firestore → Rules, tempel seluruh isi `firestore.rules`, **Publish**. Bagian MS CLUB (Revisi 20) tidak diubah. Ganti juga file rules di repositori MS CLUB.
2. Unggah semua isi folder ini ke repositori `ujian`, timpa file lama. `js/form.js` sudah tidak dipakai dan boleh dihapus.
3. Buka situs dengan Ctrl+F5, lalu masuk lagi (sesi login ujian sekarang terpisah dari MS CLUB).
4. Pengaturan → Panitia: buat akun panitia, ketik sendiri kata sandinya.
5. Nilai seni dari versi 1 (0-100) tidak dipakai lagi; isi ulang dengan jumlah jurus. Peserta lama yang masuk akan diminta memilih "naik ke" sekali.

## Peran
| Peran | Login | Akses |
|---|---|---|
| Admin | akun admin MS CLUB | semua menu |
| Panitia | dibuat admin di Pengaturan → Panitia | Peserta, Absensi, Keuangan |
| Anggota MS CLUB | NIK/email/nama dan kata sandi MS CLUB | halaman peserta |
| Peserta | nama dan kata sandi `Peserta2027` | halaman peserta; tidak punya akses di MS CLUB |

Nama kembar mendapat angka, misalnya "Agus Salim 2". Nama loginnya terlihat bila nama peserta ditekan. Kata sandi awal sama untuk semua peserta, jadi orang lain yang tahu nama peserta bisa masuk sebelum diganti. Karena itu alamat, WhatsApp, dan tanggal lahir tidak ditampilkan di akun peserta.

Firebase membatasi 100 akun baru per jam per jaringan internet. Peserta tetap langsung masuk daftar; sisa akun dibuat dengan tombol "Buat akunnya".

## Penilaian
- Semua hasil: hasil / target x 100, paling tinggi 100. Target diatur per sabuk di Pengaturan. Yang dipakai adalah sabuk **sekarang**, bukan "naik ke".
- Nilai akhir: Fisik, Teknik, Seni tunggal, Jurus paket, Tes tulis, masing-masing 20%.
- Kategori: SB mulai 90, B 70, C 50, K 30, SK di bawahnya. Ini batas poin MS CLUB (4,5 / 3,5 / 2,5 / 1,5 dari 5) yang dipindahkan ke skala 100.
- Kraepelin terpisah dari nilai akhir: kategori dari persen target penuh sesi (20 lajur x 12 = 240), lulus dari batas tiap sabuk. Bila jumlah lajur sesi berbeda, batasnya disesuaikan sebanding.
- Gugur: online = tidak memindai QR sampai sesi berakhir; manual = ditandai Absen. Yang belum diisi pada sesi manual tidak dianggap gugur.
- Menghapus sesi tes juga menghapus nilainya.

## Esai dan AI
Soal esai muncul setelah pilihan ganda dikirim, tidak dinilai, dan tidak memakai penguncian layar. Admin membuka sesi → tombol Esai → Analisa dengan AI. Kunci Gemini memakai yang tersimpan di MS CLUB (menu Konfigurasi AI). Nama peserta tidak dikirim, tetapi isi jawabannya dikirim ke Google. Hasilnya kesan umum, bukan penilaian psikologi.

## ID card
Pengaturan → ID card. SVG: posisi bebas, pertahankan kotak `FOTO`, `LOGO1`-`LOGO3` dan tulisan seperti `{{NAMA}}`. PNG/JPG: jadi latar, posisi isian tetap mengikuti panduan.

## Batas pengamanan tes
Tes terkunci bila peserta pindah aplikasi, mematikan layar, keluar dari layar penuh, membagi layar, menekan kembali, atau memuat ulang. Browser tidak bisa mendeteksi tangkapan layar atau semua asisten AI bawaan HP, jadi pengawas tetap diperlukan. Biarkan satu halaman admin terbuka selama tes, karena penilaian berjalan di situ.
