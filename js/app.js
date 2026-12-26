/* Arena Matematika — aplikasi latihan keluarga (fase 1).
   Semua data disimpan di HP ini (localStorage). Tidak ada server. */
(function () {
  'use strict';
  var VERSI = '20261226g';
  var KUNCI = 'arena-mtk-v1';
  var $app = document.getElementById('app');
  var WARNA = ['#c8f43c', '#5fd3ff', '#ffd24a', '#ff9fb2', '#b79bff', '#7cf0c5'];
  var JUDUL = ['Pemula', 'Penjelajah', 'Pemburu Soal', 'Pendekar Angka', 'Penakluk Rumus', 'Juara Arena', 'Master Matematika'];
  var STATUS = ['Mulai dari dasar', 'Perlu diulang', 'Cukup', 'Kuat'];
  var LENCANA = [
    ['tes', '🧭', 'Tes awal selesai'], ['misi1', '🎯', 'Misi pertama'], ['misi5', '🏅', '5 misi selesai'],
    ['api3', '🔥', 'Rentetan 3 hari'], ['api7', '🌋', 'Rentetan 7 hari'], ['kombo5', '⚡', '5 benar beruntun'],
    ['benar50', '💪', '50 soal benar'], ['benar200', '🏆', '200 soal benar'], ['naik', '⭐', 'Naik tingkat'],
    ['tuntas', '👑', 'Satu topik bintang 3'], ['kilat10', '⏱️', '10 benar dalam 60 detik']
  ];

  // ---------- penyimpanan ----------
  var DB;
  function muat() {
    try { DB = JSON.parse(localStorage.getItem(KUNCI)) || null; } catch (e) { DB = null; }
    if (!DB || !DB.profil) DB = { v: 1, profil: [], aktif: null, fam: null, lokal: false };
  }
  // simpan(p): p = profil yang berubah (bawaan: profil aktif). Disimpan di HP, lalu dikirim ke awan.
  function simpan(p) {
    p = p || P();
    if (p) { p.diubah = Date.now(); kotor[p.id] = 1; }
    simpanLokal(); jadwalKirim();
  }
  function simpanLokal() {
    try { localStorage.setItem(KUNCI, JSON.stringify(DB)); } catch (e) { toast('Penyimpanan HP penuh atau diblokir'); }
  }
  function P() { return cari(DB.aktif); }
  function cari(id) { return DB.profil.filter(function (p) { return p.id === id; })[0] || null; }

  // ---------- sinkron ke awan (Firebase) ----------
  var kotor = {}, tKirim = null, pantauOff = null, sinyal = '', segarkan = null;
  function awanAda() { return !!window.AWAN; }
  function tungguAwan(fn, batas) {
    if (window.AWAN) return fn(true);
    var sudah = false;
    window.addEventListener('awan-siap', function () { if (!sudah) { sudah = true; fn(true); } }, { once: true });
    if (batas) setTimeout(function () { if (!sudah) { sudah = true; fn(false); } }, batas);
  }
  function jadwalKirim() { clearTimeout(tKirim); tKirim = setTimeout(kirimAwan, 1500); }
  var gagalKirim = 0;
  function ulangNanti() { gagalKirim++; clearTimeout(tKirim); tKirim = setTimeout(kirimAwan, Math.min(300000, 15000 * gagalKirim)); }
  // Profil dikirim bila sudah pernah di awan, dibuat saat HP ini tersambung ke keluarga, atau
  // profil lokal lama di HP anak. Profil lokal lama di HP pendamping dikirim lewat tombol di ruang pendamping.
  function bolehKirim(p) {
    if (p.awan || (p.fam && p.fam === DB.fam)) return true;
    var u = AWAN.user(); return !!(u && u.anon);
  }
  function kirimAwan() {
    if (!DB.fam || !awanAda()) return;
    AWAN.pastikanMasuk().then(function () {
      Object.keys(kotor).forEach(function (id) {
        var p = cari(id); delete kotor[id]; if (!p || !bolehKirim(p)) return;
        var fam = DB.fam;
        // tanda "sudah di awan" baru dipasang setelah server menerima kiriman
        AWAN.simpanAnak(fam, p).then(function () {
          gagalKirim = 0;
          if (DB.fam === fam && (!p.awan || !p.awanOk)) { p.awan = true; p.awanOk = true; simpanLokal(); if (segarkan) segarkan(); }
        }).catch(function (e) {
          console.warn('kirim', e); sinyal = 'galat'; if (cari(id)) kotor[id] = 1; ulangNanti(); if (segarkan) segarkan();
        });
      });
    }).catch(function (e) { console.warn(e); ulangNanti(); });
  }
  function mulaiPantau() {
    if (!DB.fam || !awanAda() || pantauOff) return;
    pantauOff = true;
    AWAN.pastikanMasuk().then(function () {
      pantauOff = AWAN.pantauAnak(DB.fam, function (list, dariCache, tunda, belumTerkirim) {
        if (sinyal !== 'galat' || !dariCache) sinyal = dariCache ? 'offline' : tunda ? 'mengirim' : 'ok';
        var ubah = false, ada = {}, antre = {};
        (belumTerkirim || []).forEach(function (id) { antre[id] = 1; });
        list.forEach(function (r) {
          if (!r || !r.id) return;
          ada[r.id] = 1;
          var l = cari(r.id);
          if (!l) { r.awan = true; r.awanOk = !antre[r.id]; DB.profil.push(r); ubah = true; }
          else if ((r.diubah || 0) > (l.diubah || 0) && !kotor[r.id]) { r.awan = true; r.awanOk = true; DB.profil[DB.profil.indexOf(l)] = r; ubah = true; }
          else if (!dariCache && !antre[r.id] && !l.awanOk) { l.awan = true; l.awanOk = true; ubah = true; }
        });
        if (!dariCache) {
          if (!tunda && sinyal === 'galat' && !Object.keys(kotor).length) sinyal = 'ok';
          DB.profil = DB.profil.filter(function (p) {
            if (ada[p.id] || kotor[p.id]) return true;
            // dihapus pendamping: hanya profil yang pernah dipastikan ada di awan
            if (p.awanOk) { ubah = true; return false; }
            // belum pernah sampai ke awan (misalnya dulu ditolak server): kirim ulang
            if (bolehKirim(p)) kotor[p.id] = 1;
            return true;
          });
          jadwalKirim();
        }
        if (DB.aktif && !P()) { DB.aktif = null; ubah = true; }
        if (ubah) { simpanLokal(); if (segarkan) segarkan(); }
      }, function (e) { sinyal = 'galat'; pantauOff = null; console.warn('pantau', e); });
    }).catch(function (e) { pantauOff = null; console.warn(e); });
  }
  // kirim satu profil sekarang (tombol di beranda atau ruang pendamping)
  function kirimSekarang(p) {
    if (!DB.fam) return;
    p.fam = DB.fam; kotor[p.id] = 1; gagalKirim = 0; simpanLokal();
    toast('Mengirim ke pendamping…');
    tungguAwan(function (ada) { if (!ada) return toast('Butuh internet untuk mengirim'); clearTimeout(tKirim); kirimAwan(); if (!pantauOff) mulaiPantau(); }, 10000);
  }
  function teksSinyal(p) {
    if (!DB.fam) return 'Data hanya tersimpan di HP ini.';
    if (p && !p.awan) return 'Profil ini belum terkirim ke pendamping. Pastikan ada internet, lalu tekan Kirim ke pendamping.';
    if (sinyal === 'offline') return 'Belum tersambung. Latihan tetap tersimpan dan dikirim ke pendamping saat ada sinyal.';
    if (sinyal === 'galat') return 'Gagal mengirim ke server. Latihan tetap tersimpan di HP ini dan dikirim ulang otomatis.';
    return 'Tersambung: pendamping bisa melihat kemajuanmu.';
  }

  // ---------- alat bantu ----------
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function tgl(d) { d = d || new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function tambahHari(s, n) { var p = s.split('-'); var d = new Date(+p[0], +p[1] - 1, +p[2] + n); return tgl(d); }
  function selisihHari(a, b) { var pa = a.split('-'), pb = b.split('-'); return Math.round((new Date(+pb[0], +pb[1] - 1, +pb[2]) - new Date(+pa[0], +pa[1] - 1, +pa[2])) / 864e5); }
  var BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  function tglIndo(s) { var p = s.split('-'); return +p[2] + ' ' + BULAN[+p[1] - 1]; }
  function polos(h) { var d = document.createElement('div'); d.innerHTML = String(h).replace(/<span class="fr"><span>(.*?)<\/span><span>(.*?)<\/span><\/span>/g, '($1)/($2)').replace(/<sup>(.*?)<\/sup>/g, '^$1'); return d.textContent; }
  function toast(t) { var el = document.getElementById('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(function () { el.classList.remove('on'); }, 2200); }
  function acak(arr) { for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; }
  function seed() { return Math.floor(Math.random() * 1e9); }
  function jenjang(k) { return k <= 6 ? 'SD' : k <= 9 ? 'SMP' : 'SMA'; }
  function huruf(i) { return 'ABCD'.charAt(i); }

  // ---------- level & XP ----------
  function perluXP(L) { return 100 * (L - 1) + 25 * (L - 1) * (L - 2); }
  function level(xp) { var L = 1; while (perluXP(L + 1) <= xp) L++; return L; }
  function judul(L) { return JUDUL[Math.min(L - 1, JUDUL.length - 1)]; }

  // ---------- profil & topik ----------
  function profilBaru(nama, kelas, warna) {
    return {
      id: 'p' + Date.now().toString(36), nama: nama, kelas: kelas, warna: warna, dibuat: tgl(),
      xp: 0, api: { n: 0, akhir: null, beku: null }, diag: { status: 'belum' }, topik: {}, ulang: [],
      harian: {}, rekor60: 0, misi: null, nMisi: 0, lencana: {}, salah: [], total: { soal: 0, benar: 0 }, komboMax: 0
    };
  }
  function topikSaya(p) { return SOAL.topicsFor(p.kelas); }
  // topik kelas ini yang belum ada di tes awal yang sudah selesai (misalnya setelah daftar topik bertambah)
  // banyak soal tes awal: 2 per topik, 1 untuk topik materi lama (SOAL.satuSoal)
  function d0satu(p) { return !!(p.diag && p.diag.satu && p.diag.satu.length); }
  function soalTopik(satu, id) { return satu && satu.indexOf(id) >= 0 ? 1 : 2; }
  function jumlahSoal(ids, satu) { return ids.reduce(function (s, id) { return s + soalTopik(satu, id); }, 0); }
  // total soal tes yang sedang berjalan (sudah dijawab + sisa)
  function totalTes(d, satu) {
    var sisa = 0; satu = d.satu || satu;
    for (var i = d.i; i < d.urut.length; i++) sisa += (i === d.i && d.tahap === 1) ? 1 : soalTopik(satu, d.urut[i]);
    return d.jawab.length - (d.mulaiJ || 0) + sisa;
  }
  function kurangTes(p) {
    var d = p.diag; if (!d || d.status !== 'selesai' || !d.hasil) return [];
    return topikSaya(p).filter(function (t) { return d.hasil[t.id] == null; });
  }
  function stTopik(p, id) {
    if (!p.topik[id]) p.topik[id] = { m: 0.35, tk: 1, h: { 1: [], 2: [], 3: [] }, b: [0, 0, 0], n: 0, ok: 0, awal: null };
    return p.topik[id];
  }
  function kelasM(m) { return m < 0.3 ? 0 : m < 0.55 ? 1 : m < 0.8 ? 2 : 3; }
  function lemahUrut(p) {
    return topikSaya(p).map(function (t) { return { t: t, s: stTopik(p, t.id) }; })
      .sort(function (a, b) { return a.s.m - b.s.m; });
  }
  function dapatLencana(p, k) {
    if (p.lencana[k]) return;
    p.lencana[k] = tgl();
    var l = LENCANA.filter(function (x) { return x[0] === k; })[0];
    if (l) setTimeout(function () { toast(l[1] + ' Lencana baru: ' + l[2]); }, 400);
  }

  // catat aktivitas hari ini dan rentetan
  function hariIni(p) {
    var t = tgl();
    if (!p.harian[t]) {
      p.harian[t] = { detik: 0, soal: 0, benar: 0, misi: false };
      var a = p.api;
      if (a.akhir === tambahHari(t, -1)) a.n++;
      else if (a.akhir === tambahHari(t, -2) && (!a.beku || selisihHari(a.beku, t) >= 7)) { a.n++; a.beku = t; }
      else if (a.akhir !== t) a.n = 1;
      a.akhir = t;
      if (a.n >= 3) dapatLencana(p, 'api3');
      if (a.n >= 7) dapatLencana(p, 'api7');
    }
    return p.harian[t];
  }
  function apiSekarang(p) {
    var a = p.api, t = tgl();
    if (!a.akhir) return 0;
    var d = selisihHari(a.akhir, t);
    if (d <= 1) return a.n;
    if (d === 2 && (!a.beku || selisihHari(a.beku, t) >= 7)) return a.n;
    return 0;
  }

  // ---------- layar ----------
  // fn: layar yang boleh digambar ulang saat data dari awan berubah (posisi gulir dipertahankan)
  function tampil(html, fn) {
    var sama = fn && segarkan === fn, y = window.scrollY;
    $app.innerHTML = html; segarkan = fn || null;
    window.scrollTo(0, sama ? y : 0);
  }
  function pasang(sel, ev, fn) { var els = $app.querySelectorAll(sel); for (var i = 0; i < els.length; i++) els[i].addEventListener(ev, fn); }

  function mulai() {
    muat();
    if (DB.fam) tungguAwan(mulaiPantau);
    if (!DB.fam && !DB.lokal && !DB.profil.length) return layarSetup();
    if (!DB.profil.length) return DB.fam ? layarPilihProfil() : layarProfilBaru(true);
    if (!P()) return layarPilihProfil();
    layarBeranda();
  }

  function layarSetup() {
    var h = '<h1>Arena Matematika</h1><p>Latihan matematika seperti main game: tes kemampuan dulu, lalu misi harian di topik yang masih kurang.</p>' +
      '<section class="kartu misi"><h2>Untuk anak</h2><label for="kode">Kode keluarga</label><input id="kode" type="text" autocomplete="off" autocapitalize="none" placeholder="Minta ke pendamping">' +
      '<div class="jarak"></div><button class="utama lebar" id="lanjut">Lanjut</button></section>' +
      '<section class="kartu"><h2>Untuk pendamping</h2><p class="kecil">Masuk dengan email dan password yang sama dengan aplikasi latihan olimpiade, lalu buat kode keluarga untuk anak-anak.</p><button class="kedua lebar" id="ortu">Masuk sebagai pendamping</button></section>' +
      '<button class="kedua lebar kecil" id="lokal">Pakai tanpa kode (data hanya di HP ini)</button>';
    tampil(h);
    pasang('#ortu', 'click', layarMasukOrtu);
    pasang('#lokal', 'click', function () { DB.lokal = true; simpanLokal(); layarProfilBaru(true); });
    pasang('#lanjut', 'click', function () {
      var kode = document.getElementById('kode').value.trim(), b = this;
      if (kode.length < 6) return toast('Kode keluarga minimal 6 karakter');
      b.disabled = true; b.textContent = 'Menghubungkan…';
      sambungKeluarga(kode, false).then(function (ok) {
        if (!ok) { b.disabled = false; b.textContent = 'Lanjut'; return; }
        DB.lokal = false; simpanLokal();
        layarPilihProfil();
      });
    });
  }

  // Sambungkan HP ini ke data keluarga. bolehBuat: pendamping boleh membuat keluarga baru.
  function sambungKeluarga(kode, bolehBuat) {
    return new Promise(function (selesai) {
      tungguAwan(function (ada) {
        if (!ada) { toast('Butuh internet untuk tersambung pertama kali'); return selesai(false); }
        var fid;
        AWAN.pastikanMasuk().then(function () { return AWAN.famId(kode); }).then(function (f) { fid = f; return AWAN.infoKeluarga(fid); })
          .then(function (info) {
            if (info.ada) return true;
            if (!bolehBuat) { toast('Kode belum terdaftar. Pendamping perlu membuat keluarga dengan kode ini dulu.'); return false; }
            if (!confirm('Kode ini belum terdaftar. Buat keluarga baru dengan kode ini? Simpan kodenya, karena anak-anak memakainya untuk masuk.')) return false;
            return AWAN.buatKeluarga(fid).then(function () { return true; });
          })
          .then(function (ok) {
            if (ok) { DB.fam = fid; simpanLokal(); mulaiPantau(); }
            selesai(!!ok);
          })
          .catch(function (e) {
            console.warn(e);
            toast(/permission/i.test(String(e && (e.code || e.message))) ? 'Server menolak. Aturan Firestore untuk Arena belum dipasang.' : 'Gagal tersambung. Cek internet lalu coba lagi.');
            selesai(false);
          });
      }, 10000);
    });
  }

  function layarPilihProfil() {
    var h = '<h1>Siapa yang mau berlatih?</h1><p class="mut">' + (DB.profil.length ? 'Pilih profilmu.' : (DB.fam ? 'Belum ada profil di keluarga ini. Tambahkan profilmu.' : 'Tambahkan profilmu.')) + '</p>';
    DB.profil.forEach(function (p) {
      h += '<button class="topik" data-id="' + p.id + '"><span><span class="nm">' + esc(p.nama) + '</span><br><span class="lb">Kelas ' + p.kelas + ' ' + jenjang(p.kelas) + ' · Level ' + level(p.xp) + '</span></span>' +
        '<span class="ava" style="background:' + p.warna + '">' + esc(p.nama.charAt(0).toUpperCase()) + '</span></button>';
    });
    h += '<div class="jarak"></div><div class="baris"><button class="kedua lebar" id="tambah">+ Tambah profil</button><button class="kedua lebar" id="pend">Pendamping</button></div>';
    tampil(h, layarPilihProfil);
    pasang('.topik', 'click', function () { DB.aktif = this.getAttribute('data-id'); simpanLokal(); layarBeranda(); });
    pasang('#tambah', 'click', function () { layarProfilBaru(false); });
    pasang('#pend', 'click', layarMasukOrtu);
  }

  function layarProfilBaru(pertama) {
    var kelas = null, warna = WARNA[DB.profil.length % WARNA.length];
    var h = (pertama ? '<h1>Arena Matematika</h1><p>Latihan matematika seperti main game: tes kemampuan dulu, lalu misi harian di topik yang masih kurang.</p>' : '<h1>Profil baru</h1>') +
      '<div class="kartu"><label for="nama">Nama panggilan</label><input id="nama" type="text" maxlength="20" autocomplete="off" placeholder="Contoh: Dimas">' +
      '<label>Kelas berapa sekarang?</label><div class="pilihkelas">' +
      [4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (k) { return '<button data-k="' + k + '">Kelas ' + k + '<br><span class="kecil mut">' + jenjang(k) + '</span></button>'; }).join('') +
      '</div><label>Warna</label><div class="warna">' + WARNA.map(function (w) { return '<button data-w="' + w + '" style="background:' + w + '" aria-label="warna"></button>'; }).join('') + '</div>' +
      '<div class="jarak"></div><button class="utama lebar" id="buat">Buat profil</button></div>' +
      (DB.fam ? '<p class="mut kecil">Kemajuan latihan tersimpan di HP ini dan terkirim ke pendamping.</p>' : '<p class="mut kecil">Data latihan tersimpan di HP ini saja.</p>') +
      (pertama ? '' : '<button class="kedua lebar" id="batal">Batal</button>');
    tampil(h);
    function tandai() {
      pasangKelas();
    }
    function pasangKelas() {
      var bs = $app.querySelectorAll('[data-k]'); for (var i = 0; i < bs.length; i++) bs[i].classList.toggle('on', +bs[i].getAttribute('data-k') === kelas);
      var ws = $app.querySelectorAll('[data-w]'); for (var j = 0; j < ws.length; j++) ws[j].classList.toggle('on', ws[j].getAttribute('data-w') === warna);
    }
    pasang('[data-k]', 'click', function () { kelas = +this.getAttribute('data-k'); tandai(); });
    pasang('[data-w]', 'click', function () { warna = this.getAttribute('data-w'); tandai(); });
    tandai();
    pasang('#batal', 'click', function () { P() ? layarBeranda() : layarPilihProfil(); });
    pasang('#buat', 'click', function () {
      var nama = document.getElementById('nama').value.trim();
      if (!nama) return toast('Isi nama dulu ya');
      if (!kelas) return toast('Pilih kelas dulu ya');
      var p = profilBaru(nama, kelas, warna);
      p.fam = DB.fam || null;
      DB.profil.push(p); DB.aktif = p.id; simpan();
      layarBeranda();
    });
  }

  // ---------- beranda ----------
  var pasangPrompt = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); pasangPrompt = e; });

  function bintang(b) { return '<span class="bintang">' + b.map(function (x) { return x ? '★' : '<span class="k">★</span>'; }).join('') + '</span>'; }

  function layarBeranda() {
    var p = P(); if (!p) return layarPilihProfil();
    var L = level(p.xp), a = perluXP(L), b = perluXP(L + 1), pct = Math.round((p.xp - a) / (b - a) * 100);
    var hi = p.harian[tgl()] || { detik: 0, soal: 0 };
    var h = '<div class="kepala"><span class="ava" style="background:' + p.warna + '">' + esc(p.nama.charAt(0).toUpperCase()) + '</span>' +
      '<span class="nama"><b>' + esc(p.nama) + '</b><span class="mut kecil">Kelas ' + p.kelas + ' ' + jenjang(p.kelas) + '</span></span>' +
      '<button class="ikon" id="ganti">Ganti</button><button class="ikon" id="pend">Pendamping</button></div>';
    h += '<section class="kartu sorot"><div class="lv"><span><b>Level ' + L + '</b> · ' + judul(L) + '</span><span class="kecil">' + p.xp + ' XP</span></div>' +
      '<div class="bar"><i style="width:' + pct + '%"></i></div><span class="kecil">' + (b - p.xp) + ' XP lagi ke Level ' + (L + 1) + '</span>' +
      '<div class="statbaris"><div class="stat"><b>🔥 ' + apiSekarang(p) + '</b><span>hari beruntun</span></div><div class="stat"><b>' + Math.round(hi.detik / 60) + '</b><span>menit hari ini</span></div><div class="stat"><b>' + p.total.benar + '</b><span>soal benar</span></div></div></section>';

    var kurang = kurangTes(p);
    if (p.diag.status !== 'selesai' || kurang.length) {
      var dg = p.diag, tambahan = kurang.length > 0 || (dg.status === 'jalan' && dg.mulaiI > 0), n, sudah = 0;
      var satuK = SOAL.satuSoal(p.kelas), nt;
      if (dg.status === 'jalan') { n = totalTes(dg, satuK); nt = dg.urut.length - (dg.mulaiI || 0); sudah = dg.jawab.length - (dg.mulaiJ || 0); }
      else { var ids0 = (kurang.length ? kurang : topikSaya(p)).map(function (t) { return t.id; }); n = jumlahSoal(ids0, satuK); nt = ids0.length; }
      h += '<section class="kartu misi pop"><h2>' + (tambahan ? 'Tes awal tambahan' : 'Tes kemampuan awal') + '</h2><p>' + n + ' soal dari ' + nt + ' topik' + (tambahan ? ' yang baru ditambahkan' : '') + ', sekitar ' + Math.round(n * 1.2) + ' menit. Boleh dicicil, nanti lanjut dari soal terakhir.' + (tambahan ? ' Hasil tes sebelumnya tetap tersimpan.' : '') + '</p>' +
        '<p class="kecil">Tes ini bukan nilai rapor. Jawab yang kamu bisa, dan pilih "Belum tahu" kalau memang belum paham. Hasilnya dipakai untuk memilih latihan yang pas.</p>' +
        (sudah ? '<div class="bar"><i style="width:' + Math.round(sudah / n * 100) + '%"></i></div><p class="kecil">' + sudah + ' dari ' + n + ' soal selesai</p>' : '') +
        '<button class="utama lebar" id="tes">' + (sudah ? 'Lanjutkan tes' : 'Mulai tes') + '</button></section>';
    } else {
      var m = misiHariIni(p), selesai = m.idx >= m.ids.length;
      h += '<section class="kartu misi"><div class="lv"><h2>Misi hari ini</h2><span class="kecil">' + Math.min(m.idx, m.ids.length) + '/' + m.ids.length + '</span></div>' +
        '<div class="bar"><i style="width:' + Math.round(Math.min(m.idx, m.ids.length) / m.ids.length * 100) + '%"></i></div>' +
        '<p class="kecil">' + (selesai ? 'Misi selesai! Bonus 50 XP sudah masuk. Mau tambah latihan? Pilih topik di bawah.' : '10 soal, fokus ke: ' + m.fokus.map(function (id) { return esc(SOAL.byId[id].nama); }).join(' dan ') + '.') + '</p>' +
        (selesai ? '' : '<button class="utama lebar" id="misi">' + (m.idx ? 'Lanjutkan misi' : 'Mulai misi') + '</button>') + '</section>';
      var ht = hasilTes(p);
      if (ht) h += '<button class="kedua lebar" id="hasilTes">🧭 Hasil tes awal: skor ' + ht.skor + '/100 · ' + ht.gelar + '</button><div class="jarak"></div>';
      var due = ulangJatuh(p).length;
      h += '<div class="baris">' +
        '<button class="kedua lebar" id="kilat">⏱️ Tantangan 60 detik<br>' + (p.rekor60 ? 'rekor ' + p.rekor60 : 'belum ada rekor') + '</button>' +
        '<button class="kedua lebar" id="ulang" ' + (due ? '' : 'disabled') + '>🔁 Ulangi soal salah<br>' + due + ' soal</button></div><div class="jarak"></div>';
      h += '<h2>Peta topik</h2><p class="mut kecil">Bintang didapat dengan 4 benar dari 5 soal terakhir di tiap tingkat. Topik paling lemah ada di atas.</p>';
      lemahUrut(p).forEach(function (x) {
        var k = kelasM(x.s.m);
        h += '<button class="topik" data-t="' + x.t.id + '"><span><span class="nm">' + esc(x.t.nama) + '</span><br><span class="lb">' + x.t.label + ' · tingkat ' + x.s.tk + (k <= 1 ? ' · <span class="chip c' + k + '">perlu latihan</span>' : '') + '</span></span>' +
          bintang(x.s.b) + '<span class="bar m' + k + '"><i style="width:' + Math.round(x.s.m * 100) + '%"></i></span></button>';
      });
    }
    h += '<div class="jarak"></div><h3>Lencana</h3><div class="lencana">' + LENCANA.map(function (l) { return '<span class="' + (p.lencana[l[0]] ? '' : 'mati') + '">' + l[1] + ' ' + l[2] + '</span>'; }).join('') + '</div>';
    h += '<p class="mut kecil" style="margin-top:16px">' + teksSinyal(p) + '</p>';
    if (DB.fam && (!p.awan || sinyal === 'galat')) h += '<button class="kedua lebar" id="kirimLagi">Kirim ke pendamping</button>';
    if (pasangPrompt) h += '<div class="jarak"></div><button class="kedua lebar" id="install">Pasang di layar utama HP</button>';
    h += '<p class="mut kecil" style="margin-top:16px">Versi ' + VERSI + '</p>';
    tampil(h, layarBeranda);
    pasang('#ganti', 'click', function () { DB.aktif = null; simpanLokal(); layarPilihProfil(); });
    pasang('#pend', 'click', layarMasukOrtu);
    pasang('#tes', 'click', function () { mulaiDiag(p); });
    pasang('#hasilTes', 'click', function () { layarHasilTes(p, false); });
    pasang('#kirimLagi', 'click', function () { kirimSekarang(p); });
    pasang('#misi', 'click', function () { mulaiSesi({ jenis: 'misi' }); });
    pasang('#kilat', 'click', function () { mulaiKilat(); });
    pasang('#ulang', 'click', function () { mulaiSesi({ jenis: 'ulang' }); });
    pasang('[data-t]', 'click', function () { layarTopik(this.getAttribute('data-t')); });
    pasang('#install', 'click', function () { pasangPrompt.prompt(); pasangPrompt = null; });
  }

  function layarTopik(id) {
    var p = P(), t = SOAL.byId[id], s = stTopik(p, id);
    var h = '<button class="ikon" id="kembali">← Kembali</button><div class="jarak"></div><h1>' + esc(t.nama) + '</h1><p class="mut">' + t.label + (s.awal != null ? ' · tes awal: ' + STATUS[s.awal] : '') + '</p>' +
      '<div class="kartu"><p>Penguasaan ' + Math.round(s.m * 100) + '%</p><div class="bar m' + kelasM(s.m) + '"><i style="width:' + Math.round(s.m * 100) + '%"></i></div>' +
      '<p class="kecil mut">' + s.n + ' soal dikerjakan, ' + s.ok + ' benar.</p></div>';
    [1, 2, 3].forEach(function (tk) {
      var buka = tk <= s.tk, nama = ['Dasar', 'Menengah', 'Lanjut'][tk - 1];
      var hist = s.h[tk].slice(-5), ok = hist.filter(Boolean).length;
      h += '<div class="kartu"><div class="lv"><h3>Tingkat ' + tk + ': ' + nama + '</h3>' + (s.b[tk - 1] ? '<span class="bintang">★</span>' : '') + '</div>' +
        (buka ? '<p class="kecil mut">5 soal terakhir: ' + ok + ' benar dari ' + hist.length + '.' + (s.b[tk - 1] ? '' : ' Butuh 4 dari 5 untuk bintang.') + '</p><button class="utama lebar" data-tk="' + tk + '">Latihan 5 soal</button>'
          : '<p class="kecil mut">🔒 Terbuka setelah dapat bintang di tingkat ' + (tk - 1) + '.</p>') + '</div>';
    });
    tampil(h);
    pasang('#kembali', 'click', layarBeranda);
    pasang('[data-tk]', 'click', function () { mulaiSesi({ jenis: 'topik', topik: id, tk: +this.getAttribute('data-tk') }); });
  }

  // ---------- tes awal (adaptif) ----------
  // Tiap topik: soal tingkat 2. Benar → soal tingkat 3; salah → soal tingkat 1. Hasil 0–3.
  function mulaiDiag(p) {
    var kurang = kurangTes(p);
    if (p.diag.status !== 'jalan' && kurang.length) {
      // tes tambahan: hanya topik yang belum pernah dites, hasil lama tetap
      var d = p.diag;
      d.mulaiI = d.urut.length; d.mulaiJ = d.jawab.length;
      d.urut = d.urut.concat(kurang.map(function (t) { return t.id; }));
      d.status = 'jalan'; d.i = d.mulaiI; d.tahap = 0; d.r1 = null; d.qid = null; d.satu = SOAL.satuSoal(p.kelas);
      simpan();
    } else if (p.diag.status !== 'jalan') {
      p.diag = { status: 'jalan', mulai: tgl(), urut: topikSaya(p).map(function (t) { return t.id; }), i: 0, mulaiI: 0, mulaiJ: 0, tahap: 0, r1: null, jawab: [], qid: null, hasil: {}, satu: SOAL.satuSoal(p.kelas) };
      simpan();
    } else if (!p.diag.satu) {
      // tes yang dimulai sebelum aturan 1 soal: topik berikutnya ikut aturan baru
      p.diag.satu = SOAL.satuSoal(p.kelas); simpan();
    }
    soalDiag(p);
  }
  function soalDiag(p) {
    var d = p.diag;
    if (d.i >= d.urut.length) return selesaiDiag(p);
    var id = d.urut[d.i];
    if (!d.qid) {
      var tk = d.tahap === 0 ? 2 : (d.r1 ? 3 : 1);
      var list = SOAL.byId[id].pola[tk - 1];
      d.qid = SOAL.build(id, tk, Math.floor(Math.random() * list.length), seed()).id;
      simpan();
    }
    var q = SOAL.fromId(d.qid), n = totalTes(d), ke = d.jawab.length - (d.mulaiJ || 0) + 1, t0 = Date.now();
    var h = '<div class="atas"><button class="ikon" id="jeda">Jeda</button><span class="bar"><i style="width:' + Math.round((ke - 1) / n * 100) + '%"></i></span><span class="kecil">' + ke + '/' + n + '</span></div>' +
      '<div class="soal"><div class="tag">' + (d.mulaiI ? 'Tes tambahan · ' : 'Tes awal · ') + esc(SOAL.byId[id].nama) + '</div>' + q.q + '</div><div class="pilihan">' +
      q.o.map(function (o, i) { return '<button data-i="' + i + '"><span class="hr">' + huruf(i) + '</span><span>' + o + '</span></button>'; }).join('') +
      '<button data-i="-1" class="kedua"><span class="hr">?</span><span>Belum tahu</span></button></div>';
    tampil(h);
    pasang('#jeda', 'click', layarBeranda);
    pasang('[data-i]', 'click', function () {
      var pilih = +this.getAttribute('data-i'), ok = pilih === q.a;
      catatWaktu(p, t0);
      var hi = hariIni(p); hi.soal++; if (ok) hi.benar++;
      d.jawab.push({ t: id, tk: q.tier, id: q.id, ok: ok, pilih: pilih });
      p.xp += 5;
      if (d.tahap === 0 && soalTopik(d.satu, id) === 1) { d.hasil[id] = ok ? 2 : pilih === -1 ? 0 : 1; d.i++; d.r1 = null; }
      else if (d.tahap === 0) { d.r1 = ok; d.tahap = 1; }
      else { d.hasil[id] = d.r1 ? (ok ? 3 : 2) : (ok ? 1 : 0); d.i++; d.tahap = 0; d.r1 = null; }
      d.qid = null; simpan();
      toast('Tersimpan · +5 XP');
      soalDiag(p);
    });
  }
  function selesaiDiag(p) {
    var d = p.diag; d.status = 'selesai'; d.selesai = tgl();
    d.urut.slice(d.mulaiI || 0).forEach(function (id) {
      if (d.hasil[id] == null) return;
      var L = d.hasil[id], s = stTopik(p, id);
      s.awal = L; s.m = [0.12, 0.38, 0.65, 0.88][L]; s.tk = [1, 1, 2, 3][L];
    });
    dapatLencana(p, 'tes'); p.misi = null; simpan();
    layarHasilTes(p, true);
  }
  // Skor tes awal 0–100 dari tingkat tiap topik (Kuat 3, Cukup 2, Perlu diulang 1, Mulai dari dasar 0).
  var GELAR = [[80, '👑 Juara Arena'], [60, '⚡ Jago'], [40, '🚀 Siap naik level'], [0, '🌱 Petualang baru']];
  function hasilTes(p) {
    var d = p.diag;
    if (!d || d.status !== 'selesai' || !d.hasil) return null;
    var ids = (d.urut || Object.keys(d.hasil)).filter(function (id) { return d.hasil[id] != null && SOAL.byId[id]; });
    if (!ids.length) return null;
    var jawab = d.jawab || [], benar = jawab.filter(function (j) { return j.ok; }).length;
    var jumlah = ids.reduce(function (s, id) { return s + d.hasil[id]; }, 0);
    // topik 1 soal paling tinggi Cukup (2), jadi nilai maksimalnya 2
    var maks = ids.reduce(function (s, id) { return s + (jawab.filter(function (j) { return j.t === id; }).length === 1 ? 2 : 3); }, 0);
    var skor = Math.round(jumlah / maks * 100);
    var topik = ids.map(function (id) {
      return { t: SOAL.byId[id], L: d.hasil[id], tanda: jawab.filter(function (j) { return j.t === id; }).map(function (j) { return j.ok ? '✓' : j.pilih === -1 ? '?' : '✗'; }).join(' ') };
    });
    return { skor: skor, benar: benar, n: jawab.length, tgl: d.selesai, topik: topik,
      gelar: GELAR.filter(function (g) { return skor >= g[0]; })[0][1] };
  }
  function layarHasilTes(p, baru) {
    var r = hasilTes(p); if (!r) return layarBeranda();
    var urut = r.topik.slice().sort(function (a, b) { return b.L - a.L; });
    var kuat = urut.filter(function (x) { return x.L >= 2; }).slice(0, 3);
    var target = urut.slice().reverse().filter(function (x) { return x.L <= 1; }).slice(0, 3);
    var h = (baru ? '' : '<button class="ikon" id="kembali">← Kembali</button><div class="jarak"></div>') +
      '<h1 class="pop">' + (baru ? 'Tes awal selesai!' : 'Hasil tes awal') + '</h1>' +
      '<section class="kartu sorot pop"><div class="skor"><b>' + r.skor + '</b><span>/100</span></div><p class="gelar">' + r.gelar + '</p>' +
      '<div class="statbaris"><div class="stat"><b>' + r.benar + '/' + r.n + '</b><span>soal benar</span></div><div class="stat"><b>' + r.topik.filter(function (x) { return x.L >= 2; }).length + '/' + r.topik.length + '</b><span>topik cukup atau kuat</span></div><div class="stat"><b>' + tglIndo(r.tgl) + '</b><span>tanggal tes</span></div></div></section>';
    if (kuat.length) h += '<section class="kartu"><h2>💪 Kekuatanmu</h2><p>' + kuat.map(function (x) { return '• ' + esc(x.t.nama); }).join('<br>') + '</p></section>';
    if (target.length) h += '<section class="kartu misi"><h2>🎯 Target latihan</h2><p>' + target.map(function (x) { return '• ' + esc(x.t.nama); }).join('<br>') + '</p><p class="kecil">Misi harian akan mulai dari topik ini.</p></section>';
    h += '<div class="kartu"><table><tr><th>Topik</th><th>Jawaban</th><th>Hasil</th></tr>' +
      r.topik.slice().sort(function (a, b) { return a.L - b.L; }).map(function (x) {
        return '<tr><td>' + esc(x.t.nama) + '<br><span class="kecil mut">' + x.t.label + '</span></td><td class="tanda">' + x.tanda + '</td><td><span class="chip c' + x.L + '">' + STATUS[x.L] + '</span></td></tr>';
      }).join('') + '</table><p class="kecil mut">' + (d0satu(p) ? 'Topik materi lama 1 soal, topik lain 2 soal.' : 'Tiap topik ada 2 soal.') + ' ✓ benar, ✗ salah, ? belum tahu. Skor dihitung dari hasil tiap topik: Kuat 3, Cukup 2, Perlu diulang 1, Mulai dari dasar 0' + (d0satu(p) ? ' (topik 1 soal paling tinggi Cukup, dan Cukup di situ sudah nilai penuh)' : '') + '.</p></div>' +
      '<button class="utama lebar" id="ok">' + (baru ? 'Lihat misi hari ini' : 'Kembali ke beranda') + '</button>';
    tampil(h);
    pasang('#ok', 'click', layarBeranda);
    pasang('#kembali', 'click', layarBeranda);
  }

  // ---------- misi harian & soal ulang ----------
  function ulangJatuh(p) { var t = tgl(); return p.ulang.filter(function (u) { return u.due <= t; }); }
  function idBaru(topik, tk) { var list = SOAL.byId[topik].pola[tk - 1]; return SOAL.build(topik, tk, Math.floor(Math.random() * list.length), seed()).id; }
  function misiHariIni(p) {
    var t = tgl();
    if (p.misi && p.misi.tgl === t) return p.misi;
    var urut = lemahUrut(p), ids = [], fokus = [urut[0].t.id, (urut[1] || urut[0]).t.id];
    ulangJatuh(p).slice(0, 2).forEach(function (u) { ids.push(u.id); });
    fokus.forEach(function (id) { var s = stTopik(p, id); for (var i = 0; i < 3; i++) ids.push(idBaru(id, s.tk)); });
    var lain = urut.slice(2, 6);
    while (ids.length < 10) {
      var x = lain.length ? lain[Math.floor(Math.random() * lain.length)] : urut[0];
      ids.push(idBaru(x.t.id, x.s.tk));
    }
    p.misi = { tgl: t, ids: acak(ids), idx: 0, fokus: fokus };
    simpan();
    return p.misi;
  }

  // ---------- sesi latihan ----------
  var S = null; // sesi berjalan
  function mulaiSesi(opt) {
    var p = P();
    S = { jenis: opt.jenis, ids: [], idx: 0, benar: 0, xp: 0, kombo: 0, naik: [] };
    if (opt.jenis === 'misi') { var m = misiHariIni(p); S.ids = m.ids; S.idx = m.idx; }
    else if (opt.jenis === 'ulang') { S.ids = ulangJatuh(p).slice(0, 10).map(function (u) { return u.id; }); }
    else { for (var i = 0; i < 5; i++) S.ids.push(idBaru(opt.topik, opt.tk)); S.topik = opt.topik; }
    if (!S.ids.length || S.idx >= S.ids.length) return layarBeranda();
    soalSesi();
  }
  function soalSesi() {
    var p = P();
    if (S.idx >= S.ids.length) return selesaiSesi();
    var q = SOAL.fromId(S.ids[S.idx]), t0 = Date.now(), pakaiPetunjuk = false, sudah = false;
    var judulSesi = S.jenis === 'misi' ? 'Misi hari ini' : S.jenis === 'ulang' ? 'Ulangi soal salah' : 'Latihan';
    var h = '<div class="atas"><button class="ikon" id="keluar">Keluar</button><span class="bar"><i style="width:' + Math.round(S.idx / S.ids.length * 100) + '%"></i></span><span class="kecil">' + (S.idx + 1) + '/' + S.ids.length + '</span></div>' +
      '<div class="soal"><div class="tag">' + judulSesi + ' · ' + esc(SOAL.byId[q.topic].nama) + ' · tingkat ' + q.tier + (S.kombo >= 2 ? ' · <span class="kombo">kombo ' + S.kombo + '</span>' : '') + '</div>' + q.q + '</div>' +
      '<div class="pilihan">' + q.o.map(function (o, i) { return '<button data-i="' + i + '"><span class="hr">' + huruf(i) + '</span><span>' + o + '</span></button>'; }).join('') + '</div>' +
      '<div id="ptj"><div class="jarak"></div><button class="kedua lebar" id="petunjuk">💡 Minta petunjuk (XP jadi setengah)</button></div><div id="umpan"></div>';
    tampil(h);
    pasang('#keluar', 'click', function () { if (S.jenis === 'misi') { p.misi.idx = S.idx; simpan(); } layarBeranda(); });
    pasang('#petunjuk', 'click', function () { pakaiPetunjuk = true; document.getElementById('ptj').innerHTML = '<div class="petunjuk">💡 ' + q.h + '</div>'; });
    pasang('[data-i]', 'click', function () {
      if (sudah) return; sudah = true;
      var pilih = +this.getAttribute('data-i'), ok = pilih === q.a;
      var bs = $app.querySelectorAll('.pilihan button');
      for (var i = 0; i < bs.length; i++) { bs[i].disabled = true; if (i === q.a) bs[i].classList.add('benar'); else if (i === pilih) bs[i].classList.add('salah'); }
      catatWaktu(p, t0);
      var dapat = catatJawaban(p, q, ok, pakaiPetunjuk, S.jenis === 'ulang' || (S.jenis === 'misi' && adaDiUlang(p, q.id)));
      if (ok) { S.benar++; S.kombo++; } else S.kombo = 0;
      S.xp += dapat.xp; if (dapat.naik) S.naik.push(dapat.naik);
      S.idx++;
      if (S.jenis === 'misi') p.misi.idx = S.idx;
      simpan();
      document.getElementById('ptj').innerHTML = pakaiPetunjuk ? '<div class="petunjuk">💡 ' + q.h + '</div>' : '';
      var u = '<div class="umpan ' + (ok ? 'ok' : 'no') + ' pop">' +
        (ok ? '<h3>Benar! <span class="xp">+' + dapat.xp + ' XP</span>' + (S.kombo >= 3 ? ' <span class="kombo">kombo ' + S.kombo + '!</span>' : '') + '</h3>'
          : '<h3>Belum tepat, tidak apa-apa.</h3><p>Jawaban yang benar: <b>' + huruf(q.a) + '. ' + q.o[q.a] + '</b>. Soal ini akan muncul lagi besok supaya makin paham.</p>') +
        (dapat.naik ? '<p class="kombo">⭐ Tingkat baru terbuka: ' + esc(dapat.naik) + '</p>' : '') +
        '<ol class="langkah" id="lgk"></ol>' +
        '<div class="baris"><button class="kedua lebar" id="lagi">' + (ok ? 'Lihat pembahasan' : 'Lihat langkah penyelesaian') + '</button><button class="utama lebar" id="lanjut">' + (S.idx >= S.ids.length ? 'Selesai' : 'Lanjut') + '</button></div></div>';
      document.getElementById('umpan').innerHTML = u;
      var lk = 0;
      document.getElementById('lagi').addEventListener('click', function () {
        if (lk < q.p.length) { document.getElementById('lgk').insertAdjacentHTML('beforeend', '<li>' + q.p[lk] + '</li>'); lk++; }
        this.textContent = lk < q.p.length ? 'Langkah berikutnya' : 'Semua langkah sudah tampil';
        if (lk >= q.p.length) this.disabled = true;
      });
      document.getElementById('lanjut').addEventListener('click', soalSesi);
      document.getElementById('umpan').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }
  function adaDiUlang(p, id) { return p.ulang.some(function (u) { return u.id === id; }); }

  // perbarui statistik; kembalikan XP dan nama tingkat yang terbuka
  function catatJawaban(p, q, ok, petunjuk, dariUlang) {
    var hi = hariIni(p), s = stTopik(p, q.topic), hasil = { xp: 0, naik: null };
    hi.soal++; p.total.soal++; s.n++;
    s.h[q.tier].push(ok ? 1 : 0); if (s.h[q.tier].length > 10) s.h[q.tier].shift();
    var target = ok ? q.tier / 3 : (q.tier - 1) / 3;
    s.m = Math.max(0.02, Math.min(0.99, s.m + 0.15 * (target - s.m)));
    if (ok) {
      hi.benar++; p.total.benar++; s.ok++;
      var kombo = (S ? S.kombo : 0) + 1;
      hasil.xp = Math.round(10 * q.tier / (petunjuk ? 2 : 1)) + (kombo >= 3 ? 5 : 0);
      if (kombo > p.komboMax) p.komboMax = kombo;
      if (kombo >= 5) dapatLencana(p, 'kombo5');
      if (p.total.benar >= 50) dapatLencana(p, 'benar50');
      if (p.total.benar >= 200) dapatLencana(p, 'benar200');
    } else {
      hasil.xp = 2;
      p.salah.push({ id: q.id, w: Date.now() }); if (p.salah.length > 40) p.salah.shift();
    }
    p.xp += hasil.xp;
    // bintang & buka tingkat: 4 benar dari 5 terakhir
    var last = s.h[q.tier].slice(-5);
    if (!s.b[q.tier - 1] && last.length >= 5 && last.filter(Boolean).length >= 4) {
      s.b[q.tier - 1] = 1;
      if (q.tier === s.tk && s.tk < 3) { s.tk++; hasil.naik = SOAL.byId[q.topic].nama + ' tingkat ' + s.tk; dapatLencana(p, 'naik'); }
      if (s.b[0] && s.b[1] && s.b[2]) dapatLencana(p, 'tuntas');
    }
    // soal ulang: muncul lagi 1 dan 3 hari kemudian sampai benar dua kali berturut-turut
    var u = p.ulang.filter(function (x) { return x.id === q.id; })[0];
    if (!ok) {
      if (u) { u.box = 0; u.due = tambahHari(tgl(), 1); } else p.ulang.push({ id: q.id, box: 0, due: tambahHari(tgl(), 1) });
    } else if (u && dariUlang) {
      u.box++;
      if (u.box >= 2) p.ulang = p.ulang.filter(function (x) { return x !== u; });
      else u.due = tambahHari(tgl(), 3);
    }
    return hasil;
  }
  function catatWaktu(p, t0) { var hi = hariIni(p); hi.detik += Math.min(180, Math.round((Date.now() - t0) / 1000)); }

  function selesaiSesi() {
    var p = P(), bonus = 0;
    if (S.jenis === 'misi' && p.misi && p.misi.idx >= p.misi.ids.length && !hariIni(p).misi) {
      hariIni(p).misi = true; p.nMisi++; bonus = 50; p.xp += 50;
      dapatLencana(p, 'misi1'); if (p.nMisi >= 5) dapatLencana(p, 'misi5');
    }
    simpan();
    var L = level(p.xp), Lawal = level(p.xp - S.xp - bonus);
    var h = '<h1 class="pop">' + (S.benar === S.ids.length ? 'Sempurna!' : S.benar >= S.ids.length / 2 ? 'Mantap!' : 'Bagus, terus berlatih!') + '</h1>' +
      '<div class="kartu"><div class="statbaris"><div class="stat"><b>' + S.benar + '/' + S.ids.length + '</b><span>benar</span></div><div class="stat"><b class="xp">+' + (S.xp + bonus) + '</b><span>XP' + (bonus ? ' (bonus misi 50)' : '') + '</span></div><div class="stat"><b>' + L + '</b><span>level</span></div></div></div>' +
      (L > Lawal ? '<div class="kartu sorot pop"><h2>Naik ke Level ' + L + '!</h2><p>Gelar baru: ' + judul(L) + '</p></div>' : '') +
      S.naik.map(function (n) { return '<p class="kombo">⭐ Tingkat baru terbuka: ' + esc(n) + '</p>'; }).join('') +
      (S.benar < S.ids.length ? '<p class="mut">Soal yang salah akan muncul lagi besok di "Ulangi soal salah".</p>' : '') +
      '<button class="utama lebar" id="ok">Kembali ke beranda</button>';
    tampil(h);
    pasang('#ok', 'click', layarBeranda);
  }

  // ---------- tantangan 60 detik ----------
  function mulaiKilat() {
    var p = P(), tops = topikSaya(p), benar = 0, salah = 0, habis = Date.now() + 60000, q, kunci = false, timer;
    hariIni(p);
    function soalBaru() {
      var t = tops[Math.floor(Math.random() * tops.length)], s = stTopik(p, t.id);
      q = SOAL.fromId(idBaru(t.id, Math.min(s.tk, 2) === 2 && Math.random() < 0.3 ? 2 : 1));
      kunci = false;
      document.getElementById('kq').innerHTML = '<div class="soal"><div class="tag">' + esc(t.nama) + '</div>' + q.q + '</div><div class="pilihan">' +
        q.o.map(function (o, i) { return '<button data-i="' + i + '"><span class="hr">' + huruf(i) + '</span><span>' + o + '</span></button>'; }).join('') + '</div>';
      pasang('#kq [data-i]', 'click', function () {
        if (kunci) return; kunci = true;
        var pilih = +this.getAttribute('data-i'), ok = pilih === q.a, bs = $app.querySelectorAll('#kq .pilihan button');
        for (var i = 0; i < bs.length; i++) { if (i === q.a) bs[i].classList.add('benar'); else if (i === pilih) bs[i].classList.add('salah'); }
        if (ok) benar++; else salah++;
        var hi = hariIni(p); hi.soal++; p.total.soal++; if (ok) { hi.benar++; p.total.benar++; p.xp += 5; }
        document.getElementById('skor').textContent = benar + ' benar';
        setTimeout(function () { if (Date.now() < habis) soalBaru(); }, ok ? 250 : 900);
      });
    }
    tampil('<div class="atas"><button class="ikon" id="stop">Berhenti</button><span class="jam" id="jam">60</span><span class="kecil" id="skor">0 benar</span></div><div id="kq"></div>');
    pasang('#stop', 'click', function () { clearInterval(timer); simpan(); layarBeranda(); });
    soalBaru();
    timer = setInterval(function () {
      var sisa = Math.max(0, Math.ceil((habis - Date.now()) / 1000));
      var el = document.getElementById('jam'); if (!el) return clearInterval(timer);
      el.textContent = sisa;
      if (sisa <= 0) {
        clearInterval(timer);
        var hi = hariIni(p); hi.detik += 60;
        var rekor = benar > p.rekor60; if (rekor) p.rekor60 = benar;
        if (benar >= 10) dapatLencana(p, 'kilat10');
        simpan();
        tampil('<h1 class="pop">Waktu habis!</h1><div class="kartu"><div class="statbaris"><div class="stat"><b>' + benar + '</b><span>benar</span></div><div class="stat"><b>' + salah + '</b><span>salah</span></div><div class="stat"><b>' + p.rekor60 + '</b><span>rekor</span></div></div></div>' +
          (rekor ? '<div class="kartu sorot pop"><h2>Rekor baru!</h2></div>' : '<p class="mut">Rekormu ' + p.rekor60 + '. Coba kalahkan!</p>') +
          '<div class="baris"><button class="utama lebar" id="lagi">Main lagi</button><button class="kedua lebar" id="ok">Beranda</button></div>');
        pasang('#lagi', 'click', mulaiKilat); pasang('#ok', 'click', layarBeranda);
      }
    }, 250);
  }

  // ---------- laporan ----------
  function ringkas(p) {
    var hariAktif = Object.keys(p.harian).filter(function (k) { return p.harian[k].soal > 0; }).sort();
    var menit = Math.round(hariAktif.reduce(function (s, k) { return s + p.harian[k].detik; }, 0) / 60);
    return { hariAktif: hariAktif, menit: menit, akhir: hariAktif[hariAktif.length - 1] || null };
  }
  function teksLaporan(p) {
    var r = ringkas(p), L = [];
    L.push('Laporan Arena Matematika: ' + p.nama + ' (kelas ' + p.kelas + ' ' + jenjang(p.kelas) + ')');
    L.push('Dibuat ' + tglIndo(tgl()) + '. Level ' + level(p.xp) + ', ' + p.xp + ' XP.');
    L.push('Hari aktif: ' + r.hariAktif.length + ' hari (rentetan sekarang ' + apiSekarang(p) + '). Total waktu ' + r.menit + ' menit.');
    L.push('Soal dikerjakan: ' + p.total.soal + ', benar ' + p.total.benar + (p.total.soal ? ' (' + Math.round(p.total.benar / p.total.soal * 100) + '%)' : '') + '. Misi selesai: ' + p.nMisi + '. Rekor 60 detik: ' + p.rekor60 + '.');
    if (p.diag.status === 'selesai') {
      L.push('');
      var ht = hasilTes(p);
      if (ht) L.push('Tes awal ' + tglIndo(ht.tgl) + ': skor ' + ht.skor + '/100 (' + ht.gelar.replace(/^\S+ /, '') + '), benar ' + ht.benar + ' dari ' + ht.n + ' soal.');
      L.push('Hasil awal tiap topik dan penguasaan sekarang:');
      lemahUrut(p).forEach(function (x) {
        L.push('- ' + x.t.nama + ': awal ' + (x.s.awal != null ? STATUS[x.s.awal] : '-') + ', sekarang ' + Math.round(x.s.m * 100) + '%, ' + x.s.b.filter(Boolean).length + ' bintang, ' + x.s.ok + '/' + x.s.n + ' benar');
      });
    } else L.push('Tes awal: ' + (p.diag.status === 'jalan' ? 'sedang dikerjakan (' + p.diag.jawab.length + ' soal)' : 'belum dimulai') + '.');
    L.push('');
    L.push('Aktivitas 14 hari terakhir:');
    for (var i = 13; i >= 0; i--) {
      var t = tambahHari(tgl(), -i), hh = p.harian[t];
      if (hh && hh.soal) L.push('- ' + tglIndo(t) + ': ' + Math.round(hh.detik / 60) + ' menit, ' + hh.soal + ' soal, ' + hh.benar + ' benar' + (hh.misi ? ', misi selesai' : ''));
    }
    return L.join('\n');
  }
  function kirimLaporan(p) {
    var teks = teksLaporan(p);
    if (navigator.share) { navigator.share({ title: 'Laporan ' + p.nama, text: teks }).catch(function () {}); return; }
    location.href = 'https://wa.me/?text=' + encodeURIComponent(teks);
  }

  // ---------- pendamping (akun email, seperti aplikasi olimpiade) ----------
  function ortuMasuk() { var u = awanAda() && AWAN.user(); return !!(u && !u.anon); }
  function layarMasukOrtu() {
    if (ortuMasuk() && DB.fam) return layarPendamping();
    var h = '<button class="ikon" id="kembali">← Kembali</button><div class="jarak"></div><h1>Pendamping</h1>' +
      '<div class="kartu"><p class="kecil">Pakai email dan password yang sama dengan aplikasi latihan olimpiade. Data Arena tersimpan terpisah dari data olimpiade.</p>' +
      (ortuMasuk() ? '<p>Sudah masuk sebagai ' + esc(AWAN.user().email || '') + '.</p>' :
        '<label for="email">Email</label><input id="email" type="text" inputmode="email" autocomplete="username" autocapitalize="none">' +
        '<label for="pw">Password</label><input id="pw" type="password" autocomplete="current-password">') +
      (DB.fam ? '' : '<label for="kode">Kode keluarga Arena</label><input id="kode" type="text" autocomplete="off" autocapitalize="none" placeholder="Minimal 6 karakter, sulit ditebak">' +
        '<p class="kecil mut">Kode baru otomatis dibuat sebagai keluarga baru. Contoh kode: tiga kata dan angka, seperti mangga-biru-pintu-48. Jangan pakai kode yang sama dengan aplikasi olimpiade.</p>') +
      '<div class="jarak"></div><button class="utama lebar" id="masuk">Masuk</button>' +
      (ortuMasuk() ? '' : '<div class="jarak"></div><button class="kedua lebar kecil" id="daftar">Belum punya akun? Buat akun pendamping</button>') + '</div>';
    tampil(h);
    pasang('#kembali', 'click', function () { P() ? layarBeranda() : (DB.profil.length || DB.fam || DB.lokal) ? layarPilihProfil() : layarSetup(); });
    function jalan(daftar) {
      var tombol = document.getElementById('masuk');
      var email = document.getElementById('email'), pw = document.getElementById('pw'), kodeEl = document.getElementById('kode');
      var kode = kodeEl ? kodeEl.value.trim() : '';
      if (kodeEl && kode.length < 6) return toast('Kode keluarga minimal 6 karakter');
      tombol.disabled = true; tombol.textContent = 'Menghubungkan…';
      tungguAwan(function (ada) {
        if (!ada) { toast('Butuh internet untuk masuk'); tombol.disabled = false; tombol.textContent = 'Masuk'; return; }
        var langkah = ortuMasuk() ? Promise.resolve() : AWAN.ready().then(function () { return (daftar ? AWAN.daftarOrtu : AWAN.masukOrtu)(email.value.trim(), pw.value); });
        langkah.then(function () {
          if (DB.fam) { pantauUlang(); return true; }
          return sambungKeluarga(kode, true);
        }).then(function (ok) {
          if (ok) { DB.lokal = false; simpanLokal(); layarPendamping(); }
          else { tombol.disabled = false; tombol.textContent = 'Masuk'; }
        }).catch(function (e) {
          var c = String(e && (e.code || e.message));
          toast(/invalid|wrong|not-found|user/i.test(c) ? 'Email atau password salah' : /email-already/i.test(c) ? 'Email sudah terdaftar, pakai Masuk' : /weak/i.test(c) ? 'Password minimal 6 karakter' : 'Gagal masuk. Cek internet lalu coba lagi.');
          tombol.disabled = false; tombol.textContent = 'Masuk';
        });
      }, 10000);
    }
    pasang('#masuk', 'click', function () { jalan(false); });
    pasang('#daftar', 'click', function () { jalan(true); });
  }
  // setelah ganti akun, pantau ulang dengan akun baru
  function pantauUlang() { if (typeof pantauOff === 'function') pantauOff(); pantauOff = null; mulaiPantau(); }

  function statusHari(p) {
    var t = tgl(), hi = p.harian[t], akhir = ringkas(p).akhir;
    if (hi && hi.soal) return { ok: true, teks: 'Sudah latihan hari ini: ' + Math.round(hi.detik / 60) + ' menit, ' + hi.soal + ' soal' + (hi.misi ? ', misi selesai' : '') };
    if (!akhir) return { ok: false, teks: 'Belum pernah latihan' };
    var d = selisihHari(akhir, t);
    return { ok: false, teks: 'Belum latihan hari ini' + (d === 1 ? ' (terakhir kemarin)' : ' (terakhir ' + d + ' hari lalu, ' + tglIndo(akhir) + ')') };
  }
  function teksPengingat(p) {
    var hi = p.harian[tgl()];
    if (p.diag.status !== 'selesai' || kurangTes(p).length) return 'Halo ' + p.nama + ', jangan lupa lanjutkan tes awal di Arena Matematika ya. Boleh dicicil sedikit-sedikit.';
    if (hi && hi.soal && !hi.misi) return 'Halo ' + p.nama + ', misi Arena Matematika hari ini tinggal sedikit lagi. Ayo selesaikan!';
    return 'Halo ' + p.nama + ', jangan lupa misi Arena Matematika hari ini ya. Cuma 10 soal, sekitar 10 menit.';
  }

  function layarPendamping() {
    if (!ortuMasuk()) return layarMasukOrtu();
    var u = AWAN.user();
    var urut = DB.profil.filter(function (p) { return p.awan; }).sort(function (a, b) { return statusHari(a).ok - statusHari(b).ok; });
    var belum = urut.filter(function (p) { return !statusHari(p).ok; }).length;
    var h = '<div class="kepala"><span class="nama"><b>Ruang pendamping</b><span class="mut kecil">' + esc(u.email || '') + '</span></span><button class="ikon" id="keluar">Tutup</button></div>';
    h += '<p class="kecil mut">' + (sinyal === 'offline' ? 'Belum tersambung ke server; data mungkin belum terbaru.' : 'Data terbaru dari HP anak-anak muncul otomatis.') + '</p>';
    if (!urut.length) h += '<div class="kartu"><p>Belum ada profil anak. Di HP anak, buka aplikasi ini, masukkan kode keluarga Arena, lalu buat profil dengan nama dan kelas.</p></div>';
    else h += '<div class="kartu ' + (belum ? 'sorot' : 'misi') + '"><h2>' + (belum ? belum + ' dari ' + urut.length + ' anak belum latihan hari ini' : 'Semua anak sudah latihan hari ini') + '</h2><p class="kecil">' + tglIndo(tgl()) + '</p></div>';
    urut.forEach(function (p) {
      var r = ringkas(p), st = statusHari(p);
      h += '<section class="kartu"><div class="kepala"><span class="ava" style="background:' + p.warna + '">' + esc(p.nama.charAt(0).toUpperCase()) + '</span><span class="nama"><b>' + esc(p.nama) + '</b><span class="mut kecil">Kelas ' + p.kelas + ' ' + jenjang(p.kelas) + ' · Level ' + level(p.xp) + ' · 🔥 ' + apiSekarang(p) + ' hari</span></span></div>' +
        '<p style="font-weight:700;color:' + (st.ok ? 'var(--hijau)' : 'var(--oranye)') + '">' + (st.ok ? '✓ ' : '! ') + esc(st.teks) + '</p>' +
        (st.ok ? '' : '<button class="utama lebar" data-ingat="' + p.id + '">Ingatkan lewat WhatsApp</button><div class="jarak"></div>') +
        '<div class="statbaris"><div class="stat"><b>' + r.hariAktif.length + '</b><span>hari aktif</span></div><div class="stat"><b>' + r.menit + '</b><span>menit total</span></div><div class="stat"><b>' + (p.total.soal ? Math.round(p.total.benar / p.total.soal * 100) : 0) + '%</b><span>benar dari ' + p.total.soal + ' soal</span></div></div>';
      var maks = 1, hs = [];
      for (var i = 13; i >= 0; i--) { var t = tambahHari(tgl(), -i), m = p.harian[t] ? Math.round(p.harian[t].detik / 60) : 0; hs.push([t, m]); if (m > maks) maks = m; }
      h += '<p class="kecil mut" style="margin-top:12px">Menit belajar per hari (14 hari)</p><div class="hari">' + hs.map(function (x) { return '<i style="height:' + Math.round(x[1] / maks * 100) + '%" title="' + x[1] + ' menit"></i>'; }).join('') + '</div>' +
        '<div class="hariL">' + hs.map(function (x) { return '<span>' + +x[0].slice(8) + '</span>'; }).join('') + '</div>';
      var ht = hasilTes(p);
      if (ht) {
        var tanda = {}; ht.topik.forEach(function (x) { tanda[x.t.id] = x.tanda; });
        h += '<p style="margin-top:12px"><b>Tes awal ' + tglIndo(ht.tgl) + ': skor ' + ht.skor + '/100</b> · benar ' + ht.benar + ' dari ' + ht.n + ' soal · ' + ht.gelar + '</p>' +
          '<details><summary>Rincian tes awal dan penguasaan sekarang</summary><table><tr><th>Topik</th><th>Tes awal</th><th>Sekarang</th></tr>' +
          lemahUrut(p).map(function (x) { var k = kelasM(x.s.m); return '<tr><td>' + esc(x.t.nama) + '</td><td>' + (x.s.awal != null ? '<span class="chip c' + x.s.awal + '">' + STATUS[x.s.awal] + '</span><br><span class="kecil tanda">' + (tanda[x.t.id] || '') + '</span>' : '-') + '</td><td><span class="chip c' + k + '">' + Math.round(x.s.m * 100) + '%</span> ' + bintang(x.s.b) + '</td></tr>'; }).join('') +
          '</table><p class="kecil mut">✓ benar, ✗ salah, ? belum tahu (' + (d0satu(p) ? '1 soal untuk materi lama, 2 soal untuk topik lain' : '2 soal per topik') + ').</p></details>';
        var kr = kurangTes(p).length;
        if (kr) h += '<p class="kecil" style="color:var(--oranye)">Tes tambahan untuk ' + kr + ' topik baru belum dikerjakan (' + jumlahSoal(kurangTes(p).map(function (t) { return t.id; }), SOAL.satuSoal(p.kelas)) + ' soal).</p>';
      } else h += '<p class="kecil" style="margin-top:10px">' + (p.diag.mulaiI ? 'Tes tambahan' : 'Tes awal') + ': ' + (p.diag.status === 'jalan' ? 'sedang dikerjakan, ' + (p.diag.jawab.length - (p.diag.mulaiJ || 0)) + ' dari ' + totalTes(p.diag, SOAL.satuSoal(p.kelas)) + ' soal' : 'belum dimulai') + '.</p>';
      var sl = p.salah.slice(-8).reverse();
      if (sl.length) {
        h += '<details><summary>Soal yang terakhir salah (' + sl.length + ')</summary><ol class="langkah">' + sl.map(function (x) {
          var q = SOAL.fromId(x.id); return '<li class="kecil">' + q.q + '<br><span class="mut">Kunci: ' + q.o[q.a] + ' · ' + esc(SOAL.byId[q.topic].nama) + ', tingkat ' + q.tier + '</span></li>';
        }).join('') + '</ol></details>';
      }
      h += '<details><summary>Laporan dan pengaturan</summary><div class="jarak"></div><div class="baris">' +
        '<button class="kedua lebar" data-salin="' + p.id + '">Salin laporan</button><button class="kedua lebar" data-kelas="' + p.id + '">Ubah kelas</button>' +
        '<button class="kedua lebar" data-ulangtes="' + p.id + '">Ulang tes awal</button><button class="bahaya lebar" data-hapus="' + p.id + '">Hapus profil</button></div></details></section>';
    });
    var lokal = DB.profil.filter(function (p) { return !p.awan; });
    if (lokal.length) {
      h += '<section class="kartu"><h2>Profil di HP ini yang belum terkirim (' + lokal.length + ')</h2><p class="kecil">Profil ini hanya ada di HP ini, jadi belum masuk data keluarga. Kirim profil anak supaya muncul di atas. Profil percobaan tidak perlu dikirim.</p>' +
        lokal.map(function (p) { return '<div class="kepala" style="margin-top:8px"><span class="ava" style="background:' + p.warna + '">' + esc(p.nama.charAt(0).toUpperCase()) + '</span><span class="nama"><b>' + esc(p.nama) + '</b><span class="mut kecil">Kelas ' + p.kelas + ' ' + jenjang(p.kelas) + '</span></span><button class="ikon" data-kirim="' + p.id + '">Kirim</button></div>'; }).join('') + '</section>';
    }
    h += '<button class="kedua lebar" id="logout">Keluar dari akun pendamping</button>';
    tampil(h, layarPendamping);
    pasang('#keluar', 'click', function () { P() ? layarBeranda() : layarPilihProfil(); });
    pasang('#logout', 'click', function () { AWAN.keluar().then(function () { pantauUlang(); P() ? layarBeranda() : layarPilihProfil(); }); });
    pasang('[data-ingat]', 'click', function () { var p = cari(this.getAttribute('data-ingat')); location.href = 'https://wa.me/?text=' + encodeURIComponent(teksPengingat(p)); });
    pasang('[data-kirim]', 'click', function () { this.disabled = true; this.textContent = 'Mengirim…'; kirimSekarang(cari(this.getAttribute('data-kirim'))); });
    pasang('[data-salin]', 'click', function () { salin(teksLaporan(cari(this.getAttribute('data-salin')))); });
    pasang('[data-kelas]', 'click', function () {
      var p = cari(this.getAttribute('data-kelas')), k = prompt('Kelas ' + p.nama + ' sekarang (4–12)?', p.kelas);
      if (k && /^([4-9]|10|11|12)$/.test(k.trim())) {
        var baru = +k.trim();
        // pindah jenjang (SD ke SMP/SMA atau sebaliknya) memakai topik lain, jadi tes awal diulang
        if ((baru <= 6) !== (p.kelas <= 6)) p.diag = { status: 'belum' };
        p.kelas = baru; p.misi = null; simpan(p); toast('Kelas diubah'); layarPendamping();
      }
    });
    pasang('[data-ulangtes]', 'click', function () {
      var p = cari(this.getAttribute('data-ulangtes'));
      if (!confirm('Ulang tes awal untuk ' + p.nama + '? Hasil tes lama diganti, tetapi XP dan riwayat latihan tetap.')) return;
      p.diag = { status: 'belum' }; p.misi = null; simpan(p); toast('Tes awal bisa dikerjakan lagi'); layarPendamping();
    });
    pasang('[data-hapus]', 'click', function () {
      var p = cari(this.getAttribute('data-hapus'));
      if (!confirm('Hapus profil ' + p.nama + ' dan semua datanya? Ini tidak bisa dibatalkan.')) return;
      AWAN.hapusAnak(DB.fam, p.id).then(function () {
        DB.profil = DB.profil.filter(function (x) { return x !== p; }); if (DB.aktif === p.id) DB.aktif = null; simpanLokal(); layarPendamping();
      }).catch(function () { toast('Gagal menghapus. Hanya akun pembuat keluarga yang bisa menghapus.'); });
    });
  }
  function salin(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { toast('Tersalin'); }, function () { toast('Gagal menyalin, salin manual ya'); });
    else toast('Salin manual ya');
  }

  // ---------- mulai ----------
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
  mulai();
})();
