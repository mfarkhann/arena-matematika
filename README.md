# Arena Matematika

Aplikasi web (PWA) latihan matematika untuk keluarga, bergaya permainan, untuk siswa SMP dan SMA. Fase 1 berisi:

- **Profil anak** dengan nama dan kelas (7 sampai 12). Satu HP boleh berisi beberapa profil.
- **Tes kemampuan awal** yang adaptif: dua soal per topik (mulai dari tingkat menengah, naik ke tingkat lanjut bila benar, turun ke tingkat dasar bila salah). Hasil per topik: *Mulai dari dasar*, *Perlu diulang*, *Cukup*, atau *Kuat*. Ada tombol "Belum tahu" supaya anak tidak menebak.
- **Misi harian** 10 soal yang mengutamakan dua topik terlemah, ditambah soal yang pernah salah.
- **Peta topik** dengan tiga tingkat (Dasar, Menengah, Lanjut). Bintang didapat dengan 4 benar dari 5 soal terakhir, dan tingkat berikutnya terbuka.
- **Ulangi soal salah**: soal yang salah muncul lagi 1 hari kemudian, lalu 3 hari kemudian, sampai benar dua kali berturut-turut.
- **Tantangan 60 detik** dengan rekor pribadi, **XP, level, kombo, rentetan hari, dan lencana**.
- **Petunjuk** sebelum menjawab dan **pembahasan langkah demi langkah** sesudahnya. Jawaban salah tidak dihukum; XP tidak pernah berkurang.
- **Ruang pendamping** dengan PIN: hari aktif, menit belajar per hari, hasil tes awal dibanding penguasaan sekarang, soal yang terakhir salah, kirim laporan lewat WhatsApp, cadangkan dan pulihkan data.
- Bisa dipasang di layar utama HP dan tetap jalan tanpa sinyal setelah dibuka sekali.

## Materi

Aplikasi hanya memakai materi yang sudah dilewati anak: topik dengan `at` (kapan diajarkan) kurang dari atau sama dengan kelas anak. Semester 1 kelas sekarang dianggap sudah dilewati.

| Topik | Diajarkan |
|---|---|
| Bilangan bulat dan pecahan | SMP kelas 7 |
| Perbandingan dan persen | SMP kelas 7 |
| Bentuk aljabar dan persamaan linear | SMP kelas 7 |
| Persamaan garis dan SPLDV | SMP kelas 8 |
| Teorema Pythagoras | SMP kelas 8 |
| Sudut, keliling, dan luas | SMP kelas 7–8 |
| Bangun ruang | SMP kelas 8 |
| Statistika dan peluang | SMP kelas 8 |
| Pangkat dan bentuk akar | SMP kelas 9 |
| Persamaan dan fungsi kuadrat | SMP kelas 9 |
| Eksponen dan logaritma | SMA kelas 10 |
| Trigonometri | SMA kelas 10 |
| Komposisi dan invers fungsi | SMA kelas 11 |
| Lingkaran: sudut, busur, garis singgung | SMA kelas 11 |

Kelas 9 mendapat 10 topik pertama (tes awal 20 soal). Kelas 11 mendapat 14 topik (tes awal 28 soal).

## Cara kerja soal

Soal dibuat oleh kode di `js/soal.js`: setiap pola soal memakai angka acak, dan kunci jawaban serta pilihan pengecoh dihitung dari angka itu. Jadi soal tidak habis dan tidak bisa dihafal. Setiap soal punya kode `topik|tingkat|pola|seed`, sehingga soal yang salah bisa ditampilkan ulang persis sama.

Menambah topik: tambahkan satu objek `T.push({ id, nama, at, label, pola: [[...tingkat 1], [...tingkat 2], [...tingkat 3]] })`. Tiap pola adalah fungsi yang menerima pembangkit angka acak `r` dan mengembalikan soal lewat `N(...)` (jawaban angka), `F(...)` (jawaban pecahan), atau `Q(...)` (jawaban teks).

## Data

Semua data tersimpan di HP masing-masing (localStorage), tidak ada server dan tidak perlu akun. Pendamping melihat kemajuan lewat menu **Pendamping** di HP anak atau lewat laporan yang dikirim ke WhatsApp. Untuk pindah HP, pakai **Cadangkan** lalu **Pulihkan** di menu Pendamping. Data hilang bila data browser dihapus, jadi cadangkan sesekali.

## Menayangkan

Situs statis tanpa proses build. Di GitHub: **Settings > Pages > Deploy from a branch**, branch `main`, folder `/ (root)`. Untuk akun GitHub gratis, repositori harus **Public** agar Pages bisa dipakai; repositori ini tidak berisi data anak.

Setelah mengubah berkas, naikkan `VERSI` di `js/app.js` dan `CACHE` di `sw.js` supaya HP mengambil versi baru (HP memperbarui di belakang layar, lalu versi baru tampil saat aplikasi dibuka berikutnya).
