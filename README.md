# Arena Matematika

Aplikasi web (PWA) latihan matematika untuk keluarga, bergaya permainan, untuk siswa SD kelas 4–6, SMP, dan SMA. Fase 1 berisi:

- **Profil anak** dengan nama dan kelas (4 sampai 12). Satu HP boleh berisi beberapa profil.
- **Tes kemampuan awal** yang adaptif: dua soal per topik (mulai dari tingkat menengah, naik ke tingkat lanjut bila benar, turun ke tingkat dasar bila salah). Hasil per topik: *Mulai dari dasar*, *Perlu diulang*, *Cukup*, atau *Kuat*. Ada tombol "Belum tahu" supaya anak tidak menebak.
- **Misi harian** 10 soal yang mengutamakan dua topik terlemah, ditambah soal yang pernah salah.
- **Peta topik** dengan tiga tingkat (Dasar, Menengah, Lanjut). Bintang didapat dengan 4 benar dari 5 soal terakhir, dan tingkat berikutnya terbuka.
- **Ulangi soal salah**: soal yang salah muncul lagi 1 hari kemudian, lalu 3 hari kemudian, sampai benar dua kali berturut-turut.
- **Tantangan 60 detik** dengan rekor pribadi, **XP, level, kombo, rentetan hari, dan lencana**.
- **Petunjuk** sebelum menjawab dan **pembahasan langkah demi langkah** sesudahnya. Jawaban salah tidak dihukum; XP tidak pernah berkurang.
- **Ruang pendamping** dengan akun email (sama dengan aplikasi latihan olimpiade): siapa yang belum latihan hari ini, tombol pengingat lewat WhatsApp, hari aktif, menit belajar per hari, hasil tes awal dibanding penguasaan sekarang, soal yang terakhir salah, ubah kelas, ulang tes awal, dan hapus profil.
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

Kelas 7 mendapat 9 topik dasar SD kelas 5–6 ditambah topik SMP kelas 7 (10 topik, tes awal 20 soal). Kelas 8 mendapat 4 topik dasar SD (FPB dan KPK, operasi pecahan, perbandingan, lingkaran) ditambah 6 topik SMP (10 topik, 20 soal). Kelas 9 mendapat 10 topik pertama (tes awal 20 soal). Kelas 10 mendapat 11 topik; bilangan bulat dan pecahan serta perbandingan dan persen cukup 1 soal, jadi tes awal 20 soal. Kelas 11 dan 12 mendapat 14 topik; 8 topik SMP kelas 7–8 cukup 1 soal dan 6 topik kelas 9–11 tetap 2 soal, jadi tes awal 20 soal.

Kalau daftar topik seorang anak bertambah setelah tes awalnya selesai (misalnya karena kelas diubah atau topik baru ditambahkan), beranda menawarkan **tes awal tambahan** khusus untuk topik baru. Hasil tes sebelumnya tetap tersimpan.

Kelas 4–6 SD memakai topik SD tersendiri (Kurikulum Merdeka fase B dan C, `sd: true` di `js/soal.js`):

| Topik SD | Diajarkan |
|---|---|
| Bilangan cacah dan operasi hitung | kelas 4 |
| Pecahan dasar | kelas 4 |
| Pengukuran: panjang, berat, waktu | kelas 4 |
| Keliling dan luas persegi, persegi panjang | kelas 4 |
| Membaca dan mengolah data | kelas 4 |
| Faktor, kelipatan, FPB, dan KPK | kelas 4–5 |
| Operasi pecahan, desimal, dan persen | kelas 5 |
| Sudut, segitiga, dan jajargenjang | kelas 5 |
| Volume kubus dan balok | kelas 5 |
| Kecepatan, jarak, waktu, dan debit | kelas 5 |
| Perbandingan dan skala | kelas 5 |
| Bilangan bulat (negatif) | kelas 6 |
| Lingkaran: keliling dan luas | kelas 6 |
| Rata-rata, median, dan modus | kelas 6 |

Topik dasar kelas 3 (`d3: true`), dipakai sebagai bekal: nilai tempat dan membandingkan bilangan, penjumlahan dan pengurangan, perkalian dan pembagian dasar, mengenal pecahan, waktu dan uang, bangun datar dan mengukur panjang.

Kelas 4 mendapat 6 topik dasar kelas 3 ditambah 4 topik kelas 4 (10 topik, tes awal 20 soal). Kelas 5 mendapat perkalian dan pembagian dasar ditambah 9 topik kelas 4–5 (10 topik, 20 soal). Kelas 6 mendapat semua 14 topik SD kelas 4–6. Di tes awal kelas 6, materi lama (6 topik kelas 4 ditambah sudut dan volume kelas 5) cukup 1 soal per topik, topik lain 2 soal, jadi tesnya 20 soal. Untuk topik 1 soal: benar = Cukup, salah = Perlu diulang, Belum tahu = Mulai dari dasar. Mengubah kelas antara SD dan SMP/SMA di ruang pendamping membuat tes awal diulang.

## Cara kerja soal

Soal dibuat oleh kode di `js/soal.js`: setiap pola soal memakai angka acak, dan kunci jawaban serta pilihan pengecoh dihitung dari angka itu. Jadi soal tidak habis dan tidak bisa dihafal. Setiap soal punya kode `topik|tingkat|pola|seed`, sehingga soal yang salah bisa ditampilkan ulang persis sama.

Menambah topik: tambahkan satu objek `T.push({ id, nama, at, label, pola: [[...tingkat 1], [...tingkat 2], [...tingkat 3]] })`. Tiap pola adalah fungsi yang menerima pembangkit angka acak `r` dan mengembalikan soal lewat `N(...)` (jawaban angka), `F(...)` (jawaban pecahan), atau `Q(...)` (jawaban teks).

## Data dan akun

Data tersinkron ke Firebase proyek **matematika-keluarga** (proyek yang sama dengan aplikasi latihan olimpiade), di koleksi terpisah `arena/{hash kode keluarga}/anak/{id profil}`. Data olimpiade di `families` tidak disentuh.

- **Pendamping** masuk dengan email dan password akun orang tua yang sudah ada, lalu membuat **kode keluarga Arena** (beda dari kode olimpiade). Kode itu tidak dikirim ke server; yang dipakai sebagai alamat adalah hash-nya.
- **HP anak** memasukkan kode keluarga sekali, lalu memilih atau membuat profil (nama dan kelas). Perangkat anak masuk secara anonim.
- Setiap jawaban disimpan dulu di HP (localStorage dan cache Firestore), lalu dikirim saat ada sinyal. Aplikasi tetap bisa dipakai tanpa sinyal.
- Pindah HP: masukkan kode keluarga yang sama, lalu pilih profil yang sudah ada.
- Ada pilihan **Pakai tanpa kode** untuk memakai aplikasi tanpa sinkron (data hanya di HP itu).

### Aturan Firestore

File `firestore.rules` di repositori ini berisi aturan lama aplikasi olimpiade **ditambah** blok `arena`. Tempel seluruh isinya di Firebase Console > Firestore Database > Rules (proyek matematika-keluarga), lalu **Publish**. Bila aturan aplikasi olimpiade berubah nanti, gabungkan juga blok `arena` dari file ini.

Profil disimpan sebagai `{nama, kelas, diubah, data}`, dengan seluruh isi profil di `data`, jadi menambah fitur tidak perlu mengubah aturan.

## Menayangkan

Situs statis tanpa proses build. Di GitHub: **Settings > Pages > Deploy from a branch**, branch `main`, folder `/ (root)`. Untuk akun GitHub gratis, repositori harus **Public** agar Pages bisa dipakai; repositori ini tidak berisi data anak.

Setelah mengubah berkas, naikkan `VERSI` di `js/app.js` dan `CACHE` di `sw.js` supaya HP mengambil versi baru (HP memperbarui di belakang layar, lalu versi baru tampil saat aplikasi dibuka berikutnya).
