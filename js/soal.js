/* Pembuat soal berparameter.
   Setiap soal dibuat dari pola + angka acak (seed), dan kuncinya dihitung oleh kode,
   jadi soal bisa dibuat ulang persis dari (topik, tingkat, pola, seed). */
var SOAL = (function () {
  'use strict';

  // ---------- alat bantu ----------
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function ri(r, a, b) { return a + Math.floor(r() * (b - a + 1)); }
  function pick(r, arr) { return arr[Math.floor(r() * arr.length)]; }
  function nz(r, a, b) { var x; do { x = ri(r, a, b); } while (x === 0); return x; }
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a || 1; }
  function lcm(a, b) { return Math.abs(a * b) / gcd(a, b); }
  function rd(x) { return Math.round(x * 1000) / 1000; }

  // angka: tanda minus asli, koma desimal
  function num(x) {
    if (typeof x === 'string') return x;
    var v = rd(x);
    if (Math.abs(v) >= 1000 && v % 1 === 0) return rib(v); // 1500 → 1.500
    var s = String(v).replace('.', ',');
    return s.charAt(0) === '-' ? '−' + s.slice(1) : s;
  }
  // angka dengan titik ribuan
  function rib(x) {
    var neg = x < 0, s = String(Math.round(Math.abs(x))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (neg ? '−' : '') + s;
  }
  function rp(x) { return 'Rp' + rib(x); }
  function pb(x) { return x < 0 ? '(' + num(x) + ')' : num(x); } // bilangan negatif dalam kurung
  function deg(x) { return num(x) + '°'; }
  function u2(x, u) { return num(x) + ' ' + u + '<sup>2</sup>'; }
  function u3(x, u) { return num(x) + ' ' + u + '<sup>3</sup>'; }
  function pw(b, e) { return (typeof b === 'number' && b < 0 ? '(' + num(b) + ')' : b) + '<sup>' + num(e) + '</sup>'; }
  function rt(k, m) { // k√m
    if (m === 1) return num(k);
    return (k === 1 ? '' : k === -1 ? '−' : num(k)) + '√' + m;
  }
  // pecahan disederhanakan
  function fr(n, d) {
    if (d < 0) { n = -n; d = -d; }
    var g = gcd(n, d); n /= g; d /= g;
    if (d === 1) return num(n);
    return (n < 0 ? '−' : '') + '<span class="fr"><span>' + Math.abs(n) + '</span><span>' + d + '</span></span>';
  }
  // pecahan apa adanya (tidak disederhanakan)
  function frr(n, d) { return '<span class="fr"><span>' + n + '</span><span>' + d + '</span></span>'; }
  // pecahan dengan pembilang berupa teks (mis. x − 3 atau 2√3)
  function frs(top, d) {
    var neg = d < 0; d = Math.abs(d);
    if (d === 1) return (neg ? '−(' + top + ')' : top);
    return (neg ? '−' : '') + '<span class="fr"><span>' + top + '</span><span>' + d + '</span></span>';
  }
  // suku-suku: [[koef, 'x²'], [koef, 'x'], [koef, '']]
  function poly(terms) {
    var s = '';
    terms.forEach(function (t) {
      var c = t[0], v = t[1];
      if (c === 0) return;
      var a = Math.abs(c), cs = (a === 1 && v) ? '' : num(a);
      if (s === '') s = (c < 0 ? '−' : '') + cs + v;
      else s += (c < 0 ? ' − ' : ' + ') + cs + v;
    });
    return s || '0';
  }
  function lin(a, b, v) { return poly([[a, v || 'x'], [b, '']]); }
  function sq(v) { return v + '<sup>2</sup>'; }
  function lg(a, b) { return (a === 10 ? '' : '<sup>' + a + '</sup>') + 'log ' + b; }

  function shuffle(r, arr) {
    for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
    return arr;
  }

  // Q: soal pilihan ganda dari jawaban teks
  function Q(q, ans, wrong, fill, h, p) { return { q: q, a: ans, w: wrong, fill: fill, h: h, p: p }; }
  // N: soal pilihan ganda dari jawaban angka; fmt mengubah angka jadi teks
  function N(q, ans, wrong, h, p, fmt, step) {
    fmt = fmt || num;
    if (!step) step = Math.abs(ans) >= 1000 ? Math.pow(10, Math.floor(Math.log10(Math.abs(ans))) - 1) : Math.abs(ans) >= 100 ? 10 : (ans % 1 ? 0.5 : 1);
    return {
      q: q, a: fmt(ans),
      w: wrong.filter(function (x) { return typeof x === 'string' || isFinite(x); }).map(function (x) { return typeof x === 'string' ? x : fmt(rd(x)); }),
      fill: function (k) { return fmt(rd(ans + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * step)); },
      h: h, p: p
    };
  }
  function F(q, n, d, wrong, h, p) { // jawaban pecahan; wrong: [[n,d],...]
    return {
      q: q, a: fr(n, d), w: wrong.map(function (x) { return x[1] === 0 ? null : fr(x[0], x[1]); }),
      fill: function (k) { return fr(n + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (d > 0 ? 1 : -1), d); }, h: h, p: p
    };
  }

  // ---------- topik dan pola soal ----------
  // at: kapan materi diajarkan (7 = kelas 7 semester 1, 7.5 = kelas 7 semester 2)
  var T = [];

  // ===== 1. Bilangan bulat dan pecahan =====
  T.push({
    id: 'hitung', nama: 'Bilangan bulat dan pecahan', at: 7, label: 'SMP kelas 7',
    pola: [
      [ // tingkat 1
        function (r) {
          var a = nz(r, -20, 20), b = nz(r, -20, 20), op = pick(r, ['+', '−', '×']);
          var ans, w, h, step;
          if (op === '+') { ans = a + b; w = [a - b, -(a + b), Math.abs(a) + Math.abs(b)]; h = 'Menambah bilangan negatif sama dengan mengurangi.'; step = num(a) + ' + ' + pb(b) + ' = ' + num(ans) + '.'; }
          else if (op === '−') { ans = a - b; w = [a + b, b - a, -(a + b)]; h = 'Mengurangi bilangan negatif sama dengan menambah bilangan positifnya.'; step = (b < 0 ? num(a) + ' − ' + pb(b) + ' = ' + num(a) + ' + ' + num(-b) : num(a) + ' − ' + num(b)) + ' = ' + num(ans) + '.'; }
          else { ans = a * b; w = [-a * b, a + b, Math.abs(a * b) === ans ? -ans : Math.abs(a * b)]; h = 'Tanda sama hasilnya positif, tanda berbeda hasilnya negatif.'; step = num(a) + ' × ' + pb(b) + ' = ' + num(ans); }
          return N(num(a) + ' ' + op + ' ' + pb(b) + ' = …', ans, w, h, [step]);
        },
        function (r) {
          var n = pick(r, [5, 7, 8, 9, 11, 12]), p = ri(r, 1, n - 1), q = ri(r, 1, n - 1);
          return F('Hasil dari ' + frr(p, n) + ' + ' + frr(q, n) + ' = …',
            p + q, n, [[p + q, 2 * n], [p * q, n], [Math.abs(p - q) || p + q + 1, n]],
            'Kalau penyebutnya sudah sama, cukup jumlahkan pembilangnya.',
            ['Penyebut sama (' + n + '), jadi pembilang dijumlahkan: ' + p + ' + ' + q + ' = ' + (p + q) + '.', 'Hasil: ' + fr(p + q, n) + (gcd(p + q, n) > 1 ? ' (sudah disederhanakan)' : '') + '.']);
        },
        function (r) {
          var a = ri(r, 2, 20), b = ri(r, 2, 9), c = ri(r, 2, 9), s = pick(r, [1, -1]);
          var ans = a + s * b * c;
          return N(a + (s > 0 ? ' + ' : ' − ') + b + ' × ' + c + ' = …', ans, [(a + s * b) * c, a + s * (b + c), a * b + s * c],
            'Kerjakan perkalian dulu, baru penjumlahan atau pengurangan.',
            [b + ' × ' + c + ' = ' + b * c, a + (s > 0 ? ' + ' : ' − ') + b * c + ' = ' + num(ans)]);
        }
      ],
      [ // tingkat 2
        function (r) {
          var ds = [2, 3, 4, 5, 6, 8, 10], b = pick(r, ds), d; do { d = pick(r, ds); } while (d === b);
          var a = ri(r, 1, b - 1), c = ri(r, 1, d - 1), s = pick(r, [1, -1]);
          var L = lcm(b, d), n = a * (L / b) + s * c * (L / d);
          var op = s > 0 ? ' + ' : ' − ';
          return F(fr(a, b) + op + '<span class="fr"><span>' + c + '</span><span>' + d + '</span></span> = …', n, L,
            [[a + s * c, b + d], [s > 0 ? a * c : a * d - c * b, s > 0 ? b * d : b + d], [n, b + d]],
            'Samakan dulu penyebutnya dengan KPK dari ' + b + ' dan ' + d + '.',
            ['KPK(' + b + ', ' + d + ') = ' + L + '.',
              fr(a, b) + ' = <span class="fr"><span>' + a * (L / b) + '</span><span>' + L + '</span></span> dan <span class="fr"><span>' + c + '</span><span>' + d + '</span></span> = <span class="fr"><span>' + c * (L / d) + '</span><span>' + L + '</span></span>.',
              'Pembilang: ' + a * (L / b) + op + c * (L / d) + ' = ' + num(n) + ', jadi hasilnya ' + fr(n, L) + '.']);
        },
        function (r) {
          var v = pick(r, ['kali', 'tambah']);
          if (v === 'kali') {
            var a = pick(r, [0.2, 0.25, 0.4, 0.5, 0.75, 1.5, 2.5, 1.2]), b = ri(r, 2, 12) * (a === 0.25 || a === 0.75 ? 4 : a === 0.2 || a === 0.4 || a === 1.2 ? 5 : 2);
            var ans = rd(a * b);
            return N(num(a) + ' × ' + b + ' = …', ans, [ans * 10, ans / 10, rd(a + b)],
              'Kalikan seperti bilangan bulat, lalu letakkan koma sesuai banyak angka di belakang koma.',
              [num(a) + ' × ' + b + ' = ' + num(ans)]);
          }
          var x = ri(r, 1, 30) / 4, y = ri(r, 1, 20) / 2, s = rd(x + y);
          return N(num(x) + ' + ' + num(y) + ' = …', s, [rd(s + 0.9), rd(Math.floor(x) + Math.floor(y) + (x % 1 + y % 1) / 10), rd(s - 1)],
            'Jajarkan koma: satuan dengan satuan, persepuluhan dengan persepuluhan.',
            [num(x) + ' + ' + num(y) + ' = ' + num(s)], null, 0.25);
        },
        function (r) {
          var a = ri(r, 2, 9), b = ri(r, 2, 9), d = ri(r, 2, 6), k = nz(r, -8, 8), c = d * k;
          // (−a) × b − c ÷ (−d)
          var ans = -a * b - (c / -d);
          return N('(−' + a + ') × ' + b + ' − ' + pb(c) + ' ÷ (−' + d + ') = …', ans, [-a * b + (c / -d), a * b - (c / -d), (-a * b - c) / -d],
            'Kerjakan perkalian dan pembagian dulu, lalu perhatikan tanda.',
            ['(−' + a + ') × ' + b + ' = ' + num(-a * b), pb(c) + ' ÷ (−' + d + ') = ' + num(c / -d), num(-a * b) + ' − ' + pb(c / -d) + ' = ' + num(ans)]);
        }
      ],
      [ // tingkat 3
        function (r) {
          var b = pick(r, [2, 3, 4, 5]), d; do { d = pick(r, [2, 3, 4, 6]); } while (d === b);
          var a = ri(r, 1, b - 1), c = ri(r, 1, d - 1), e = ri(r, 1, 5), f = pick(r, [2, 3, 5, 7]);
          var n1 = a * d + c * b, d1 = b * d;
          return F('(' + fr(a, b) + ' + ' + fr(c, d) + ') × ' + fr(e, f) + ' = …', n1 * e, d1 * f,
            [[a * d * f + c * e * b, b * d * f], [(a + c) * e, (b + d) * f], [n1 * f, d1 * e]],
            'Kerjakan isi kurung dulu, lalu kalikan pembilang dengan pembilang dan penyebut dengan penyebut.',
            ['Isi kurung: ' + fr(a, b) + ' + ' + fr(c, d) + ' = ' + fr(n1, d1) + '.', fr(n1, d1) + ' × ' + fr(e, f) + ' = ' + fr(n1 * e, d1 * f) + '.']);
        },
        function (r) {
          var t0 = nz(r, -10, 10), a = ri(r, 3, 15), b = ri(r, 5, 20);
          var ans = t0 + a - b;
          return N('Suhu di puncak gunung pada pagi hari ' + num(t0) + ' °C. Siang hari suhu naik ' + a + ' °C, lalu malam hari turun ' + b + ' °C dari suhu siang. Berapa suhu malam hari?',
            ans, [t0 - a + b, t0 + a + b, -ans], 'Naik berarti ditambah, turun berarti dikurangi.',
            ['Siang: ' + num(t0) + ' + ' + a + ' = ' + num(t0 + a) + ' °C.', 'Malam: ' + num(t0 + a) + ' − ' + b + ' = ' + num(ans) + ' °C.'],
            function (x) { return num(x) + ' °C'; });
        },
        function (r) {
          var b = pick(r, [3, 4, 5]), a = ri(r, 1, b - 1), c = pick(r, [2, 3, 4]), k = ri(r, 1, 4);
          var U = b * c * k * 10000, s1 = U * (b - a) / b, j = s1 / c, s = s1 - j;
          return N('Uang saku Rani ' + rp(U) + '. Sebanyak ' + fr(a, b) + ' bagian dipakai untuk membeli buku, lalu ' + fr(1, c) + ' dari sisanya dipakai untuk jajan. Berapa sisa uangnya?',
            s, [U - U * a / b - U / c, j, s1], 'Hitung sisa setelah beli buku dulu, baru hitung bagian untuk jajan dari sisa itu.',
            ['Buku: ' + fr(a, b) + ' × ' + rp(U) + ' = ' + rp(U * a / b) + ', sisa ' + rp(s1) + '.', 'Jajan: ' + fr(1, c) + ' × ' + rp(s1) + ' = ' + rp(j) + '.', 'Sisa: ' + rp(s1) + ' − ' + rp(j) + ' = ' + rp(s) + '.'], rp, 2500);
        }
      ]
    ]
  });

  // ===== 2. Perbandingan dan persen =====
  T.push({
    id: 'persen', nama: 'Perbandingan dan persen', at: 7.5, label: 'SMP kelas 7',
    pola: [
      [
        function (r) {
          var p = pick(r, [5, 10, 15, 20, 25, 40, 50, 75]), Nn = ri(r, 2, 20) * 20, ans = Nn * p / 100;
          return N(p + '% dari ' + Nn + ' adalah …', ans, [Nn * p / 10, Nn - ans, ans * 2],
            p + '% artinya ' + p + ' per 100.', [p + '% × ' + Nn + ' = ' + fr(p, 100) + ' × ' + Nn + ' = ' + num(ans)]);
        },
        function (r) {
          var m, n; do { m = ri(r, 1, 7); n = ri(r, 1, 7); } while (m === n || gcd(m, n) > 1);
          var g = ri(r, 2, 6), A = m * g, B = n * g;
          var ans = m + ' : ' + n;
          return Q('Di sebuah kelas ada ' + A + ' siswa laki-laki dan ' + B + ' siswa perempuan. Perbandingan banyak siswa laki-laki dan perempuan dalam bentuk paling sederhana adalah …',
            ans, [n + ' : ' + m, (m + 1) + ' : ' + n, m + ' : ' + (n + 1), A + ' : ' + (A + B)], function (k) { return (m + k) + ' : ' + (n + k); },
            'Bagi kedua bilangan dengan FPB-nya.', ['FPB(' + A + ', ' + B + ') = ' + g + '.', A + ' : ' + B + ' = ' + ans + '.']);
        },
        function (r) {
          var f = pick(r, [[1, 2], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [3, 10], [7, 10], [3, 20], [6, 25], [1, 8]]);
          var ans = f[0] * 100 / f[1];
          return N('Pecahan ' + fr(f[0], f[1]) + ' jika ditulis dalam persen adalah …', ans, [ans / 10, Number(String(f[0]) + String(f[1])), 100 - ans],
            'Kalikan pecahannya dengan 100%.', [fr(f[0], f[1]) + ' × 100% = ' + num(ans) + '%'], function (x) { return num(x) + '%'; }, 5);
        }
      ],
      [
        function (r) {
          var H = ri(r, 4, 40) * 5000, p = pick(r, [10, 15, 20, 25, 30, 40, 50]), d = H * p / 100, ans = H - d;
          return N('Sebuah sepatu berharga ' + rp(H) + ' dan mendapat diskon ' + p + '%. Berapa yang harus dibayar?', ans, [d, H - p * 1000, H + d],
            'Hitung besar diskon dulu, lalu kurangkan dari harga awal.', ['Diskon: ' + p + '% × ' + rp(H) + ' = ' + rp(d) + '.', 'Dibayar: ' + rp(H) + ' − ' + rp(d) + ' = ' + rp(ans) + '.'], rp, 5000);
        },
        function (r) {
          var u = ri(r, 2, 12) * 500, a = ri(r, 2, 6), b = ri(r, 7, 15), A = a * u, ans = b * u;
          var barang = pick(r, ['buku tulis', 'pulpen', 'roti', 'botol minum kecil']);
          return N('Harga ' + a + ' ' + barang + ' adalah ' + rp(A) + '. Berapa harga ' + b + ' ' + barang + ' yang sama?', ans, [A * b / 2, A + (b - a) * 1000, ans + u],
            'Cari dulu harga satu ' + barang + '.', ['Harga satu: ' + rp(A) + ' ÷ ' + a + ' = ' + rp(u) + '.', b + ' × ' + rp(u) + ' = ' + rp(ans) + '.'], rp, 500);
        },
        function (r) {
          var k = pick(r, [100000, 200000, 250000, 500000, 1000000, 2000000]), d = ri(r, 2, 16), ans = d * k / 100000;
          return N('Jarak dua kota pada peta ' + d + ' cm. Skala peta 1 : ' + rib(k) + '. Jarak sebenarnya adalah …', ans, [ans * 10, ans / 10, ans * 100],
            'Jarak sebenarnya = jarak peta × penyebut skala. Ingat 1 km = 100.000 cm.',
            [d + ' × ' + rib(k) + ' = ' + rib(d * k) + ' cm.', rib(d * k) + ' cm = ' + num(ans) + ' km.'], function (x) { return num(x) + ' km'; });
        }
      ],
      [
        function (r) {
          var p, h, q, guard = 0;
          do { p = ri(r, 4, 12); h = ri(r, 6, 30); var tot = p * h, ds = [];
            for (var i = 2; i <= 30; i++) if (tot % i === 0 && i !== p) ds.push(i);
            q = ds.length ? pick(r, ds) : 0; } while (!q && guard++ < 20);
          var ans = p * h / q;
          return N('Sebuah pekerjaan dapat diselesaikan oleh ' + p + ' orang dalam ' + h + ' hari. Jika dikerjakan oleh ' + q + ' orang, pekerjaan itu selesai dalam …', ans,
            [Math.round(h * q / p), p + h - q, Math.abs(h + (p - q))],
            'Makin banyak pekerja, makin sedikit harinya: ini perbandingan berbalik nilai.',
            ['Total pekerjaan: ' + p + ' orang × ' + h + ' hari = ' + p * h + ' hari-orang.', p * h + ' ÷ ' + q + ' = ' + num(ans) + ' hari.'], function (x) { return num(x) + ' hari'; });
        },
        function (r) {
          var H = ri(r, 4, 40) * 10000, p = pick(r, [10, 20, 25, 30, 50]), q = pick(r, [10, 20, 25]);
          var h1 = H * (100 - p) / 100, ans = h1 * (100 - q) / 100;
          return N('Sebuah tas berharga ' + rp(H) + ' mendapat diskon ' + p + '%, lalu diskon lagi ' + q + '% dari harga setelah diskon pertama. Harga akhirnya adalah …',
            ans, [H * (100 - p - q) / 100, h1, H * p * q / 10000], 'Diskon kedua dihitung dari harga setelah diskon pertama, bukan dari harga awal.',
            ['Setelah diskon ' + p + '%: ' + rp(h1) + '.', 'Setelah diskon ' + q + '%: ' + rp(h1) + ' − ' + rp(h1 * q / 100) + ' = ' + rp(ans) + '.'], rp, 2500);
        },
        function (r) {
          var m, n; do { m = ri(r, 2, 9); n = ri(r, 1, 8); } while (m <= n || gcd(m, n) > 1);
          var k = ri(r, 3, 12), A = m * k, B = n * k;
          if (r() < 0.5) {
            return N('Perbandingan kelereng Andi dan Budi ' + m + ' : ' + n + '. Jumlah kelereng mereka ' + (A + B) + '. Banyak kelereng Andi adalah …', A, [B, A + n, Math.round((A + B) * m / (m + n + 1))],
              'Satu bagian = jumlah ÷ (' + m + ' + ' + n + ').', ['Satu bagian: ' + (A + B) + ' ÷ ' + (m + n) + ' = ' + k + '.', 'Andi: ' + m + ' × ' + k + ' = ' + A + '.']);
          }
          return N('Perbandingan kelereng Andi dan Budi ' + m + ' : ' + n + '. Selisih kelereng mereka ' + (A - B) + '. Jumlah kelereng mereka adalah …', A + B, [A - B, A, B * 2 + A - B + k],
            'Satu bagian = selisih ÷ (' + m + ' − ' + n + ').', ['Satu bagian: ' + (A - B) + ' ÷ ' + (m - n) + ' = ' + k + '.', 'Jumlah: (' + m + ' + ' + n + ') × ' + k + ' = ' + (A + B) + '.']);
        }
      ]
    ]
  });

  // ===== 3. Aljabar =====
  T.push({
    id: 'aljabar', nama: 'Bentuk aljabar dan persamaan linear', at: 7.5, label: 'SMP kelas 7',
    pola: [
      [
        function (r) {
          var a, b, c, d; do { a = nz(r, -9, 9); b = nz(r, -9, 9); c = nz(r, -9, 9); d = nz(r, 1, 9); } while (a + c === 0 || b - d === 0 || b + d === 0);
          var e = poly([[a, 'x'], [b, 'y'], [c, 'x'], [-d, 'y']]);
          var ans = poly([[a + c, 'x'], [b - d, 'y']]);
          return Q('Bentuk sederhana dari ' + e + ' adalah …', ans, [poly([[a + c, 'x'], [b + d, 'y']]), poly([[a + b + c - d, 'xy']]), poly([[a - c, 'x'], [b - d, 'y']])],
            function (k) { return poly([[a + c + k, 'x'], [b - d, 'y']]); },
            'Kumpulkan suku sejenis: suku x dengan suku x, suku y dengan suku y.',
            ['Suku x: ' + poly([[a, 'x']]) + (c < 0 ? ' − ' : ' + ') + poly([[Math.abs(c), 'x']]) + ' = ' + poly([[a + c, 'x']]) + '.', 'Suku y: ' + poly([[b, 'y']]) + ' − ' + poly([[d, 'y']]) + ' = ' + poly([[b - d, 'y']]) + '.']);
        },
        function (r) {
          var p = nz(r, -6, 6), q = nz(r, -12, 12), k = nz(r, -6, 6), ans = p * k + q;
          return N('Nilai ' + lin(p, q) + ' untuk x = ' + num(k) + ' adalah …', ans, [p + k + q, -p * k + q, p * k - q],
            'Ganti x dengan ' + num(k) + ', lalu hitung.', ['Ganti x dengan ' + num(k) + ': ' + num(p) + ' × ' + pb(k) + (q < 0 ? ' − ' + -q : ' + ' + q) + ' = ' + num(ans) + '.']);
        },
        function (r) {
          if (r() < 0.5) {
            var a = nz(r, -15, 15), b = ri(r, -20, 20);
            return N('Jika x ' + (a < 0 ? '− ' + -a : '+ ' + a) + ' = ' + num(b) + ', maka x = …', b - a, [b + a, a - b, -b - a],
              'Pindahkan ' + num(a) + ' ke ruas kanan dengan tanda berlawanan.', ['x = ' + num(b) + (a < 0 ? ' + ' + -a : ' − ' + a) + ' = ' + num(b - a)]);
          }
          var c = ri(r, 2, 9), x = nz(r, -12, 12);
          return N('Jika ' + c + 'x = ' + num(c * x) + ', maka x = …', x, [c * x - c, c * x * c, -x],
            'Bagi kedua ruas dengan ' + c + '.', ['x = ' + num(c * x) + ' ÷ ' + c + ' = ' + num(x)]);
        }
      ],
      [
        function (r) {
          var a = ri(r, 2, 9), x = nz(r, -10, 10), b = nz(r, -20, 20), c = a * x + b;
          return Q('Penyelesaian dari ' + lin(a, b) + ' = ' + num(c) + ' adalah x = …', num(x), [fr(c + b, a), num(c - b), fr(c, a) === num(x) ? num(-x) : fr(c, a)],
            function (k) { return num(x + (k % 2 ? 1 : -1) * Math.ceil(k / 2)); },
            'Pindahkan ' + num(b) + ' ke ruas kanan dulu, lalu bagi dengan ' + a + '.',
            [a + 'x = ' + num(c) + (b < 0 ? ' + ' + -b : ' − ' + b) + ' = ' + num(c - b) + '.', 'x = ' + num(c - b) + ' ÷ ' + a + ' = ' + num(x) + '.']);
        },
        function (r) {
          var a, c; do { a = ri(r, 2, 6); c = ri(r, 2, 6); } while (a === c);
          var b = ri(r, 1, 9), d = ri(r, 1, 9);
          var ans = poly([[a - c, 'x'], [a * b + c * d, '']]);
          return Q('Bentuk sederhana dari ' + a + '(x + ' + b + ') − ' + c + '(x − ' + d + ') adalah …', ans,
            [poly([[a - c, 'x'], [a * b - c * d, '']]), poly([[a + c, 'x'], [a * b + c * d, '']]), poly([[a - c, 'x'], [b + d, '']])],
            function (k) { return poly([[a - c, 'x'], [a * b + c * d + k, '']]); },
            'Kalikan masuk ke kurung. Ingat: −' + c + ' × (−' + d + ') hasilnya positif.',
            [a + '(x + ' + b + ') = ' + poly([[a, 'x'], [a * b, '']]) + '.', '−' + c + '(x − ' + d + ') = ' + poly([[-c, 'x'], [c * d, '']]) + '.', 'Jumlahkan: ' + ans + '.']);
        },
        function (r) {
          var a, c; do { a = ri(r, 2, 9); c = ri(r, 1, 9); } while (a === c);
          var x = nz(r, -8, 8), b = nz(r, -15, 15), d = a * x + b - c * x;
          return Q('Nilai x yang memenuhi ' + lin(a, b) + ' = ' + lin(c, d) + ' adalah …', num(x), [fr(d - b, a + c), num(-x), fr(d + b, a - c)],
            function (k) { return num(x + (k % 2 ? 1 : -1) * Math.ceil(k / 2)); },
            'Kumpulkan suku x di ruas kiri dan angka di ruas kanan.',
            [a + 'x − ' + (c === 1 ? '' : c) + 'x = ' + num(d) + (b < 0 ? ' + ' + -b : ' − ' + b) + '.', poly([[a - c, 'x']]) + ' = ' + num(d - b) + ', jadi x = ' + num(x) + '.']);
        }
      ],
      [
        function (r) {
          var l = ri(r, 3, 15), k = ri(r, 2, 10), p = l + k, K = 2 * (p + l);
          return N('Panjang sebuah persegi panjang ' + k + ' cm lebih dari lebarnya. Kelilingnya ' + K + ' cm. Luas persegi panjang itu adalah …', p * l, [K, l * l, (p + k) * l],
            'Misalkan lebar = x, maka panjang = x + ' + k + '. Susun persamaan dari keliling.',
            ['2(x + ' + k + ' + x) = ' + K + ', jadi 4x + ' + 2 * k + ' = ' + K + '.', 'x = ' + l + ' cm, panjang = ' + p + ' cm.', 'Luas = ' + p + ' × ' + l + ' = ' + p * l + ' cm².'], function (x) { return u2(x, 'cm'); });
        },
        function (r) {
          var a = nz(r, -9, 9), b; do { b = nz(r, -9, 9); } while (a + b === 0 || a === b);
          var sf = function (v) { return '(x ' + (v < 0 ? '− ' + -v : '+ ' + v) + ')'; };
          var ans = poly([[1, sq('x')], [a + b, 'x'], [a * b, '']]);
          return Q('Hasil dari ' + sf(a) + sf(b) + ' adalah …', ans,
            [poly([[1, sq('x')], [a * b, 'x'], [a + b, '']]), poly([[1, sq('x')], [a * b, '']]), poly([[1, sq('x')], [a + b, 'x'], [-a * b, '']])],
            function (k) { return poly([[1, sq('x')], [a + b + k, 'x'], [a * b, '']]); },
            'Kalikan setiap suku di kurung pertama dengan setiap suku di kurung kedua.',
            ['x × x = x², x × ' + pb(b) + ' + ' + pb(a) + ' × x = ' + poly([[a + b, 'x']]) + ', ' + pb(a) + ' × ' + pb(b) + ' = ' + num(a * b) + '.', 'Hasil: ' + ans + '.']);
        },
        function (r) {
          var a = pick(r, [2, 3, 4, 5, -2, -3, -4]), k = nz(r, -6, 6), b = nz(r, -10, 10), c = a * k + b;
          var dir = a > 0 ? '&lt;' : '&gt;', ans = 'x ' + dir + ' ' + num(k);
          var other = a > 0 ? '&gt;' : '&lt;';
          return Q('Penyelesaian dari ' + lin(a, b) + ' &lt; ' + num(c) + ' adalah …', ans, ['x ' + other + ' ' + num(k), 'x ' + dir + ' ' + num(-k), 'x ' + other + ' ' + num(-k)],
            null, a < 0 ? 'Jika kedua ruas dibagi bilangan negatif, tanda ketidaksamaan dibalik.' : 'Selesaikan seperti persamaan: pindahkan angka, lalu bagi.',
            [poly([[a, 'x']]) + ' &lt; ' + num(c) + (b < 0 ? ' + ' + -b : ' − ' + b) + ' = ' + num(c - b) + '.', 'Bagi dengan ' + num(a) + (a < 0 ? ' (tanda dibalik)' : '') + ': ' + ans + '.']);
        }
      ]
    ]
  });

  // ===== 4. Persamaan garis dan SPLDV =====
  T.push({
    id: 'linear', nama: 'Persamaan garis dan SPLDV', at: 8, label: 'SMP kelas 8',
    pola: [
      [
        function (r) {
          var m = nz(r, -4, 4), x1 = ri(r, -5, 5), x2; do { x2 = ri(r, -5, 5); } while (x2 === x1);
          var y1 = ri(r, -5, 5), y2 = y1 + m * (x2 - x1);
          return Q('Gradien garis yang melalui titik (' + num(x1) + ', ' + num(y1) + ') dan (' + num(x2) + ', ' + num(y2) + ') adalah …', num(m), [num(-m), fr(1, m), fr(-1, m)],
            function (k) { return num(m + (k % 2 ? 1 : -1) * Math.ceil(k / 2)); },
            'Gradien = (selisih y) ÷ (selisih x).', ['m = (' + num(y2) + ' − ' + pb(y1) + ') ÷ (' + num(x2) + ' − ' + pb(x1) + ') = ' + num(y2 - y1) + ' ÷ ' + pb(x2 - x1) + ' = ' + num(m) + '.']);
        },
        function (r) {
          var m = nz(r, -6, 6), c = nz(r, -9, 9);
          return Q('Gradien garis y = ' + lin(m, c) + ' adalah …', num(m), [num(c), num(-m), fr(1, m)],
            function (k) { return num(m + (k % 2 ? 1 : -1) * Math.ceil(k / 2)); },
            'Pada bentuk y = mx + c, gradiennya adalah m (angka di depan x).', ['Angka di depan x adalah ' + num(m) + ', jadi gradiennya ' + num(m) + '.']);
        },
        function (r) {
          var a = nz(r, -6, 6), b = nz(r, -10, 10), k = nz(r, -5, 5), ans = a * k + b;
          return N('Diketahui f(x) = ' + lin(a, b) + '. Nilai f(' + num(k) + ') = …', ans, [a * k - b, a + k + b, a * (k + b)],
            'Ganti x dengan ' + num(k) + '.', ['f(' + num(k) + ') = ' + num(a) + ' × ' + pb(k) + (b < 0 ? ' − ' + -b : ' + ' + b) + ' = ' + num(ans) + '.']);
        }
      ],
      [
        function (r) {
          var m = nz(r, -4, 4), x1 = nz(r, -4, 4), y1 = ri(r, -6, 6), c = y1 - m * x1;
          var ans = 'y = ' + lin(m, c);
          return Q('Persamaan garis yang melalui titik (' + num(x1) + ', ' + num(y1) + ') dengan gradien ' + num(m) + ' adalah …', ans,
            ['y = ' + lin(m, y1 + m * x1), 'y = ' + lin(-m, c), 'y = ' + lin(m, x1 - m * y1)],
            function (k) { return 'y = ' + lin(m, c + k); },
            'Pakai y − y₁ = m(x − x₁).', ['y − ' + pb(y1) + ' = ' + num(m) + '(x − ' + pb(x1) + ').', 'y = ' + lin(m, c) + '.']);
        },
        function (r) {
          var x = ri(r, -6, 9), y = ri(r, -6, 9); if (x === y) x++;
          var s = x + y, d = x - y;
          return N('Diketahui x + y = ' + num(s) + ' dan x − y = ' + num(d) + '. Nilai x = …', x, [y, s + d, s - d],
            'Jumlahkan kedua persamaan supaya y hilang.', ['(x + y) + (x − y) = ' + num(s) + ' + ' + pb(d) + ', jadi 2x = ' + num(s + d) + '.', 'x = ' + num(x) + '.']);
        },
        function (r) {
          var a = nz(r, -6, 6), b = nz(r, -6, 6), c = ri(r, -12, 12);
          return Q('Gradien garis ' + poly([[a, 'x'], [b, 'y']]) + ' = ' + num(c) + ' adalah …', fr(-a, b), [fr(a, b), fr(b, a), fr(-b, a)],
            function (k) { return fr(-a + k, b); },
            'Ubah ke bentuk y = mx + c, atau pakai m = −(koefisien x) ÷ (koefisien y).',
            ['m = −(' + num(a) + ') ÷ ' + pb(b) + ' = ' + fr(-a, b) + '.']);
        }
      ],
      [
        function (r) {
          var B = ri(r, 3, 10) * 500, C; do { C = ri(r, 2, 6) * 500; } while (C === B);
          var a1, b1, a2, b2; do { a1 = ri(r, 1, 4); b1 = ri(r, 1, 4); a2 = ri(r, 1, 4); b2 = ri(r, 1, 4); } while (a1 * b2 - a2 * b1 === 0);
          var P1 = a1 * B + b1 * C, P2 = a2 * B + b2 * C;
          return N('Harga ' + a1 + ' buku dan ' + b1 + ' pensil adalah ' + rp(P1) + '. Harga ' + a2 + ' buku dan ' + b2 + ' pensil adalah ' + rp(P2) + '. Harga 1 buku adalah …', B, [C, B + C, Math.abs(P1 - P2)],
            'Misalkan harga buku = b dan pensil = p, lalu hilangkan salah satu dengan eliminasi.',
            [a1 + 'b + ' + b1 + 'p = ' + rib(P1) + ' dan ' + a2 + 'b + ' + b2 + 'p = ' + rib(P2) + '.', 'Eliminasi p: kalikan persamaan pertama dengan ' + b2 + ' dan kedua dengan ' + b1 + ', lalu kurangkan.', (a1 * b2 - a2 * b1) + 'b = ' + rib(P1 * b2 - P2 * b1) + ', jadi b = ' + rp(B) + '.'], rp, 500);
        },
        function (r) {
          var m = nz(r, -3, 3), x1 = ri(r, -4, 4), x2; do { x2 = ri(r, -4, 4); } while (x2 === x1);
          var y1 = ri(r, -5, 5), y2 = y1 + m * (x2 - x1), c = y1 - m * x1;
          return Q('Persamaan garis yang melalui titik (' + num(x1) + ', ' + num(y1) + ') dan (' + num(x2) + ', ' + num(y2) + ') adalah …', 'y = ' + lin(m, c),
            ['y = ' + lin(m, -c === c ? c + 1 : -c), 'y = ' + lin(-m, c), 'y = ' + lin(m, y1 + m * x1)],
            function (k) { return 'y = ' + lin(m, c + k); },
            'Cari gradien dulu, lalu pakai salah satu titik.', ['m = ' + num(y2 - y1) + ' ÷ ' + pb(x2 - x1) + ' = ' + num(m) + '.', 'c = y₁ − m·x₁ = ' + num(y1) + ' − ' + pb(m * x1) + ' = ' + num(c) + '.', 'y = ' + lin(m, c) + '.']);
        },
        function (r) {
          var p = nz(r, -5, 5), q = pick(r, [1, 1, 2, 3]); if (gcd(p, q) > 1) q = 1;
          var tegak = r() < 0.6, c = nz(r, -8, 8);
          var mtxt = q === 1 ? num(p) + 'x' : fr(p, q) + 'x';
          var garis = 'y = ' + (p === 1 && q === 1 ? 'x' : p === -1 && q === 1 ? '−x' : mtxt) + (c < 0 ? ' − ' + -c : ' + ' + c);
          var ans = tegak ? fr(-q, p) : fr(p, q);
          return Q('Gradien garis yang ' + (tegak ? 'tegak lurus' : 'sejajar') + ' dengan garis ' + garis + ' adalah …', ans,
            [tegak ? fr(p, q) : fr(-q, p), fr(q, p), fr(-p, q)], function (k) { return fr(p + k, q); },
            tegak ? 'Dua garis tegak lurus jika hasil kali gradiennya −1.' : 'Garis sejajar punya gradien yang sama.',
            ['Gradien garis itu ' + fr(p, q) + '.', tegak ? 'Gradien tegak lurus = −1 ÷ ' + fr(p, q) + ' = ' + ans + '.' : 'Gradien sejajar = ' + ans + '.']);
        }
      ]
    ]
  });

  // ===== 5. Teorema Pythagoras =====
  var TRIPEL = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17], [9, 12, 15], [7, 24, 25], [12, 16, 20], [15, 20, 25], [20, 21, 29]];
  function isTriple(a, b, c) { var s = [a, b, c].sort(function (x, y) { return x - y; }); return s[0] * s[0] + s[1] * s[1] === s[2] * s[2]; }
  T.push({
    id: 'pythagoras', nama: 'Teorema Pythagoras', at: 8, label: 'SMP kelas 8',
    pola: [
      [
        function (r) {
          var t = pick(r, TRIPEL), a = t[0], b = t[1], c = t[2];
          return N('Sebuah segitiga siku-siku memiliki sisi tegak ' + a + ' cm dan ' + b + ' cm. Panjang sisi miringnya adalah …', c, [a + b, c + 1, Math.abs(b - a) + 1],
            'Sisi miring² = sisi tegak² + sisi tegak².', [a + '² + ' + b + '² = ' + a * a + ' + ' + b * b + ' = ' + c * c + '.', '√' + c * c + ' = ' + c + ' cm.'], function (x) { return num(x) + ' cm'; });
        },
        function (r) {
          var t = pick(r, TRIPEL), ans = t.join(', ');
          var w = [[t[0], t[1], t[2] + 1], [t[0] + 1, t[1], t[2]], [t[0], t[1] + 1, t[2] + 1], [t[0] + 2, t[1] + 1, t[2] + 2]].filter(function (x) { return !isTriple(x[0], x[1], x[2]); }).map(function (x) { return x.join(', '); });
          return Q('Manakah yang merupakan tripel Pythagoras?', ans, w, null,
            'Cek apakah kuadrat bilangan terbesar sama dengan jumlah kuadrat dua bilangan lainnya.', [t[0] + '² + ' + t[1] + '² = ' + (t[0] * t[0] + t[1] * t[1]) + ' = ' + t[2] + '².']);
        }
      ],
      [
        function (r) {
          var t = pick(r, TRIPEL), a = t[0], b = t[1], c = t[2];
          return N('Sisi miring segitiga siku-siku ' + c + ' cm dan salah satu sisi tegaknya ' + a + ' cm. Panjang sisi tegak yang lain adalah …', b, [c - a, a + 1, c + a],
            'Sisi tegak² = sisi miring² − sisi tegak yang lain².', [c + '² − ' + a + '² = ' + c * c + ' − ' + a * a + ' = ' + b * b + '.', '√' + b * b + ' = ' + b + ' cm.'], function (x) { return num(x) + ' cm'; });
        },
        function (r) {
          var t = pick(r, [[3, 4, 5], [6, 8, 10], [5, 12, 13], [9, 12, 15]]), a = t[0], b = t[1], c = t[2];
          return N('Sebuah tangga sepanjang ' + c + ' m disandarkan ke dinding. Jarak kaki tangga ke dinding ' + a + ' m. Tinggi ujung atas tangga dari lantai adalah …', b, [c - a, c + a, a + 1],
            'Tangga, dinding, dan lantai membentuk segitiga siku-siku; tangga adalah sisi miringnya.', [c + '² − ' + a + '² = ' + (c * c - a * a) + '.', '√' + b * b + ' = ' + b + ' m.'], function (x) { return num(x) + ' m'; });
        }
      ],
      [
        function (r) {
          var t = pick(r, [[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 6, 10], [4, 3, 5], [12, 5, 13]]);
          var x1 = ri(r, -5, 5), y1 = ri(r, -5, 5), sx = pick(r, [1, -1]), sy = pick(r, [1, -1]);
          var x2 = x1 + sx * t[0], y2 = y1 + sy * t[1];
          return N('Jarak titik A(' + num(x1) + ', ' + num(y1) + ') ke titik B(' + num(x2) + ', ' + num(y2) + ') adalah …', t[2], [t[0] + t[1], t[2] + 1, Math.abs(t[0] - t[1]) + t[2]],
            'Selisih x dan selisih y adalah sisi tegak; jaraknya sisi miring.', ['Selisih x = ' + t[0] + ', selisih y = ' + t[1] + '.', '√(' + t[0] + '² + ' + t[1] + '²) = √' + t[2] * t[2] + ' = ' + t[2] + '.'], function (x) { return num(x) + ' satuan'; });
        },
        function (r) {
          var k = ri(r, 2, 9);
          if (r() < 0.5) {
            var sudut = pick(r, [30, 60]);
            var ans = sudut === 30 ? num(k) + ' cm' : rt(k, 3) + ' cm';
            var lain = sudut === 30 ? rt(k, 3) + ' cm' : num(k) + ' cm';
            return Q('Segitiga ABC siku-siku di B dengan ∠A = ' + sudut + '° dan sisi miring AC = ' + 2 * k + ' cm. Panjang sisi BC (di depan sudut A) adalah …', ans,
              [lain, rt(k, 2) + ' cm', rt(2 * k, 3) + ' cm'], null,
              'Pada segitiga 30°–60°–90°, perbandingan sisi = 1 : √3 : 2 (depan 30° : depan 60° : miring).',
              ['Sisi miring 2k = ' + 2 * k + ', jadi k = ' + k + '.', 'Depan ' + sudut + '° = ' + ans + '.']);
          }
          return Q('Sebuah persegi memiliki panjang sisi ' + k + ' cm. Panjang diagonalnya adalah …', rt(k, 2) + ' cm', [rt(k, 3) + ' cm', num(2 * k) + ' cm', rt(2 * k, 2) + ' cm'], null,
            'Diagonal persegi = sisi × √2 (segitiga 45°–45°–90°).', ['√(' + k + '² + ' + k + '²) = √' + 2 * k * k + ' = ' + rt(k, 2) + ' cm.']);
        },
        function (r) {
          var t = pick(r, TRIPEL), a = t[0], b = t[1], c = t[2];
          return N('Segitiga siku-siku memiliki sisi miring ' + c + ' cm dan salah satu sisi tegak ' + b + ' cm. Keliling segitiga itu adalah …', a + b + c, [b + c, a + b + c + 2, 2 * c],
            'Cari sisi tegak yang belum diketahui dulu.', [c + '² − ' + b + '² = ' + a * a + ', jadi sisi itu ' + a + ' cm.', 'Keliling: ' + a + ' + ' + b + ' + ' + c + ' = ' + (a + b + c) + ' cm.'], function (x) { return num(x) + ' cm'; });
        }
      ]
    ]
  });

  // ===== 6. Geometri datar =====
  var PI = fr(22, 7);
  T.push({
    id: 'datar', nama: 'Sudut, keliling, dan luas', at: 8, label: 'SMP kelas 7–8',
    pola: [
      [
        function (r) {
          var x = ri(r, 10, 80), pel = r() < 0.5;
          var ans = pel ? 180 - x : 90 - x;
          return N('Besar ' + (pel ? 'pelurus' : 'penyiku') + ' sudut ' + x + '° adalah …', ans, [pel ? 90 - x : 180 - x, 360 - x, x],
            pel ? 'Dua sudut berpelurus jumlahnya 180°.' : 'Dua sudut berpenyiku jumlahnya 90°.', [(pel ? 180 : 90) + '° − ' + x + '° = ' + ans + '°.'], deg, 5);
        },
        function (r) {
          if (r() < 0.5) {
            var p = ri(r, 4, 20), l = ri(r, 2, p - 1);
            return N('Luas persegi panjang dengan panjang ' + p + ' cm dan lebar ' + l + ' cm adalah …', p * l, [2 * (p + l), p + l, p * l + p],
              'Luas persegi panjang = panjang × lebar.', [p + ' × ' + l + ' = ' + p * l + ' cm².'], function (x) { return u2(x, 'cm'); });
          }
          var a = ri(r, 2, 12) * 2, t = ri(r, 3, 15);
          return N('Luas segitiga dengan alas ' + a + ' cm dan tinggi ' + t + ' cm adalah …', a * t / 2, [a * t, a + t, a * t / 4],
            'Luas segitiga = ½ × alas × tinggi.', ['½ × ' + a + ' × ' + t + ' = ' + a * t / 2 + ' cm².'], function (x) { return u2(x, 'cm'); });
        },
        function (r) {
          var A = ri(r, 20, 90), B = ri(r, 20, 150 - A), C = 180 - A - B;
          return N('Pada segitiga ABC, ∠A = ' + A + '° dan ∠B = ' + B + '°. Besar ∠C adalah …', C, [360 - A - B, A + B, 90 - Math.min(A, B)],
            'Jumlah sudut dalam segitiga 180°.', ['180° − ' + A + '° − ' + B + '° = ' + C + '°.'], deg, 5);
        }
      ],
      [
        function (r) {
          var k = ri(r, 1, 4), rr = 7 * k, dia = r() < 0.4;
          return N('Keliling lingkaran dengan ' + (dia ? 'diameter ' + 2 * rr : 'jari-jari ' + rr) + ' cm adalah … (π = ' + PI + ')', 44 * k, [154 * k * k, 22 * k, 88 * k],
            'Keliling lingkaran = 2 × π × r = π × d.', ['K = 2 × ' + PI + ' × ' + rr + ' = ' + 44 * k + ' cm.'], function (x) { return num(x) + ' cm'; });
        },
        function (r) {
          var k = ri(r, 1, 3), rr = 7 * k;
          return N('Luas lingkaran dengan jari-jari ' + rr + ' cm adalah … (π = ' + PI + ')', 154 * k * k, [44 * k, 308 * k * k, 616 * k * k],
            'Luas lingkaran = π × r × r.', ['L = ' + PI + ' × ' + rr + ' × ' + rr + ' = ' + 154 * k * k + ' cm².'], function (x) { return u2(x, 'cm'); });
        },
        function (r) {
          if (r() < 0.6) {
            var a = ri(r, 4, 15), b = ri(r, 4, 15), t = ri(r, 2, 10) * 2; if (a === b) b++;
            return N('Trapesium memiliki sisi sejajar ' + a + ' cm dan ' + b + ' cm, serta tinggi ' + t + ' cm. Luasnya adalah …', (a + b) * t / 2, [(a + b) * t, a * b * t / 2, a + b + t],
              'Luas trapesium = ½ × (jumlah sisi sejajar) × tinggi.', ['½ × (' + a + ' + ' + b + ') × ' + t + ' = ' + (a + b) * t / 2 + ' cm².'], function (x) { return u2(x, 'cm'); });
          }
          var al = ri(r, 4, 20), tt = ri(r, 3, 12), mir = tt + ri(r, 1, 4);
          return N('Jajargenjang memiliki alas ' + al + ' cm, tinggi ' + tt + ' cm, dan sisi miring ' + mir + ' cm. Luasnya adalah …', al * tt, [al * mir, al * tt / 2, 2 * (al + mir)],
            'Luas jajargenjang = alas × tinggi (bukan sisi miring).', [al + ' × ' + tt + ' = ' + al * tt + ' cm².'], function (x) { return u2(x, 'cm'); });
        }
      ],
      [
        function (r) {
          var k = ri(r, 1, 2), l = 14 * k, p = ri(r, 20, 40), half = 77 * k * k;
          return N('Sebuah taman berbentuk persegi panjang ' + p + ' m × ' + l + ' m. Di salah satu sisi lebarnya terdapat kolam setengah lingkaran dengan diameter ' + l + ' m (di dalam taman). Luas taman yang bukan kolam adalah … (π = ' + PI + ')',
            p * l - half, [p * l - 2 * half, p * l, p * l + half],
            'Luas setengah lingkaran = ½ × π × r², dengan r = setengah diameter.',
            ['Luas persegi panjang: ' + p + ' × ' + l + ' = ' + p * l + ' m².', 'Setengah lingkaran (r = ' + 7 * k + '): ½ × ' + PI + ' × ' + 7 * k + ' × ' + 7 * k + ' = ' + half + ' m².', p * l + ' − ' + half + ' = ' + (p * l - half) + ' m².'], function (x) { return u2(x, 'm'); });
        },
        function (r) {
          var n = pick(r, [5, 6, 8, 9, 10, 12]), nama = { 5: 'segi lima', 6: 'segi enam', 8: 'segi delapan', 9: 'segi sembilan', 10: 'segi sepuluh', 12: 'segi dua belas' }[n];
          var ans = (n - 2) * 180 / n;
          return N('Besar satu sudut dalam ' + nama + ' beraturan adalah …', ans, [360 / n, (n - 2) * 180, ans - 10],
            'Jumlah sudut dalam segi-n = (n − 2) × 180°. Pada segi-n beraturan semua sudutnya sama besar.',
            ['Jumlah: (' + n + ' − 2) × 180° = ' + (n - 2) * 180 + '°.', 'Satu sudut: ' + (n - 2) * 180 + '° ÷ ' + n + ' = ' + ans + '°.'], deg, 5);
        },
        function (r) {
          var k = ri(r, 1, 3), d = 14 * k;
          return N('Keliling bangun setengah lingkaran (termasuk garis diameternya) dengan diameter ' + d + ' cm adalah … (π = ' + PI + ')', 22 * k + d, [22 * k, 44 * k, 22 * k + 7 * k],
            'Keliling = setengah keliling lingkaran + panjang diameter.', ['½ × ' + PI + ' × ' + d + ' = ' + 22 * k + ' cm.', 22 * k + ' + ' + d + ' = ' + (22 * k + d) + ' cm.'], function (x) { return num(x) + ' cm'; });
        }
      ]
    ]
  });

  // ===== 7. Bangun ruang =====
  T.push({
    id: 'ruang', nama: 'Bangun ruang', at: 8.5, label: 'SMP kelas 8',
    pola: [
      [
        function (r) {
          var s = ri(r, 2, 12);
          return N('Volume kubus dengan panjang rusuk ' + s + ' cm adalah …', s * s * s, [6 * s * s, s * s, 3 * s],
            'Volume kubus = s × s × s.', [s + ' × ' + s + ' × ' + s + ' = ' + s * s * s + ' cm³.'], function (x) { return u3(x, 'cm'); });
        },
        function (r) {
          var p = ri(r, 3, 15), l = ri(r, 2, 10), t = ri(r, 2, 10);
          return N('Volume balok berukuran ' + p + ' cm × ' + l + ' cm × ' + t + ' cm adalah …', p * l * t, [2 * (p * l + p * t + l * t), p + l + t, p * l],
            'Volume balok = panjang × lebar × tinggi.', [p + ' × ' + l + ' × ' + t + ' = ' + p * l * t + ' cm³.'], function (x) { return u3(x, 'cm'); });
        },
        function (r) {
          var s = ri(r, 2, 12);
          return N('Luas permukaan kubus dengan panjang rusuk ' + s + ' cm adalah …', 6 * s * s, [s * s * s, 4 * s * s, 6 * s],
            'Kubus punya 6 sisi persegi yang sama.', ['6 × ' + s + ' × ' + s + ' = ' + 6 * s * s + ' cm².'], function (x) { return u2(x, 'cm'); });
        }
      ],
      [
        function (r) {
          var p = ri(r, 3, 15), l = ri(r, 2, 10), t = ri(r, 2, 10), L = 2 * (p * l + p * t + l * t);
          return N('Luas permukaan balok berukuran ' + p + ' cm × ' + l + ' cm × ' + t + ' cm adalah …', L, [p * l * t, L / 2, 4 * (p + l + t)],
            'Luas permukaan balok = 2 × (pl + pt + lt).', ['2 × (' + p * l + ' + ' + p * t + ' + ' + l * t + ') = ' + L + ' cm².'], function (x) { return u2(x, 'cm'); });
        },
        function (r) {
          var t = pick(r, [[3, 4, 5], [6, 8, 10], [5, 12, 13]]), a = t[0], b = t[1], h = ri(r, 3, 15), V = a * b / 2 * h;
          return N('Sebuah prisma alasnya segitiga siku-siku dengan sisi tegak ' + a + ' cm dan ' + b + ' cm. Tinggi prisma ' + h + ' cm. Volume prisma adalah …', V, [a * b * h, a * b / 2 + h, t[2] * h],
            'Volume prisma = luas alas × tinggi prisma.', ['Luas alas: ½ × ' + a + ' × ' + b + ' = ' + a * b / 2 + ' cm².', 'V = ' + a * b / 2 + ' × ' + h + ' = ' + V + ' cm³.'], function (x) { return u3(x, 'cm'); });
        },
        function (r) {
          var k = ri(r, 1, 2), rr = 7 * k, t = ri(r, 2, 10), V = 154 * k * k * t;
          return N('Volume tabung dengan jari-jari alas ' + rr + ' cm dan tinggi ' + t + ' cm adalah … (π = ' + PI + ')', V, [44 * k * t, 2 * V, 154 * k * k + t],
            'Volume tabung = π × r × r × tinggi.', ['Luas alas: ' + PI + ' × ' + rr + ' × ' + rr + ' = ' + 154 * k * k + ' cm².', 'V = ' + 154 * k * k + ' × ' + t + ' = ' + V + ' cm³.'], function (x) { return u3(x, 'cm'); });
        }
      ],
      [
        function (r) {
          var s = ri(r, 3, 12), t = ri(r, 1, 6) * 3, V = s * s * t / 3;
          return N('Volume limas dengan alas persegi bersisi ' + s + ' cm dan tinggi limas ' + t + ' cm adalah …', V, [s * s * t, s * s * t / 2, s * t / 3],
            'Volume limas = ⅓ × luas alas × tinggi.', ['⅓ × ' + s * s + ' × ' + t + ' = ' + V + ' cm³.'], function (x) { return u3(x, 'cm'); });
        },
        function (r) {
          var k = ri(r, 1, 2), rr = 7 * k, t = ri(r, 1, 5) * 3, V = 154 * k * k * t / 3;
          return N('Volume kerucut dengan jari-jari alas ' + rr + ' cm dan tinggi ' + t + ' cm adalah … (π = ' + PI + ')', V, [3 * V, V * 3 / 2, 44 * k * t / 3],
            'Volume kerucut = ⅓ × π × r² × t (sepertiga tabung).', ['⅓ × ' + PI + ' × ' + rr + '² × ' + t + ' = ' + V + ' cm³.'], function (x) { return u3(x, 'cm'); });
        },
        function (r) {
          var p = ri(r, 4, 12) * 10, l = ri(r, 3, 8) * 10, t = ri(r, 3, 8) * 10, V = p * l * t / 1000;
          var tiga = r() < 0.4 && V % 4 === 0;
          var ans = tiga ? V * 3 / 4 : V;
          return N('Bak mandi berbentuk balok berukuran ' + p + ' cm × ' + l + ' cm × ' + t + ' cm' + (tiga ? ' terisi air ¾ bagian. Banyak air di bak' : '. Bak itu dapat menampung air sebanyak') + ' … (1 liter = 1.000 cm³)',
            ans, [ans * 10, ans / 10, tiga ? V : ans * 100],
            'Hitung volume dalam cm³, lalu bagi 1.000 untuk mendapat liter.', ['V = ' + p + ' × ' + l + ' × ' + t + ' = ' + rib(p * l * t) + ' cm³ = ' + num(V) + ' liter.'].concat(tiga ? ['¾ × ' + num(V) + ' = ' + num(ans) + ' liter.'] : []),
            function (x) { return num(x) + ' liter'; });
        }
      ]
    ]
  });

  // ===== 8. Statistika dan peluang =====
  function median(arr) { var s = arr.slice().sort(function (a, b) { return a - b; }), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; }
  T.push({
    id: 'data', nama: 'Statistika dan peluang', at: 8.5, label: 'SMP kelas 8',
    pola: [
      [
        function (r) {
          var a = [], i; for (i = 0; i < 4; i++) a.push(ri(r, 55, 95));
          var s = a.reduce(function (x, y) { return x + y; }, 0), last = ri(r, 55, 95); while ((s + last) % 5) last++;
          a.push(last); s += last;
          return N('Nilai ulangan lima siswa: ' + a.join(', ') + '. Rata-ratanya adalah …', s / 5, [median(a), rd(s / 4), Math.max.apply(null, a)],
            'Rata-rata = jumlah semua data ÷ banyak data.', ['Jumlah: ' + s + '.', s + ' ÷ 5 = ' + num(s / 5) + '.']);
        },
        function (r) {
          var a = [], i; for (i = 0; i < 7; i++) a.push(ri(r, 1, 20));
          var m = median(a), mid = a[3];
          return N('Median dari data ' + a.join(', ') + ' adalah …', m, [mid === m ? m + 1 : mid, Math.round(a.reduce(function (x, y) { return x + y; }, 0) / 7), Math.max.apply(null, a)],
            'Urutkan data dulu dari yang terkecil, lalu ambil yang di tengah.', ['Urut: ' + a.slice().sort(function (x, y) { return x - y; }).join(', ') + '.', 'Data ke-4 (tengah) = ' + num(m) + '.']);
        },
        function (r) {
          var mode = ri(r, 3, 9), arr = [mode, mode, mode], used = {}; used[mode] = 3;
          while (arr.length < 9) { var v = ri(r, 2, 10); if ((used[v] || 0) < 2 && v !== mode) { used[v] = (used[v] || 0) + 1; arr.push(v); } }
          shuffle(r, arr);
          return N('Modus dari data ' + arr.join(', ') + ' adalah …', mode, [arr[0] === mode ? arr[1] : arr[0], median(arr) === mode ? mode + 1 : median(arr), Math.max.apply(null, arr)],
            'Modus adalah data yang paling sering muncul.', [num(mode) + ' muncul 3 kali, paling sering.']);
        },
        function (r) {
          var ev = pick(r, [['bilangan genap', 3], ['bilangan prima', 3], ['lebih dari 4', 2], ['faktor dari 6', 4], ['kurang dari 3', 2], ['kelipatan 3', 2]]);
          return F('Sebuah dadu dilempar sekali. Peluang muncul mata dadu ' + ev[0] + ' adalah …', ev[1], 6, [[6 - ev[1] || 5, 6], [1, ev[1]], [ev[1], 12]],
            'Peluang = banyak hasil yang diharapkan ÷ banyak semua hasil (6).', ['Ada ' + ev[1] + ' mata dadu yang cocok dari 6.', 'Peluang = ' + fr(ev[1], 6) + '.']);
        }
      ],
      [
        function (r) {
          var a = [], i; for (i = 0; i < 8; i++) a.push(ri(r, 1, 30));
          var m = median(a), s = a.slice().sort(function (x, y) { return x - y; });
          return N('Median dari data ' + a.join(', ') + ' adalah …', m, [s[3] === m ? s[4] + 1 : s[3], (a[3] + a[4]) / 2, s[4] === m ? m + 2 : s[4]],
            'Banyak data genap: median = rata-rata dua data di tengah setelah diurutkan.', ['Urut: ' + s.join(', ') + '.', '(' + s[3] + ' + ' + s[4] + ') ÷ 2 = ' + num(m) + '.']);
        },
        function (r) {
          var n = ri(r, 4, 9), m1 = ri(r, 10, 80), d = nz(r, -3, 3), m2 = m1 + d, ans = (n + 1) * m2 - n * m1;
          return N('Rata-rata ' + n + ' bilangan adalah ' + m1 + '. Setelah ditambah satu bilangan lagi, rata-ratanya menjadi ' + m2 + '. Bilangan yang ditambahkan adalah …', ans, [m2, m1 + m2, ans + n],
            'Hitung jumlah data sebelum dan sesudah ditambah.', ['Jumlah awal: ' + n + ' × ' + m1 + ' = ' + n * m1 + '.', 'Jumlah akhir: ' + (n + 1) + ' × ' + m2 + ' = ' + (n + 1) * m2 + '.', 'Bilangan baru: ' + (n + 1) * m2 + ' − ' + n * m1 + ' = ' + ans + '.']);
        },
        function (r) {
          var m = ri(r, 2, 9), b = ri(r, 2, 9), h = ri(r, 1, 8), tot = m + b + h;
          return F('Dalam kantong ada ' + m + ' bola merah, ' + b + ' bola biru, dan ' + h + ' bola hijau. Satu bola diambil acak. Peluang terambil bola merah adalah …', m, tot, [[b + h, tot], [m, b + h], [1, 3]],
            'Peluang = banyak bola merah ÷ banyak semua bola.', ['Semua bola: ' + tot + '.', 'Peluang = ' + fr(m, tot) + '.']);
        }
      ],
      [
        function (r) {
          var n1, n2, m1, m2, guard = 0;
          do { n1 = ri(r, 10, 30); n2 = ri(r, 10, 30); m1 = ri(r, 60, 85); m2 = ri(r, 60, 90); } while (((n1 * m1 + n2 * m2) % (n1 + n2) || m1 === m2) && guard++ < 200);
          var ans = (n1 * m1 + n2 * m2) / (n1 + n2);
          return N('Rata-rata nilai ' + n1 + ' siswa kelas A adalah ' + m1 + ', dan rata-rata ' + n2 + ' siswa kelas B adalah ' + m2 + '. Rata-rata nilai gabungan kedua kelas adalah …', rd(ans), [rd((m1 + m2) / 2), rd(ans) + 1, rd((n1 * m1 + n2 * m2) / 2)],
            'Rata-rata gabungan = jumlah semua nilai ÷ banyak semua siswa.', ['Jumlah nilai: ' + n1 + ' × ' + m1 + ' + ' + n2 + ' × ' + m2 + ' = ' + (n1 * m1 + n2 * m2) + '.', (n1 * m1 + n2 * m2) + ' ÷ ' + (n1 + n2) + ' = ' + num(rd(ans)) + '.']);
        },
        function (r) {
          if (r() < 0.75) {
            var s = ri(r, 3, 11), c = 6 - Math.abs(7 - s);
            return F('Dua dadu dilempar bersamaan. Peluang jumlah mata dadu ' + s + ' adalah …', c, 36, [[c, 12], [1, 11], [c + 1, 36]],
              'Ada 6 × 6 = 36 pasangan hasil. Hitung pasangan yang jumlahnya ' + s + '.', ['Banyak pasangan berjumlah ' + s + ': ' + c + '.', 'Peluang = ' + fr(c, 36) + '.']);
          }
          var e = pick(r, [['dua gambar', 1], ['satu angka dan satu gambar', 2]]);
          return F('Dua koin dilempar bersamaan. Peluang muncul ' + e[0] + ' adalah …', e[1], 4, [[1, 3], [e[1], 2], [3, 4]],
            'Hasil yang mungkin: AA, AG, GA, GG (4 hasil).', ['Hasil yang cocok: ' + e[1] + ' dari 4.', 'Peluang = ' + fr(e[1], 4) + '.']);
        },
        function (r) {
          var ev = pick(r, [['angka 3', 1], ['bilangan genap', 3], ['bilangan prima', 3], ['kurang dari 3', 2]]), n = ri(r, 5, 30) * 6, ans = n * ev[1] / 6;
          return N('Sebuah dadu dilempar ' + n + ' kali. Frekuensi harapan muncul mata dadu ' + ev[0] + ' adalah …', ans, [n / ev[1], ans * 2, n - ans],
            'Frekuensi harapan = peluang × banyak percobaan.', ['Peluang = ' + fr(ev[1], 6) + '.', fr(ev[1], 6) + ' × ' + n + ' = ' + ans + ' kali.'], function (x) { return num(x) + ' kali'; });
        }
      ]
    ]
  });

  // ===== 9. Pangkat dan bentuk akar =====
  T.push({
    id: 'pangkat', nama: 'Pangkat dan bentuk akar', at: 9, label: 'SMP kelas 9',
    pola: [
      [
        function (r) {
          var a = pick(r, [2, 3, 4, 5, -2, -3]), n = Math.abs(a) <= 2 ? ri(r, 3, 6) : ri(r, 2, 4), ans = Math.pow(a, n);
          return N('Nilai dari ' + pw(a, n) + ' adalah …', ans, [a * n, -ans, Math.pow(n, Math.abs(a))],
            pw('a', 'n') + ' artinya a dikalikan dengan dirinya sendiri n kali.', [Array(n + 1).join(pb(a) + ' × ').slice(0, -3) + ' = ' + num(ans) + '.']);
        },
        function (r) {
          var a = pick(r, [2, 3, 5, 7, 'a', 'x']), m = ri(r, 2, 7), n = ri(r, 2, 6), kali = r() < 0.6;
          if (!kali && m <= n) { var t = m; m = n + 1; n = t; }
          var e = kali ? m + n : m - n;
          return Q(pw(a, m) + (kali ? ' × ' : ' ÷ ') + pw(a, n) + ' = …', pw(a, e), [pw(a, kali ? m * n : m + n), pw(a, kali ? Math.abs(m - n) || m + n + 1 : m * n), pw(a, e + 1)],
            function (k) { return pw(a, e + k + 1); },
            kali ? 'Perkalian bilangan berpangkat dengan basis sama: pangkatnya dijumlahkan.' : 'Pembagian bilangan berpangkat dengan basis sama: pangkatnya dikurangkan.',
            [pw(a, m) + (kali ? ' × ' : ' ÷ ') + pw(a, n) + ' = ' + pw(a, m + (kali ? ' + ' : ' − ') + n) + ' = ' + pw(a, e) + '.']);
        },
        function (r) {
          var k = ri(r, 2, 20);
          return N('Nilai dari √' + k * k + ' adalah …', k, [k * k / 2, 2 * k, k + 2],
            'Cari bilangan yang jika dikuadratkan hasilnya ' + k * k + '.', [k + ' × ' + k + ' = ' + k * k + ', jadi √' + k * k + ' = ' + k + '.']);
        }
      ],
      [
        function (r) {
          var a = pick(r, [2, 3, 4, 5, 10]), n = a <= 3 ? ri(r, 1, 4) : ri(r, 1, 2);
          if (r() < 0.25) return Q('Nilai dari ' + pw(a + 5, 0) + ' adalah …', '1', ['0', num(a + 5), '−1'], null,
            'Setiap bilangan (selain 0) dipangkatkan 0 hasilnya 1.', [pw(a + 5, 0) + ' = 1.']);
          var p = Math.pow(a, n);
          return Q('Nilai dari ' + pw(a, -n) + ' adalah …', fr(1, p), [num(-p), num(-a * n), fr(-1, p)], function (k) { return fr(1, p + k); },
            'Pangkat negatif artinya kebalikan: ' + pw('a', '−n') + ' = 1 ÷ ' + pw('a', 'n') + '.', [pw(a, -n) + ' = 1 ÷ ' + pw(a, n) + ' = ' + fr(1, p) + '.']);
        },
        function (r) {
          var k = ri(r, 2, 6), m = pick(r, [2, 3, 5, 6, 7]), N0 = k * k * m;
          return Q('Bentuk sederhana dari √' + N0 + ' adalah …', rt(k, m), [rt(m, k), rt(1, k * m) === '√' + k * m ? '√' + k * m : rt(1, k * m), rt(k * 2, m)], function (j) { return rt(k + j, m); },
            'Cari bilangan kuadrat terbesar yang membagi ' + N0 + '.', ['√' + N0 + ' = √(' + k * k + ' × ' + m + ') = √' + k * k + ' × √' + m + ' = ' + rt(k, m) + '.']);
        },
        function (r) {
          var a = pick(r, [2, 3, 5, 'a', 'x']), m = ri(r, 2, 5), n = ri(r, 2, 4);
          return Q('(' + pw(a, m) + ')' + '<sup>' + n + '</sup> = …', pw(a, m * n), [pw(a, m + n), pw(a, m * n + 1), pw(a, Math.pow(m, n))], function (k) { return pw(a, m * n + k + 1); },
            'Pangkat dipangkatkan lagi: pangkatnya dikalikan.', ['(' + pw(a, m) + ')<sup>' + n + '</sup> = ' + pw(a, m + ' × ' + n) + ' = ' + pw(a, m * n) + '.']);
        }
      ],
      [
        function (r) {
          var m = pick(r, [2, 3, 5]), k1 = ri(r, 2, 5), k2; do { k2 = ri(r, 1, 5); } while (k2 === k1);
          var A = k1 * k1 * m, B = k2 * k2 * m;
          return Q('Hasil dari √' + A + ' + √' + B + ' adalah …', rt(k1 + k2, m), ['√' + (A + B), rt(k1 + k2 + 1, m), rt(k1 * k2, m)], function (j) { return rt(k1 + k2 + j + 1, m); },
            'Sederhanakan masing-masing akar dulu, lalu jumlahkan yang akarnya sama.', ['√' + A + ' = ' + rt(k1, m) + ' dan √' + B + ' = ' + rt(k2, m) + '.', rt(k1, m) + ' + ' + rt(k2, m) + ' = ' + rt(k1 + k2, m) + '.']);
        },
        function (r) {
          var b = pick(r, [2, 3, 5, 6, 7]), a = ri(r, 1, 6) * pick(r, [1, b]);
          var g = gcd(a, b), top = (a / g === 1 ? '' : a / g) + '√' + b, ans = frs(top, b / g);
          return Q('Bentuk rasional dari ' + frs(String(a), 1) + ' ÷ √' + b + ' adalah …', ans, [(a === 1 ? '' : a) + '√' + b, frs('√' + b, a), frs(top, b * b / g)], null,
            'Kalikan pembilang dan penyebut dengan √' + b + '.', [frs(String(a), 1) + ' ÷ √' + b + ' × (√' + b + ' ÷ √' + b + ') = ' + frs((a === 1 ? '' : a) + '√' + b, b) + ' = ' + ans + '.']);
        },
        function (r) {
          var a = pick(r, [2, 3]), p = ri(r, 2, 6), q = ri(r, 2, 6), e = ri(r, 0, a === 2 ? 6 : 4), s = p + q - e, ans = Math.pow(a, e);
          return N('Nilai dari (' + pw(a, p) + ' × ' + pw(a, q) + ') ÷ ' + pw(a, s) + ' adalah …', ans, [Math.pow(a, e + 1), a * e, ans === 1 ? 0 : -ans],
            'Jumlahkan pangkat saat dikali, kurangkan saat dibagi, lalu hitung.', ['Pangkat: ' + p + ' + ' + q + ' − ' + s + ' = ' + e + '.', pw(a, e) + ' = ' + ans + '.']);
        }
      ]
    ]
  });

  // ===== 10. Persamaan dan fungsi kuadrat =====
  function pairStr(a, b) { return 'x = ' + num(a) + ' atau x = ' + num(b); }
  function setStr(a, b) { var s = [a, b].sort(function (x, y) { return x - y; }); return '{' + num(s[0]) + ', ' + num(s[1]) + '}'; }
  T.push({
    id: 'kuadrat', nama: 'Persamaan dan fungsi kuadrat', at: 9, label: 'SMP kelas 9',
    pola: [
      [
        function (r) {
          var a = nz(r, -9, 9), b; do { b = nz(r, -9, 9); } while (b === a || b === -a);
          var f = function (v) { return '(x ' + (v < 0 ? '+ ' + -v : '− ' + v) + ')'; };
          return Q('Penyelesaian dari ' + f(a) + f(b) + ' = 0 adalah …', pairStr(a, b), [pairStr(-a, -b), pairStr(a, -b), pairStr(-a, b)], null,
            'Hasil kali = 0 jika salah satu faktornya 0.', [f(a) + ' = 0 → x = ' + num(a) + '.', f(b) + ' = 0 → x = ' + num(b) + '.']);
        },
        function (r) {
          var b = nz(r, -6, 6), c = nz(r, -10, 10), k = nz(r, -4, 4), ans = k * k + b * k + c;
          return N('Diketahui f(x) = ' + poly([[1, sq('x')], [b, 'x'], [c, '']]) + '. Nilai f(' + num(k) + ') = …', ans, [2 * k + b * k + c, -k * k + b * k + c, k * k + b * k - c],
            'Ganti x dengan ' + num(k) + '. Ingat ' + pb(k) + '² = ' + k * k + '.', ['f(' + num(k) + ') = ' + k * k + ' + ' + pb(b * k) + ' + ' + pb(c) + ' = ' + num(ans) + '.']);
        },
        function (r) {
          var n = ri(r, 2, 12);
          return Q('Penyelesaian dari ' + sq('x') + ' − ' + n * n + ' = 0 adalah …', pairStr(-n, n), ['x = ' + n + ' saja', pairStr(-n * n, n * n), pairStr(-n / 2, n / 2)], null,
            'Pindahkan ' + n * n + ' ke kanan, lalu cari akar kuadratnya. Ingat ada yang positif dan negatif.', [sq('x') + ' = ' + n * n + ', jadi x = ' + n + ' atau x = −' + n + '.']);
        }
      ],
      [
        function (r) {
          var a = nz(r, -8, 8), b; do { b = nz(r, -8, 8); } while (b === a || b === -a);
          var p = -(a + b), q = a * b;
          return Q('Himpunan penyelesaian dari ' + poly([[1, sq('x')], [p, 'x'], [q, '']]) + ' = 0 adalah …', setStr(a, b), [setStr(-a, -b), setStr(a, -b), setStr(-a, b)], null,
            'Cari dua bilangan yang hasil kalinya ' + num(q) + ' dan jumlahnya ' + num(p) + '.',
            ['Dua bilangan itu ' + num(-a) + ' dan ' + num(-b) + '.', 'Faktor: (x ' + (a < 0 ? '+ ' + -a : '− ' + a) + ')(x ' + (b < 0 ? '+ ' + -b : '− ' + b) + ') = 0.', 'HP = ' + setStr(a, b) + '.']);
        },
        function (r) {
          var a = nz(r, -3, 3), b = nz(r, -12, 12), c = ri(r, -10, 10);
          return Q('Sumbu simetri grafik y = ' + poly([[a, sq('x')], [b, 'x'], [c, '']]) + ' adalah …', 'x = ' + fr(-b, 2 * a), ['x = ' + fr(b, 2 * a), 'x = ' + fr(-b, a), 'x = ' + fr(-c, 2 * a)],
            function (k) { return 'x = ' + fr(-b + k * 2 * a, 2 * a); },
            'Sumbu simetri x = −b ÷ (2a).', ['a = ' + num(a) + ', b = ' + num(b) + '.', 'x = −(' + num(b) + ') ÷ ' + pb(2 * a) + ' = ' + fr(-b, 2 * a) + '.']);
        },
        function (r) {
          var a = pick(r, [1, 1, 2, -1]), b = nz(r, -8, 8), c = ri(r, -6, 6), D = b * b - 4 * a * c;
          var e = poly([[a, sq('x')], [b, 'x'], [c, '']]) + ' = 0';
          if (r() < 0.5) {
            return N('Nilai diskriminan persamaan ' + e + ' adalah …', D, [b * b + 4 * a * c, b - 4 * a * c, -D],
              'D = b² − 4ac.', ['D = ' + pb(b) + '² − 4 × ' + pb(a) + ' × ' + pb(c) + ' = ' + b * b + ' − ' + pb(4 * a * c) + ' = ' + D + '.']);
          }
          var j = D > 0 ? 'Dua akar real berbeda' : D === 0 ? 'Dua akar real kembar (sama)' : 'Tidak punya akar real';
          return Q('Jenis akar persamaan ' + e + ' adalah …', j, ['Dua akar real berbeda', 'Dua akar real kembar (sama)', 'Tidak punya akar real'], null,
            'Hitung D = b² − 4ac. D > 0: dua akar berbeda; D = 0: kembar; D < 0: tidak real.', ['D = ' + b * b + ' − ' + pb(4 * a * c) + ' = ' + D + '.', j + '.']);
        }
      ],
      [
        function (r) {
          var h = nz(r, -5, 5), k = ri(r, -9, 9), b = -2 * h, c = h * h + k;
          var P = function (x, y) { return '(' + num(x) + ', ' + num(y) + ')'; };
          return Q('Titik puncak grafik y = ' + poly([[1, sq('x')], [b, 'x'], [c, '']]) + ' adalah …', P(h, k), [P(-h, k), P(h, c), P(-h, -k)],
            function (j) { return P(h, k + j); },
            'x puncak = −b ÷ (2a). Lalu masukkan x itu ke fungsi untuk mendapat y.', ['x = −(' + num(b) + ') ÷ 2 = ' + num(h) + '.', 'y = ' + pb(h) + '² + ' + pb(b) + ' × ' + pb(h) + ' + ' + pb(c) + ' = ' + num(k) + '.']);
        },
        function (r) {
          var p, q; do { p = nz(r, -7, 7); q = nz(r, -10, 10); } while (p * p - 4 * q < 0);
          var ans = p * p - 2 * q;
          return N('Akar-akar persamaan ' + poly([[1, sq('x')], [p, 'x'], [q, '']]) + ' = 0 adalah x₁ dan x₂. Nilai x₁² + x₂² = …', ans, [p * p + 2 * q, p * p - q, -p * p - 2 * q],
            'x₁ + x₂ = −b/a dan x₁·x₂ = c/a. Lalu x₁² + x₂² = (x₁ + x₂)² − 2x₁x₂.', ['x₁ + x₂ = ' + num(-p) + ', x₁·x₂ = ' + num(q) + '.', pb(-p) + '² − 2 × ' + pb(q) + ' = ' + num(ans) + '.']);
        },
        function (r) {
          var w = ri(r, 3, 15), k = ri(r, 2, 9), L = w * (w + k);
          return N('Panjang sebuah persegi panjang ' + k + ' cm lebih dari lebarnya, dan luasnya ' + L + ' cm². Lebarnya adalah …', w, [w + k, Math.floor(Math.sqrt(L)) === w ? w - 1 : Math.floor(Math.sqrt(L)), L / k % 1 ? w + 1 : L / k],
            'Misalkan lebar x, maka x(x + ' + k + ') = ' + L + '. Selesaikan persamaan kuadratnya.', [sq('x') + ' + ' + k + 'x − ' + L + ' = 0.', '(x − ' + w + ')(x + ' + (w + k) + ') = 0, jadi x = ' + w + ' cm (lebar tidak mungkin negatif).'], function (x) { return num(x) + ' cm'; });
        }
      ]
    ]
  });

  // ===== 11. Eksponen dan logaritma =====
  T.push({
    id: 'log', nama: 'Eksponen dan logaritma', at: 10, label: 'SMA kelas 10',
    pola: [
      [
        function (r) {
          var a = pick(r, [2, 3, 5]), n = ri(r, 2, a === 2 ? 6 : a === 3 ? 4 : 3), v = Math.pow(a, n);
          return N('Nilai dari ' + lg(a, v) + ' adalah …', n, [v / a, a * n === n + 1 ? n + 2 : a * n, n + 1],
            lg('a', 'b') + ' = c artinya ' + pw('a', 'c') + ' = b.', [pw(a, n) + ' = ' + v + ', jadi ' + lg(a, v) + ' = ' + n + '.']);
        },
        function (r) {
          var a = pick(r, [2, 3, 4, 5]), n = ri(r, 2, a === 2 ? 7 : 4), v = Math.pow(a, n);
          return N('Jika ' + pw(a, 'x') + ' = ' + v + ', maka x = …', n, [v / a, n + 1, v - a],
            'Tulis ' + v + ' sebagai pangkat dari ' + a + '.', [v + ' = ' + pw(a, n) + ', jadi x = ' + n + '.']);
        },
        function (r) {
          var n = ri(r, -3, 5), v = n >= 0 ? rib(Math.pow(10, n)) : num(Math.pow(10, n));
          return N('Nilai dari log ' + v + ' adalah …', n, [n === 0 ? 1 : 10 * n, -n, n + 1],
            'log tanpa angka basis artinya basis 10.', [v + ' = ' + pw(10, n) + ', jadi log ' + v + ' = ' + num(n) + '.']);
        }
      ],
      [
        function (r) {
          if (r() < 0.5) {
            var B = pick(r, [[6, 2, 3], [10, 2, 5], [12, 3, 4], [15, 3, 5]]), n = 2;
            var b = Math.pow(B[1], n), c = Math.pow(B[2], n);
            return N(lg(B[0], b) + ' + ' + lg(B[0], c) + ' = …', n, [n + 1, 1, n * 2],
              lg('a', 'b') + ' + ' + lg('a', 'c') + ' = ' + lg('a', 'bc') + '.', [lg(B[0], b) + ' + ' + lg(B[0], c) + ' = ' + lg(B[0], b * c) + '.', b * c + ' = ' + pw(B[0], n) + ', jadi hasilnya ' + n + '.']);
          }
          var a = pick(r, [2, 3]), m = ri(r, 2, a === 2 ? 5 : 3), c = pick(r, [3, 5, 7].filter(function (x) { return x !== a; })), b = Math.pow(a, m) * c;
          return N(lg(a, b) + ' − ' + lg(a, c) + ' = …', m, [m + 1, rd(b / c / a), m - 1],
            lg('a', 'b') + ' − ' + lg('a', 'c') + ' = ' + lg('a', 'b÷c') + '.', [lg(a, b) + ' − ' + lg(a, c) + ' = ' + lg(a, b / c) + ' = ' + m + '.']);
        },
        function (r) {
          var a = pick(r, [2, 3]), m = ri(r, 3, a === 2 ? 7 : 5), p = nz(r, -2, 3), v = Math.pow(a, m);
          return N('Jika ' + pw(a, lin(1, p)) + ' = ' + v + ', maka x = …', m - p, [m + p, m, v / a],
            'Samakan basisnya: ' + v + ' = ' + pw(a, m) + '.', [pw(a, lin(1, p)) + ' = ' + pw(a, m) + ', jadi ' + lin(1, p) + ' = ' + m + '.', 'x = ' + (m - p) + '.']);
        },
        function (r) {
          var ab = pick(r, [[2, 5], [3, 7], [2, 3], [5, 2]]), n = ri(r, 2, ab[0] === 2 ? 6 : 4), c = Math.pow(ab[0], n);
          return N(lg(ab[0], ab[1]) + ' × ' + lg(ab[1], c) + ' = …', n, [n + 1, Math.round(c / ab[1]), ab[1] * n],
            lg('a', 'b') + ' × ' + lg('b', 'c') + ' = ' + lg('a', 'c') + '.', [lg(ab[0], ab[1]) + ' × ' + lg(ab[1], c) + ' = ' + lg(ab[0], c) + ' = ' + n + '.']);
        }
      ],
      [
        function (r) {
          var a = pick(r, [2, 3]), k = 2, base = Math.pow(a, k), p, x, rr, q, guard = 0;
          do { p = ri(r, 1, 4); x = nz(r, -3, 4); rr = nz(r, -3, 3); q = k * (x + rr) - p * x; } while ((p === k || q === 0) && guard++ < 50);
          return N('Nilai x yang memenuhi ' + pw(a, lin(p, q)) + ' = ' + pw(base, lin(1, rr)) + ' adalah …', x, [-x, x + 1, rd((k * rr + q) / (p - k))],
            'Ubah ' + base + ' menjadi ' + pw(a, k) + ', lalu samakan pangkatnya.', [pw(base, lin(1, rr)) + ' = ' + pw(a, poly([[k, 'x'], [k * rr, '']])) + '.', lin(p, q) + ' = ' + poly([[k, 'x'], [k * rr, '']]) + ', jadi x = ' + num(x) + '.']);
        },
        function (r) {
          var N0 = pick(r, [50, 100, 200, 300, 500]), t = pick(r, [2, 3, 4, 20, 30]), k = ri(r, 2, 6), sat = t >= 20 ? 'menit' : 'jam';
          var ans = N0 * Math.pow(2, k);
          return N('Sebuah koloni bakteri berjumlah ' + N0 + ' dan membelah menjadi dua setiap ' + t + ' ' + sat + '. Banyak bakteri setelah ' + k * t + ' ' + sat + ' adalah …', ans, [N0 * 2 * k, ans / 2, N0 * k],
            'Hitung berapa kali bakteri membelah, lalu kalikan 2 sebanyak itu.', [k * t + ' ÷ ' + t + ' = ' + k + ' kali membelah.', N0 + ' × ' + pw(2, k) + ' = ' + rib(ans) + '.'], rib);
        },
        function (r) {
          var L2 = 0.301, L3 = 0.477;
          var opt = pick(r, [[6, L2 + L3, '6 = 2 × 3'], [12, 2 * L2 + L3, '12 = 2² × 3'], [18, L2 + 2 * L3, '18 = 2 × 3²'], [24, 3 * L2 + L3, '24 = 2³ × 3'], [5, 1 - L2, '5 = 10 ÷ 2'], [15, 1 - L2 + L3, '15 = 10 × 3 ÷ 2'], [1.5, L3 - L2, '1,5 = 3 ÷ 2']]);
          return N('Diketahui log 2 = 0,301 dan log 3 = 0,477. Nilai log ' + num(opt[0]) + ' = …', rd(opt[1]), [rd(L2 * L3), rd(opt[1] + 0.301), rd(opt[1] - 0.176)],
            'Uraikan ' + num(opt[0]) + ' menjadi perkalian atau pembagian 2, 3, dan 10. Ingat log 10 = 1.', [opt[2] + '.', 'log ' + num(opt[0]) + ' = ' + num(rd(opt[1])) + '.'], null, 0.1);
        }
      ]
    ]
  });

  // ===== 12. Trigonometri =====
  var ISTIMEWA = { // nilai sudut istimewa sebagai teks
    h: fr(1, 2), s2: fr(1, 2) + '√2', s3: fr(1, 2) + '√3', t3: fr(1, 3) + '√3', r3: '√3', one: '1', zero: '0',
    mh: '−' + fr(1, 2), ms3: '−' + fr(1, 2) + '√3', mone: '−1', ms2: '−' + fr(1, 2) + '√2'
  };
  var NILAI = [['sin 30°', 'h'], ['sin 45°', 's2'], ['sin 60°', 's3'], ['cos 30°', 's3'], ['cos 45°', 's2'], ['cos 60°', 'h'], ['tan 30°', 't3'], ['tan 45°', 'one'], ['tan 60°', 'r3'], ['sin 90°', 'one'], ['cos 90°', 'zero'], ['sin 0°', 'zero']];
  var BERELASI = [['sin 150°', 'h'], ['cos 120°', 'mh'], ['tan 135°', 'mone'], ['sin 120°', 's3'], ['cos 150°', 'ms3'], ['sin 210°', 'mh'], ['cos 180°', 'mone'], ['cos 135°', 'ms2'], ['sin 300°', 'ms3']];
  var BALIK = { h: 'mh', mh: 'h', s3: 'ms3', ms3: 's3', one: 'mone', mone: 'one', s2: 'ms2', ms2: 's2' };
  T.push({
    id: 'trigono', nama: 'Trigonometri', at: 10.5, label: 'SMA kelas 10',
    pola: [
      [
        function (r) {
          var t = pick(r, [[3, 4, 5], [5, 12, 13], [8, 15, 17], [6, 8, 10], [7, 24, 25]]), a = t[0], b = t[1], c = t[2]; // BC = a (depan A), AB = b (samping A), AC = c
          var f = pick(r, ['sin', 'cos', 'tan']), ans = f === 'sin' ? [a, c] : f === 'cos' ? [b, c] : [a, b];
          return F('Segitiga ABC siku-siku di B dengan BC = ' + a + ' cm, AB = ' + b + ' cm, dan AC = ' + c + ' cm. Nilai ' + f + ' A = …', ans[0], ans[1],
            [f === 'sin' ? [b, c] : [a, c], f === 'tan' ? [b, a] : [c, ans[0]], f === 'cos' ? [a, b] : [b, a]],
            'sin = depan/miring, cos = samping/miring, tan = depan/samping (dilihat dari sudut A).', ['Sisi depan A = BC = ' + a + ', samping A = AB = ' + b + ', miring = AC = ' + c + '.', f + ' A = ' + fr(ans[0], ans[1]) + '.']);
        },
        function (r) {
          var it = pick(r, NILAI), ans = ISTIMEWA[it[1]], keys = ['h', 's2', 's3', 'one', 'r3', 't3', 'zero'].filter(function (k) { return k !== it[1]; });
          shuffle(r, keys);
          return Q('Nilai ' + it[0] + ' adalah …', ans, keys.map(function (k) { return ISTIMEWA[k]; }), null,
            'Hafalkan tabel sudut istimewa 0°, 30°, 45°, 60°, 90°.', [it[0] + ' = ' + ans + '.']);
        }
      ],
      [
        function (r) {
          var s = pick(r, [30, 45, 60]), d = ri(r, 2, 10) * 3, cm = function (x) { return x + ' m'; };
          var ans = s === 45 ? num(d) : s === 60 ? rt(d, 3) : rt(d / 3, 3);
          var all = [num(d), rt(d, 3), rt(d / 3, 3), rt(d / 2, 2)];
          return Q('Dari titik yang berjarak ' + d + ' m dari kaki tiang, puncak tiang terlihat dengan sudut elevasi ' + s + '°. Tinggi tiang adalah …', cm(ans), all.filter(function (x) { return x !== ans; }).map(cm), null,
            'tan(sudut elevasi) = tinggi ÷ jarak.', ['tinggi = ' + d + ' × tan ' + s + '° = ' + ans + ' m.']);
        },
        function (r) {
          var t = pick(r, [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25]]), a = t[0], b = t[1], c = t[2];
          var askTan = r() < 0.5;
          return F('Jika sin A = ' + fr(a, c) + ' dan A sudut lancip, maka ' + (askTan ? 'tan' : 'cos') + ' A = …', askTan ? a : b, askTan ? b : c,
            [askTan ? [b, a] : [a, b], askTan ? [b, c] : [c, b], askTan ? [a, c] : [b, a]],
            'Gambar segitiga siku-siku: depan ' + a + ', miring ' + c + '. Cari sisi samping dengan Pythagoras.', ['Samping = √(' + c + '² − ' + a + '²) = ' + b + '.', (askTan ? 'tan A = ' + fr(a, b) : 'cos A = ' + fr(b, c)) + '.']);
        },
        function (r) {
          var it = pick(r, BERELASI), ans = ISTIMEWA[it[1]], w = [ISTIMEWA[BALIK[it[1]] || 'one']];
          ['h', 's3', 'mh', 'one', 'zero', 's2'].forEach(function (k) { if (k !== it[1]) w.push(ISTIMEWA[k]); });
          return Q('Nilai ' + it[0] + ' adalah …', ans, w, null,
            'Pakai sudut berelasi (180° − α, 180° + α, 360° − α) dan perhatikan tanda di tiap kuadran.', [it[0] + ' = ' + ans + '.']);
        }
      ],
      [
        function (r) {
          var C = pick(r, [30, 150, 90]), a = ri(r, 2, 12) * 2, b = ri(r, 2, 10) * 2, L = C === 90 ? a * b / 2 : a * b / 4;
          return N('Segitiga PQR memiliki PQ = ' + a + ' cm, PR = ' + b + ' cm, dan ∠P = ' + C + '°. Luas segitiga itu adalah …', L, [2 * L, C === 90 ? a * b / 4 : a * b / 2, a * b],
            'Luas = ½ × PQ × PR × sin P.', ['sin ' + C + '° = ' + (C === 90 ? '1' : fr(1, 2)) + '.', '½ × ' + a + ' × ' + b + ' × ' + (C === 90 ? '1' : fr(1, 2)) + ' = ' + L + ' cm².'], function (x) { return u2(x, 'cm'); });
        },
        function (r) {
          var V = { 'sin 30°': [1, 2], 'cos 60°': [1, 2], 'tan 45°': [1, 1], 'sin 90°': [1, 1], 'cos 0°': [1, 1] };
          var SQ = { 'sin 45°': [1, 2], 'cos 45°': [1, 2], 'sin 60°': [3, 4], 'cos 30°': [3, 4], 'tan 60°': [3, 1], 'tan 30°': [1, 3], 'sin 30°': [1, 4], 'cos 60°': [1, 4] };
          if (r() < 0.5) {
            var ks = Object.keys(V), A = pick(r, ks), B = pick(r, ks), C = pick(r, ks);
            var n = V[A][0] * V[B][0] * V[C][1] + V[C][0] * V[A][1] * V[B][1], d = V[A][1] * V[B][1] * V[C][1];
            return F(A + ' × ' + B + ' + ' + C + ' = …', n, d, [[V[A][0] * V[B][0] + V[C][0], V[A][1] + V[B][1]], [n + d, d], [n, 2 * d]],
              'Ganti tiap nilai trigonometri dengan angkanya dulu.', [A + ' = ' + fr(V[A][0], V[A][1]) + ', ' + B + ' = ' + fr(V[B][0], V[B][1]) + ', ' + C + ' = ' + fr(V[C][0], V[C][1]) + '.', 'Hasil: ' + fr(n, d) + '.']);
          }
          var ks2 = Object.keys(SQ), X = pick(r, ks2), Y; do { Y = pick(r, ks2); } while (Y === X);
          var n2 = SQ[X][0] * SQ[Y][1] + SQ[Y][0] * SQ[X][1], d2 = SQ[X][1] * SQ[Y][1];
          var sqs = function (s) { return s.replace(' ', '² '); };
          return F(sqs(X) + ' + ' + sqs(Y) + ' = …', n2, d2, [n2 === d2 ? [2, 1] : [1, 1], [n2, 2 * d2], [n2 + d2, d2]],
            'Kuadratkan nilai masing-masing dulu. Contoh: (½√3)² = ¾.', [sqs(X) + ' = ' + fr(SQ[X][0], SQ[X][1]) + ', ' + sqs(Y) + ' = ' + fr(SQ[Y][0], SQ[Y][1]) + '.', 'Jumlah: ' + fr(n2, d2) + '.']);
        },
        function (r) {
          var t = pick(r, [[3, 4, 5], [5, 12, 13], [8, 15, 17], [20, 21, 29]]), a = t[0], b = t[1], c = t[2];
          return F('Jika cos A = ' + fr(b, c) + ' dan A sudut lancip, maka nilai sin A + tan A = …', a * b + a * c, b * c, [[a + a, c + b], [b * b + a * c, b * c], [a * b + b * c, a * c]],
            'Cari sisi depan dengan Pythagoras, lalu hitung sin A dan tan A.', ['Depan = √(' + c + '² − ' + b + '²) = ' + a + '.', 'sin A = ' + fr(a, c) + ', tan A = ' + fr(a, b) + '.', 'Jumlah = ' + fr(a * b + a * c, b * c) + '.']);
        }
      ]
    ]
  });

  // ===== 13. Komposisi dan invers fungsi =====
  var FINV = 'f<sup>−1</sup>';
  T.push({
    id: 'fungsi', nama: 'Komposisi dan invers fungsi', at: 11, label: 'SMA kelas 11',
    pola: [
      [
        function (r) {
          var a = nz(r, -5, 5), b = nz(r, -9, 9), c = nz(r, -4, 4), d = nz(r, -9, 9), k = nz(r, -4, 4);
          var g = c * k + d, ans = a * g + b;
          return N('Diketahui f(x) = ' + lin(a, b) + ' dan g(x) = ' + lin(c, d) + '. Nilai (f∘g)(' + num(k) + ') = …', ans, [c * (a * k + b) + d, (a * k + b) + g, (a * k + b) * g],
            '(f∘g)(' + num(k) + ') = f(g(' + num(k) + ')): hitung g dulu, hasilnya masukkan ke f.', ['g(' + num(k) + ') = ' + num(g) + '.', 'f(' + num(g) + ') = ' + num(a) + ' × ' + pb(g) + (b < 0 ? ' − ' + -b : ' + ' + b) + ' = ' + num(ans) + '.']);
        },
        function (r) {
          var a = nz(r, -6, 6), b = nz(r, -9, 9), k = nz(r, -5, 5);
          var ans = lin(a, a * k + b);
          return Q('Jika f(x) = ' + lin(a, b) + ', maka f(x ' + (k < 0 ? '− ' + -k : '+ ' + k) + ') = …', ans, [lin(a, b + k), lin(1, b + k), lin(a, a * b + k)],
            function (j) { return lin(a, a * k + b + j); },
            'Ganti setiap x dengan (x ' + (k < 0 ? '− ' + -k : '+ ' + k) + ').', ['f(x ' + (k < 0 ? '− ' + -k : '+ ' + k) + ') = ' + num(a) + '(x ' + (k < 0 ? '− ' + -k : '+ ' + k) + ')' + (b < 0 ? ' − ' + -b : ' + ' + b) + ' = ' + ans + '.']);
        },
        function (r) {
          if (r() < 0.5) {
            var a = nz(r, -9, 9);
            return Q('Jika f(x) = ' + lin(1, a) + ', maka ' + FINV + '(x) = …', lin(1, -a), [lin(1, a), lin(-1, a), lin(-1, -a)], null,
              'Tulis y = f(x), lalu nyatakan x dalam y.', ['y = ' + lin(1, a) + ' → x = ' + lin(1, -a).replace('x', 'y') + '.', FINV + '(x) = ' + lin(1, -a) + '.']);
          }
          var c = ri(r, 2, 9);
          return Q('Jika f(x) = ' + c + 'x, maka ' + FINV + '(x) = …', frs('x', c), [c + 'x', frs(String(c), 1) + '/x', '−' + c + 'x'], null,
            'Kebalikan dari dikali ' + c + ' adalah dibagi ' + c + '.', ['y = ' + c + 'x → x = y ÷ ' + c + '.', FINV + '(x) = ' + frs('x', c) + '.']);
        }
      ],
      [
        function (r) {
          var a = nz(r, -5, 5), b = nz(r, -9, 9), c = nz(r, -5, 5), d = nz(r, -9, 9);
          if (a * d + b === c * b + d) d = d === 9 ? d - 1 : d + 1;
          var ans = lin(a * c, a * d + b);
          return Q('Diketahui f(x) = ' + lin(a, b) + ' dan g(x) = ' + lin(c, d) + '. (f∘g)(x) = …', ans, [lin(a * c, c * b + d), lin(a * c, b * d), lin(a + c, b + d)],
            function (j) { return lin(a * c, a * d + b + j); },
            '(f∘g)(x) = f(g(x)): ganti x di f dengan g(x).', ['f(g(x)) = ' + num(a) + '(' + lin(c, d) + ')' + (b < 0 ? ' − ' + -b : ' + ' + b) + '.', '= ' + ans + '.']);
        },
        function (r) {
          var a = pick(r, [2, 3, 4, 5, -2, -3]), b = nz(r, -9, 9);
          var top = lin(1, -b), ans = frs(top, a);
          return Q('Jika f(x) = ' + lin(a, b) + ', maka ' + FINV + '(x) = …', ans, [frs(lin(1, b), a), frs(lin(1, -a), b), lin(a, -b)], null,
            'Tulis y = ' + lin(a, b) + ', lalu nyatakan x dalam y.', ['y = ' + lin(a, b) + ' → ' + num(a) + 'x = ' + lin(1, -b).replace('x', 'y') + '.', 'x = ' + frs(lin(1, -b).replace('x', 'y'), a) + ', jadi ' + FINV + '(x) = ' + ans + '.']);
        },
        function (r) {
          var a = pick(r, [2, 3, 4, 5, -2, -3]), b = nz(r, -9, 9), x = nz(r, -6, 6), k = a * x + b;
          return N('Jika f(x) = ' + lin(a, b) + ', maka nilai ' + FINV + '(' + num(k) + ') = …', x, [a * k + b, rd((k + b) / a), -x],
            FINV + '(' + num(k) + ') adalah nilai x yang membuat f(x) = ' + num(k) + '.', [lin(a, b) + ' = ' + num(k) + '.', num(a) + 'x = ' + num(k - b) + ', jadi x = ' + num(x) + '.']);
        }
      ],
      [
        function (r) {
          var p = nz(r, -9, 9), q = nz(r, -5, 5);
          var ans = poly([[1, sq('x')], [2 * q, 'x'], [q * q + p, '']]);
          return Q('Diketahui f(x) = ' + poly([[1, sq('x')], [p, '']]) + ' dan g(x) = ' + lin(1, q) + '. (f∘g)(x) = …', ans,
            [poly([[1, sq('x')], [p + q, '']]), poly([[1, sq('x')], [q * q + p, '']]), poly([[1, sq('x')], [q, 'x'], [q * q + p, '']])],
            function (j) { return poly([[1, sq('x')], [2 * q, 'x'], [q * q + p + j, '']]); },
            'Ganti x pada f dengan (' + lin(1, q) + '), lalu jabarkan kuadratnya.', ['f(g(x)) = (' + lin(1, q) + ')² ' + (p < 0 ? '− ' + -p : '+ ' + p) + '.', '(' + lin(1, q) + ')² = ' + poly([[1, sq('x')], [2 * q, 'x'], [q * q, '']]) + '.', 'Hasil: ' + ans + '.']);
        },
        function (r) {
          var a = pick(r, [2, 3, 4, -2]), b = nz(r, -9, 9), c = nz(r, -5, 5), d = nz(r, -9, 9);
          var m = a * c, n = a * d + b, ans = lin(c, d);
          return Q('Diketahui f(x) = ' + lin(a, b) + ' dan (f∘g)(x) = ' + lin(m, n) + '. Fungsi g(x) = …', ans, [lin(m, n - b), lin(c, d + b), lin(c, -d)],
            function (j) { return lin(c, d + j); },
            'f(g(x)) = ' + num(a) + '·g(x)' + (b < 0 ? ' − ' + -b : ' + ' + b) + '. Samakan dengan ' + lin(m, n) + '.', [num(a) + '·g(x) = ' + lin(m, n) + (b < 0 ? ' + ' + -b : ' − ' + b) + ' = ' + lin(m, n - b) + '.', 'g(x) = ' + ans + '.']);
        },
        function (r) {
          var a = pick(r, [2, 3, -2]), b = nz(r, -9, 9), c = pick(r, [1, 2, 3, -1]), d = nz(r, -6, 6), x = nz(r, -5, 5);
          var k = a * (c * x + d) + b;
          return N('Diketahui f(x) = ' + lin(a, b) + ' dan g(x) = ' + lin(c, d) + '. Jika (f∘g)(x) = ' + num(k) + ', maka x = …', x, [-x, x + 1, rd((k - b) / a)],
            'Susun (f∘g)(x) dulu, lalu samakan dengan ' + num(k) + '.', ['(f∘g)(x) = ' + lin(a * c, a * d + b) + '.', lin(a * c, a * d + b) + ' = ' + num(k) + ', jadi x = ' + num(x) + '.']);
        }
      ]
    ]
  });

  // ===== 14. Lingkaran (kelas 11) =====
  function busurOK(r) { // pilih r = 7k dan sudut sehingga panjang busur bulat
    var opts = [];
    [7, 14, 21, 28, 35, 42].forEach(function (rr) { [30, 45, 60, 90, 120, 135, 150, 180, 270].forEach(function (s) { var L = s / 360 * 2 * 22 / 7 * rr; if (Math.abs(L - Math.round(L)) < 1e-9) opts.push([rr, s, Math.round(L)]); }); });
    return pick(r, opts);
  }
  function juringOK(r) {
    var opts = [];
    [7, 14, 21, 28].forEach(function (rr) { [30, 45, 60, 90, 120, 180, 270].forEach(function (s) { var L = s / 360 * 22 / 7 * rr * rr; if (Math.abs(L - Math.round(L)) < 1e-9) opts.push([rr, s, Math.round(L)]); }); });
    return pick(r, opts);
  }
  T.push({
    id: 'lingkaran', nama: 'Lingkaran: sudut, busur, garis singgung', at: 11, label: 'SMA kelas 11',
    pola: [
      [
        function (r) {
          var t = ri(r, 20, 80), tanya = r() < 0.5;
          if (tanya) return N('Titik O pusat lingkaran. Sudut pusat AOB = ' + 2 * t + '°. Besar sudut keliling ACB yang menghadap busur AB adalah …', t, [2 * t, 4 * t > 360 ? 180 - t : 4 * t, 180 - 2 * t],
            'Sudut keliling = ½ × sudut pusat yang menghadap busur yang sama.', ['½ × ' + 2 * t + '° = ' + t + '°.'], deg, 5);
          return N('Titik O pusat lingkaran. Sudut keliling ACB = ' + t + '°. Besar sudut pusat AOB yang menghadap busur AB adalah …', 2 * t, [t, 180 - t, t / 2],
            'Sudut pusat = 2 × sudut keliling yang menghadap busur yang sama.', ['2 × ' + t + '° = ' + 2 * t + '°.'], deg, 5);
        },
        function (r) {
          var x = ri(r, 15, 75);
          return N('AB adalah diameter lingkaran dan C titik pada lingkaran. Jika ∠CAB = ' + x + '°, maka ∠ABC = …', 90 - x, [180 - x, x, 2 * x],
            'Sudut keliling yang menghadap diameter selalu 90°, jadi ∠ACB = 90°.', ['∠ABC = 180° − 90° − ' + x + '° = ' + (90 - x) + '°.'], deg, 5);
        },
        function (r) {
          var b = busurOK(r);
          return N('Panjang busur lingkaran berjari-jari ' + b[0] + ' cm dengan sudut pusat ' + b[1] + '° adalah … (π = ' + PI + ')', b[2], [b[2] * 2, Math.round(b[1] / 360 * 22 / 7 * b[0] * b[0]), b[2] + 11],
            'Panjang busur = (sudut pusat ÷ 360°) × keliling lingkaran.', ['Keliling: 2 × ' + PI + ' × ' + b[0] + ' = ' + 44 * b[0] / 7 + ' cm.', fr(b[1], 360) + ' × ' + 44 * b[0] / 7 + ' = ' + b[2] + ' cm.'], function (x) { return num(x) + ' cm'; });
        }
      ],
      [
        function (r) {
          var j = juringOK(r);
          return N('Luas juring lingkaran berjari-jari ' + j[0] + ' cm dengan sudut pusat ' + j[1] + '° adalah … (π = ' + PI + ')', j[2], [Math.round(j[2] * 2), Math.round(j[1] / 360 * 44 / 7 * j[0]), Math.round(22 / 7 * j[0] * j[0])],
            'Luas juring = (sudut pusat ÷ 360°) × luas lingkaran.', ['Luas lingkaran: ' + PI + ' × ' + j[0] + '² = ' + 22 * j[0] * j[0] / 7 + ' cm².', fr(j[1], 360) + ' × ' + 22 * j[0] * j[0] / 7 + ' = ' + j[2] + ' cm².'], function (x) { return u2(x, 'cm'); });
        },
        function (r) {
          var x = ri(r, 50, 130);
          return N('ABCD adalah segi empat tali busur (keempat titiknya pada lingkaran). Jika ∠A = ' + x + '°, maka ∠C = …', 180 - x, [x, 360 - x, 90 - x / 2],
            'Pada segi empat tali busur, sudut yang berhadapan jumlahnya 180°.', ['∠C = 180° − ' + x + '° = ' + (180 - x) + '°.'], deg, 5);
        },
        function (r) {
          var t = ri(r, 20, 70);
          return N('O pusat lingkaran, A dan B pada lingkaran, dan sudut keliling ACB = ' + t + '°. Besar ∠OAB adalah …', 90 - t, [t, 2 * t, 180 - 2 * t],
            'Cari sudut pusat AOB dulu. Segitiga OAB sama kaki karena OA = OB = jari-jari.', ['∠AOB = 2 × ' + t + '° = ' + 2 * t + '°.', '∠OAB = (180° − ' + 2 * t + '°) ÷ 2 = ' + (90 - t) + '°.'], deg, 5);
        }
      ],
      [
        function (r) {
          var t = pick(r, TRIPEL), rr = t[0], PA = t[1], d = t[2];
          return N('Titik P berjarak ' + d + ' cm dari pusat lingkaran yang berjari-jari ' + rr + ' cm. Panjang garis singgung dari P ke lingkaran adalah …', PA, [d - rr, d + rr, PA + 1],
            'Jari-jari tegak lurus garis singgung, jadi terbentuk segitiga siku-siku dengan sisi miring = jarak P ke pusat.', ['√(' + d + '² − ' + rr + '²) = √' + PA * PA + ' = ' + PA + ' cm.'], function (x) { return num(x) + ' cm'; });
        },
        function (r) {
          var b = busurOK(r);
          return N('Busur lingkaran berjari-jari ' + b[0] + ' cm panjangnya ' + b[2] + ' cm. Besar sudut pusatnya adalah … (π = ' + PI + ')', b[1], [b[1] / 2, 360 - b[1], b[1] + 30],
            'Sudut pusat ÷ 360° = panjang busur ÷ keliling lingkaran.', ['Keliling: ' + 44 * b[0] / 7 + ' cm.', '(' + b[2] + ' ÷ ' + 44 * b[0] / 7 + ') × 360° = ' + b[1] + '°.'], deg, 15);
        },
        function (r) {
          var t = pick(r, [[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17], [9, 12, 15]]), luar = r() < 0.5;
          var sel = t[0], L = t[1], d = t[2], R, rr;
          if (luar) { rr = ri(r, 2, 6); R = rr + sel; } else { rr = ri(r, 1, sel - 1); R = sel - rr; if (R < rr) { var tmp = R; R = rr; rr = tmp; } }
          return N('Dua lingkaran berjari-jari ' + R + ' cm dan ' + rr + ' cm. Jarak kedua pusatnya ' + d + ' cm. Panjang garis singgung persekutuan ' + (luar ? 'luar' : 'dalam') + ' adalah …', L,
            [luar ? Math.round(Math.sqrt(Math.max(d * d - (R + rr) * (R + rr), 1))) : Math.round(Math.sqrt(d * d - (R - rr) * (R - rr))), d - sel, L + 2],
            luar ? 'Garis singgung luar = √(d² − (R − r)²).' : 'Garis singgung dalam = √(d² − (R + r)²).',
            ['√(' + d + '² − ' + (luar ? '(' + R + ' − ' + rr + ')' : '(' + R + ' + ' + rr + ')') + '²) = √(' + d * d + ' − ' + sel * sel + ') = ' + L + ' cm.'], function (x) { return num(x) + ' cm'; });
        }
      ]
    ]
  });

  // =====================================================================
  // ===== SD kelas 4–6 (Kurikulum Merdeka fase B dan C) =====
  // Topik SD hanya dipakai untuk profil kelas 4–6 (sd: true).
  // =====================================================================
  var NAMA = ['Ani', 'Budi', 'Citra', 'Dewi', 'Eko', 'Fajar', 'Gita', 'Hana', 'Rudi', 'Sinta'];
  function nm(r) { return pick(r, NAMA); }

  // ===== SD 1. Bilangan cacah dan operasi hitung =====
  T.push({
    id: 'sdcacah', nama: 'Bilangan cacah dan operasi hitung', at: 4, label: 'SD kelas 4', sd: true,
    pola: [
      [
        function (r) {
          var a, pos = pick(r, [['ribuan', 1000], ['ratusan', 100], ['puluhan', 10]]), d;
          do { a = ri(r, 1000, 9999); d = Math.floor(a / pos[1]) % 10; } while (d === 0);
          var ans = d * pos[1];
          return N('Nilai tempat angka ' + d + ' pada bilangan ' + rib(a) + ' (posisi ' + pos[0] + ') adalah …', ans, [d, ans * 10, ans / 10 >= 1 ? ans / 10 : d + 10],
            'Nilai angka = angka × nilai posisinya.', ['Angka ' + d + ' ada di posisi ' + pos[0] + '.', d + ' × ' + rib(pos[1]) + ' = ' + rib(ans) + '.'], rib);
        },
        function (r) {
          var a = ri(r, 1200, 8999), b = ri(r, 300, 4999), tambah = r() < 0.5 || a < b;
          var ans = tambah ? a + b : a - b;
          return N(rib(a) + (tambah ? ' + ' : ' − ') + rib(b) + ' = …', ans, [tambah ? a - b + 2 * b - 10 : a + b, ans + 100, ans - 10],
            tambah ? 'Jumlahkan mulai dari satuan, jangan lupa menyimpan.' : 'Kurangkan mulai dari satuan, pinjam bila perlu.',
            [rib(a) + (tambah ? ' + ' : ' − ') + rib(b) + ' = ' + rib(ans) + '.'], rib, 10);
        },
        function (r) {
          var a = ri(r, 3, 9), b = ri(r, 3, 9);
          return N(a + ' × ' + b + ' = …', a * b, [a + b, a * b + a, a * (b - 1)],
            'Perkalian adalah penjumlahan berulang.', [a + ' × ' + b + ' = ' + a * b + '.']);
        }
      ],
      [
        function (r) {
          var a = ri(r, 12, 99), b = ri(r, 3, 9);
          return N(a + ' × ' + b + ' = …', a * b, [a * b + 10, a + b, (a % 10) * b + Math.floor(a / 10) * 10],
            'Pecah ' + a + ' menjadi puluhan dan satuan, kalikan masing-masing.', [Math.floor(a / 10) * 10 + ' × ' + b + ' = ' + Math.floor(a / 10) * 10 * b + ', ' + a % 10 + ' × ' + b + ' = ' + (a % 10) * b + '.', 'Jumlah: ' + a * b + '.']);
        },
        function (r) {
          var b = ri(r, 3, 9), q = ri(r, 12, 99), a = b * q;
          return N(a + ' : ' + b + ' = …', q, [q + 1, q - 1, q * 10 > 999 ? q + 10 : q * 10],
            'Cari bilangan yang jika dikali ' + b + ' hasilnya ' + a + '.', [b + ' × ' + q + ' = ' + a + ', jadi ' + a + ' : ' + b + ' = ' + q + '.']);
        },
        function (r) {
          var a = ri(r, 10, 50), b = ri(r, 2, 9), c = ri(r, 2, 9);
          var ans = a - b * c < 0 ? a + b * c : a - b * c, op = a - b * c < 0 ? ' + ' : ' − ';
          return N(a + op + b + ' × ' + c + ' = …', ans, [op === ' + ' ? (a + b) * c : (a - b) * c, a + b + c, ans + 1],
            'Kerjakan perkalian dulu.', [b + ' × ' + c + ' = ' + b * c + '.', a + op + b * c + ' = ' + ans + '.']);
        }
      ],
      [
        function (r) {
          var isi = ri(r, 12, 36), kotak = ri(r, 4, 15), ambil = ri(r, 5, isi * kotak - 5);
          var ans = isi * kotak - ambil;
          return N('Bu ' + nm(r) + ' membeli ' + kotak + ' kotak kue. Setiap kotak berisi ' + isi + ' kue. Sebanyak ' + ambil + ' kue dibagikan ke tetangga. Berapa kue yang tersisa?', ans, [isi * kotak, isi * kotak + ambil, ans + isi],
            'Hitung semua kue dulu (kali), baru kurangi yang dibagikan.', [kotak + ' × ' + isi + ' = ' + kotak * isi + ' kue.', kotak * isi + ' − ' + ambil + ' = ' + ans + ' kue.'], function (x) { return rib(x) + ' kue'; });
        },
        function (r) {
          var per = ri(r, 4, 9), anak = ri(r, 6, 15), sisa = ri(r, 1, per - 1), tot = per * anak + sisa;
          return N(tot + ' permen dibagikan sama banyak kepada ' + anak + ' anak. Setiap anak mendapat permen sebanyak-banyaknya. Berapa permen yang tersisa?', sisa, [per, per + 1, anak - sisa > 0 ? anak - sisa : sisa + 2],
            'Bagi ' + tot + ' dengan ' + anak + ', lihat sisanya.', [anak + ' × ' + per + ' = ' + per * anak + '.', tot + ' − ' + per * anak + ' = ' + sisa + ' permen tersisa.'], function (x) { return num(x) + ' permen'; });
        },
        function (r) {
          var a = ri(r, 1000, 9999), sat = pick(r, [10, 100, 1000]), nama = { 10: 'puluhan', 100: 'ratusan', 1000: 'ribuan' }[sat];
          var ans = Math.round(a / sat) * sat;
          return N('Hasil pembulatan ' + rib(a) + ' ke ' + nama + ' terdekat adalah …', ans, [Math.floor(a / sat) * sat === ans ? Math.ceil(a / sat + 0.0001) * sat : Math.floor(a / sat) * sat, Math.round(a / (sat * 10)) * sat * 10, ans + sat * 2],
            'Lihat angka di sebelah kanan posisi ' + nama + ': 5 ke atas dibulatkan naik, di bawah 5 dibulatkan turun.', [rib(a) + ' dibulatkan ke ' + nama + ' terdekat menjadi ' + rib(ans) + '.'], rib, sat);
        }
      ]
    ]
  });

  // ===== SD 2. Pecahan dasar =====
  T.push({
    id: 'sdpecah', nama: 'Pecahan dasar', at: 4, label: 'SD kelas 4', sd: true,
    pola: [
      [
        function (r) {
          var d = pick(r, [3, 4, 5, 6, 8]), n = ri(r, 1, d - 1), k = ri(r, 2, 4);
          return Q('Pecahan yang senilai dengan ' + frr(n, d) + ' adalah …', frr(n * k, d * k), [frr(n + k, d + k), frr(n * k, d), frr(n, d * k)],
            function (j) { return frr(n * k + j, d * k); },
            'Kalikan pembilang dan penyebut dengan bilangan yang sama.', [frr(n, d) + ' = ' + frr(n + ' × ' + k, d + ' × ' + k) + ' = ' + frr(n * k, d * k) + '.']);
        },
        function (r) {
          var d = pick(r, [4, 5, 6, 8]), n = ri(r, 1, d - 1), bagian = d;
          return Q('Sebuah kue dipotong menjadi ' + bagian + ' bagian sama besar. ' + nm(r) + ' memakan ' + n + ' potong. Bagian kue yang dimakan adalah …', frr(n, d), [frr(d, n), frr(n, d + n), frr(d - n, d)], null,
            'Pembilang = bagian yang diambil, penyebut = banyak semua bagian.', ['Dimakan ' + n + ' dari ' + d + ' bagian: ' + frr(n, d) + '.']);
        }
      ],
      [
        function (r) {
          var d = pick(r, [5, 6, 7, 8, 9]), a = ri(r, 1, d - 1), b; do { b = ri(r, 1, d - 1); } while (b === a);
          var ans = a > b ? frr(a, d) : frr(b, d);
          return Q('Pecahan yang lebih besar antara ' + frr(a, d) + ' dan ' + frr(b, d) + ' adalah …', ans, [a > b ? frr(b, d) : frr(a, d), 'Sama besar', frr(a + b, d)], null,
            'Penyebutnya sama, jadi bandingkan pembilangnya.', ['Pembilang lebih besar: ' + Math.max(a, b) + ', jadi ' + ans + ' lebih besar.']);
        },
        function (r) {
          var d = pick(r, [5, 7, 8, 9, 10]), a = ri(r, 1, d - 2), b = ri(r, 1, d - a - 1), kurang = r() < 0.4 && a > b;
          var n = kurang ? a - b : a + b;
          return Q(frr(a, d) + (kurang ? ' − ' : ' + ') + frr(b, d) + ' = …', frr(n, d), [frr(n, d + d), frr(kurang ? a + b : Math.abs(a - b) || n + 1, d), frr(n, d - 1)], function (j) { return frr(n + j, d); },
            'Penyebut sama: ' + (kurang ? 'kurangkan' : 'jumlahkan') + ' pembilangnya saja.', [a + (kurang ? ' − ' : ' + ') + b + ' = ' + n + ', jadi hasilnya ' + frr(n, d) + '.']);
        },
        function (r) {
          var d = pick(r, [2, 3, 4, 5, 10]), n = ri(r, 1, d - 1), k = ri(r, 2, 10), N0 = d * k;
          return N(frr(n, d) + ' dari ' + N0 + ' adalah …', n * k, [N0 / n, N0 - n * k === n * k ? n * k + k : N0 - n * k, n * N0],
            'Bagi dulu dengan penyebut, lalu kali dengan pembilang.', [N0 + ' : ' + d + ' = ' + k + '.', k + ' × ' + n + ' = ' + n * k + '.']);
        }
      ],
      [
        function (r) {
          var d = pick(r, [12, 18, 20, 24, 30]), divs = [], i; for (i = 2; i < d; i++) if (d % i === 0) divs.push(i);
          var g = pick(r, divs), n; do { n = g * ri(r, 1, d / g - 1); } while (gcd(n, d) !== g);
          return Q('Bentuk paling sederhana dari ' + frr(n, d) + ' adalah …', fr(n, d), [frr(n / 2 === Math.floor(n / 2) && d % 2 === 0 && gcd(n / 2, d / 2) > 1 ? n / 2 : n + 1, d % 2 === 0 && n % 2 === 0 ? d / 2 : d), frr(d / g, n / g), frr(n / g + 1, d / g)], null,
            'Bagi pembilang dan penyebut dengan FPB-nya.', ['FPB(' + n + ', ' + d + ') = ' + g + '.', frr(n, d) + ' = ' + fr(n, d) + '.']);
        },
        function (r) {
          var a = pick(r, [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [2, 5], [3, 5]]), b; do { b = pick(r, [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [2, 5], [3, 5]]); } while (a[0] * b[1] === b[0] * a[1]);
          var besar = a[0] * b[1] > b[0] * a[1] ? a : b, kecil = besar === a ? b : a;
          return Q('Mana yang lebih besar: ' + frr(a[0], a[1]) + ' atau ' + frr(b[0], b[1]) + '?', frr(besar[0], besar[1]), [frr(kecil[0], kecil[1]), 'Sama besar'], null,
            'Samakan penyebutnya dulu, lalu bandingkan pembilangnya.', [frr(a[0], a[1]) + ' = ' + frr(a[0] * b[1], a[1] * b[1]) + ' dan ' + frr(b[0], b[1]) + ' = ' + frr(b[0] * a[1], a[1] * b[1]) + '.', 'Jadi yang lebih besar ' + frr(besar[0], besar[1]) + '.']);
        },
        function (r) {
          var d = pick(r, [4, 5, 8]), n = ri(r, 1, d - 1), tot = d * ri(r, 3, 12) * 1000;
          var dipakai = tot * n / d;
          return N('Uang ' + nm(r) + ' ' + rp(tot) + '. Sebanyak ' + frr(n, d) + ' bagian dipakai untuk membeli buku. Sisa uangnya …', tot - dipakai, [dipakai, tot - tot / d, tot / n],
            'Hitung bagian yang dipakai, lalu kurangkan dari semua uang.', ['Dipakai: ' + frr(n, d) + ' × ' + rp(tot) + ' = ' + rp(dipakai) + '.', 'Sisa: ' + rp(tot) + ' − ' + rp(dipakai) + ' = ' + rp(tot - dipakai) + '.'], rp, 1000);
        }
      ]
    ]
  });

  // ===== SD 3. Pengukuran =====
  T.push({
    id: 'sdukur', nama: 'Pengukuran: panjang, berat, waktu', at: 4, label: 'SD kelas 4', sd: true,
    pola: [
      [
        function (r) {
          var p = pick(r, [['m', 'cm', 100], ['km', 'm', 1000], ['kg', 'g', 1000], ['cm', 'mm', 10], ['jam', 'menit', 60], ['menit', 'detik', 60]]), a = ri(r, 2, 9);
          return N(a + ' ' + p[0] + ' = … ' + p[1], a * p[2], [a * p[2] / 10, a * p[2] * 10 > 99999 ? a + p[2] : a * p[2] * 10, a + p[2]],
            '1 ' + p[0] + ' = ' + rib(p[2]) + ' ' + p[1] + '.', [a + ' × ' + rib(p[2]) + ' = ' + rib(a * p[2]) + ' ' + p[1] + '.'], function (x) { return rib(x) + ' ' + p[1]; });
        },
        function (r) {
          var j = ri(r, 6, 18), m = pick(r, [0, 15, 30, 45]), lama = pick(r, [30, 45, 90, 120, 150]);
          var t = j * 60 + m + lama, ans = Math.floor(t / 60) + '.' + ('0' + t % 60).slice(-2);
          var jam = function (x) { return Math.floor(x / 60) + '.' + ('0' + x % 60).slice(-2); };
          return Q(nm(r) + ' mulai belajar pukul ' + jam(j * 60 + m) + ' selama ' + lama + ' menit. Pukul berapa selesai?', 'pukul ' + ans, ['pukul ' + jam(t - 30), 'pukul ' + jam(t + 30), 'pukul ' + jam(j * 60 + m + lama % 60 + 60 * (lama >= 100 ? 1 : 0))],
            function (k) { return 'pukul ' + jam(t + k * 15); },
            '60 menit = 1 jam. Tambahkan menitnya, lalu ubah ke jam bila lebih dari 60.', [lama + ' menit = ' + Math.floor(lama / 60) + ' jam ' + lama % 60 + ' menit.', 'Selesai pukul ' + ans + '.']);
        }
      ],
      [
        function (r) {
          var m = ri(r, 1, 9), cm = ri(r, 5, 95);
          return N(m + ' m ' + cm + ' cm = … cm', m * 100 + cm, [m * 10 + cm, m + cm, m * 1000 + cm],
            '1 m = 100 cm.', [m + ' m = ' + m * 100 + ' cm.', m * 100 + ' + ' + cm + ' = ' + (m * 100 + cm) + ' cm.'], function (x) { return rib(x) + ' cm'; });
        },
        function (r) {
          var kg = ri(r, 1, 5), g = ri(r, 1, 9) * 100, kurang = ri(r, 2, 8) * 100;
          var tot = kg * 1000 + g, ans = tot - kurang;
          return N('Berat sekantong beras ' + kg + ' kg ' + g + ' g. Sebanyak ' + kurang + ' g dimasak. Berat beras yang tersisa adalah …', ans, [kg * 1000 + g + kurang, kg * 100 + g - kurang, ans - 100],
            'Ubah semua ke gram dulu (1 kg = 1.000 g).', [kg + ' kg ' + g + ' g = ' + rib(tot) + ' g.', rib(tot) + ' − ' + kurang + ' = ' + rib(ans) + ' g.'], function (x) { return rib(x) + ' g'; }, 100);
        }
      ],
      [
        function (r) {
          var a = ri(r, 2, 6), b = ri(r, 200, 900), c = ri(r, 50, 99);
          var ans = a * 1000 + b - c * 10;
          return N('Panjang jalan ' + a + ' km ' + b + ' m. ' + nm(r) + ' sudah berjalan ' + c + ' dam. Sisa jalan yang harus ditempuh adalah …', ans, [a * 1000 + b - c, a * 1000 - c * 10, ans + 100],
            'Ubah semua ke meter: 1 km = 1.000 m, 1 dam = 10 m.', [a + ' km ' + b + ' m = ' + rib(a * 1000 + b) + ' m.', c + ' dam = ' + c * 10 + ' m.', rib(a * 1000 + b) + ' − ' + c * 10 + ' = ' + rib(ans) + ' m.'], function (x) { return rib(x) + ' m'; }, 10);
        },
        function (r) {
          var hari = pick(r, [1, 2, 3]), jam = ri(r, 2, 20);
          return N(hari + ' hari ' + jam + ' jam = … jam', hari * 24 + jam, [hari * 12 + jam, hari * 60 + jam, hari + jam],
            '1 hari = 24 jam.', [hari + ' × 24 = ' + hari * 24 + ' jam.', hari * 24 + ' + ' + jam + ' = ' + (hari * 24 + jam) + ' jam.'], function (x) { return num(x) + ' jam'; });
        }
      ]
    ]
  });

  // ===== SD 4. Keliling dan luas =====
  T.push({
    id: 'sdkeliling', nama: 'Keliling dan luas persegi, persegi panjang', at: 4, label: 'SD kelas 4', sd: true,
    pola: [
      [
        function (r) {
          var s = ri(r, 3, 15);
          if (r() < 0.5) return N('Keliling persegi dengan sisi ' + s + ' cm adalah …', 4 * s, [s * s, 2 * s, 4 * s + 4],
            'Persegi punya 4 sisi sama panjang.', ['4 × ' + s + ' = ' + 4 * s + ' cm.'], function (x) { return num(x) + ' cm'; });
          return N('Luas persegi dengan sisi ' + s + ' cm adalah …', s * s, [4 * s, 2 * s, s * s + s],
            'Luas persegi = sisi × sisi.', [s + ' × ' + s + ' = ' + s * s + ' cm².'], function (x) { return u2(x, 'cm'); });
        },
        function (r) {
          var p = ri(r, 5, 20), l = ri(r, 2, p - 1);
          if (r() < 0.5) return N('Keliling persegi panjang dengan panjang ' + p + ' cm dan lebar ' + l + ' cm adalah …', 2 * (p + l), [p * l, p + l, 2 * p + l],
            'Keliling = 2 × (panjang + lebar).', ['2 × (' + p + ' + ' + l + ') = ' + 2 * (p + l) + ' cm.'], function (x) { return num(x) + ' cm'; });
          return N('Luas persegi panjang dengan panjang ' + p + ' cm dan lebar ' + l + ' cm adalah …', p * l, [2 * (p + l), p + l, p * l + l],
            'Luas = panjang × lebar.', [p + ' × ' + l + ' = ' + p * l + ' cm².'], function (x) { return u2(x, 'cm'); });
        }
      ],
      [
        function (r) {
          var l = ri(r, 2, 12), p = ri(r, l + 1, 20), L = p * l;
          return N('Luas persegi panjang ' + L + ' cm² dan lebarnya ' + l + ' cm. Panjangnya adalah …', p, [L - l, L / 2 % 1 ? p + 1 : L / 2, p + l],
            'Panjang = luas : lebar.', [L + ' : ' + l + ' = ' + p + ' cm.'], function (x) { return num(x) + ' cm'; });
        },
        function (r) {
          var s = ri(r, 3, 15), K = 4 * s;
          return N('Keliling sebuah persegi ' + K + ' cm. Luas persegi itu adalah …', s * s, [K * K / 4 > 999 ? s * 4 : K, s, s * s * 2],
            'Cari panjang sisi dulu: keliling : 4.', ['Sisi = ' + K + ' : 4 = ' + s + ' cm.', 'Luas = ' + s + ' × ' + s + ' = ' + s * s + ' cm².'], function (x) { return u2(x, 'cm'); });
        }
      ],
      [
        function (r) {
          var p = ri(r, 8, 20), l = ri(r, 6, 12), a = ri(r, 2, p - 3), b = ri(r, 2, l - 3);
          var ans = p * l - a * b;
          return N('Sebuah kebun berbentuk persegi panjang ' + p + ' m × ' + l + ' m. Di dalamnya ada kolam persegi panjang ' + a + ' m × ' + b + ' m. Luas kebun yang bukan kolam adalah …', ans, [p * l + a * b, p * l, 2 * (p + l) - 2 * (a + b)],
            'Luas kebun dikurangi luas kolam.', ['Kebun: ' + p + ' × ' + l + ' = ' + p * l + ' m².', 'Kolam: ' + a + ' × ' + b + ' = ' + a * b + ' m².', p * l + ' − ' + a * b + ' = ' + ans + ' m².'], function (x) { return u2(x, 'm'); });
        },
        function (r) {
          var p = ri(r, 10, 30), l = ri(r, 5, p - 2), jarak = pick(r, [1, 2]), K = 2 * (p + l);
          var harga = pick(r, [5000, 10000, 15000]);
          return N('Pagar akan dipasang di sekeliling taman persegi panjang ' + p + ' m × ' + l + ' m. Harga pagar ' + rp(harga) + ' per meter. Biaya pagar seluruhnya adalah …', K * harga, [p * l * harga, (p + l) * harga, K * harga + harga],
            'Panjang pagar = keliling taman.', ['Keliling: 2 × (' + p + ' + ' + l + ') = ' + K + ' m.', K + ' × ' + rp(harga) + ' = ' + rp(K * harga) + '.'], rp, harga);
        }
      ]
    ]
  });

  // ===== SD 5. Membaca data =====
  T.push({
    id: 'sddata', nama: 'Membaca dan mengolah data', at: 4.5, label: 'SD kelas 4', sd: true,
    pola: [
      [
        function (r) {
          var hari = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'], v = hari.map(function () { return ri(r, 5, 30); });
          var maxV = Math.max.apply(null, v); while (v.filter(function (x) { return x === maxV; }).length > 1) { v[v.indexOf(maxV)]--; maxV = Math.max.apply(null, v); }
          var iMax = v.indexOf(maxV), lain = hari.filter(function (h, i) { return i !== iMax; });
          return Q('Banyak buku yang dipinjam di perpustakaan: ' + hari.map(function (h, i) { return h + ' ' + v[i]; }).join(', ') + '. Pada hari apa buku paling banyak dipinjam?', hari[iMax], lain, null,
            'Cari bilangan terbesar.', ['Terbesar: ' + maxV + ' buku pada hari ' + hari[iMax] + '.']);
        },
        function (r) {
          var buah = ['apel', 'jeruk', 'mangga', 'pisang'], v = buah.map(function () { return ri(r, 4, 25); });
          var a = ri(r, 0, 3), b; do { b = ri(r, 0, 3); } while (b === a);
          return N('Buah kesukaan siswa: ' + buah.map(function (x, i) { return num(x) + ' ' + v[i] + ' anak'; }).join(', ') + '. Berapa anak yang suka ' + buah[a] + ' atau ' + buah[b] + '?', v[a] + v[b], [Math.abs(v[a] - v[b]) || v[a] + v[b] + 2, v.reduce(function (s, x) { return s + x; }, 0), v[a] + v[b] + 1],
            'Jumlahkan dua data itu.', [v[a] + ' + ' + v[b] + ' = ' + (v[a] + v[b]) + ' anak.'], function (x) { return num(x) + ' anak'; });
        }
      ],
      [
        function (r) {
          var bulan = ['Januari', 'Februari', 'Maret', 'April'], v = bulan.map(function () { return ri(r, 10, 60); });
          var a = ri(r, 0, 3), b; do { b = ri(r, 0, 3); } while (b === a || v[a] === v[b]);
          return N('Hasil panen (kuintal): ' + bulan.map(function (x, i) { return num(x) + ' ' + v[i]; }).join(', ') + '. Selisih panen ' + bulan[a] + ' dan ' + bulan[b] + ' adalah …', Math.abs(v[a] - v[b]), [v[a] + v[b], Math.abs(v[a] - v[b]) + 10, Math.max(v[a], v[b])],
            'Selisih = yang besar dikurangi yang kecil.', [Math.max(v[a], v[b]) + ' − ' + Math.min(v[a], v[b]) + ' = ' + Math.abs(v[a] - v[b]) + ' kuintal.'], function (x) { return num(x) + ' kuintal'; });
        },
        function (r) {
          var kelas = ['4A', '4B', '4C'], v = kelas.map(function () { return ri(r, 20, 35); }), tot = v.reduce(function (s, x) { return s + x; }, 0);
          return N('Banyak siswa: kelas ' + kelas.map(function (x, i) { return num(x) + ' ' + v[i]; }).join(', kelas ') + '. Jumlah semua siswa adalah …', tot, [tot - 10, tot + 10, v[0] * 3],
            'Jumlahkan semua data.', [v.join(' + ') + ' = ' + tot + ' siswa.'], function (x) { return num(x) + ' siswa'; });
        }
      ],
      [
        function (r) {
          var t = ri(r, 2, 5), v = []; for (var i = 0; i < 4; i++) v.push(ri(r, 2, 9));
          var nama = ['Senin', 'Selasa', 'Rabu', 'Kamis'], tot = v.reduce(function (s, x) { return s + x; }, 0) * t;
          return N('Pada piktogram, satu gambar 🍎 berarti ' + t + ' apel. Gambar yang terjual: ' + nama.map(function (x, i) { return num(x) + ' ' + v[i] + ' gambar'; }).join(', ') + '. Banyak apel yang terjual seluruhnya adalah …', tot, [tot / t, tot + t, (v[0] + v[3]) * t],
            'Jumlahkan gambarnya, lalu kalikan ' + t + '.', ['Jumlah gambar: ' + v.join(' + ') + ' = ' + tot / t + '.', (tot / t) + ' × ' + t + ' = ' + tot + ' apel.'], function (x) { return num(x) + ' apel'; });
        },
        function (r) {
          var v = [], i; for (i = 0; i < 5; i++) v.push(ri(r, 10, 40));
          var maxV = Math.max.apply(null, v), minV = Math.min.apply(null, v);
          return N('Data tinggi tanaman (cm) selama 5 minggu: ' + v.join(', ') + '. Selisih data terbesar dan terkecil adalah …', maxV - minV, [maxV + minV, maxV, minV === maxV - minV ? minV + 1 : minV],
            'Cari data terbesar dan terkecil, lalu kurangkan.', ['Terbesar ' + maxV + ', terkecil ' + minV + '.', maxV + ' − ' + minV + ' = ' + (maxV - minV) + ' cm.'], function (x) { return num(x) + ' cm'; });
        }
      ]
    ]
  });

  // ===== SD 6. Faktor, kelipatan, FPB, KPK =====
  function faktor(n) { var f = []; for (var i = 1; i <= n; i++) if (n % i === 0) f.push(i); return f; }
  T.push({
    id: 'sdkpk', nama: 'Faktor, kelipatan, FPB, dan KPK', at: 4.5, label: 'SD kelas 4–5', sd: true,
    pola: [
      [
        function (r) {
          var n = pick(r, [12, 16, 18, 20, 24, 28, 30, 36]), f = faktor(n);
          var salah = [f.join(', ').replace(/, \d+$/, ''), f.filter(function (x) { return x % 2 === 0; }).join(', '), f.concat([n * 2]).join(', ')];
          return Q('Faktor dari ' + n + ' adalah …', f.join(', '), salah, null,
            'Faktor adalah bilangan yang membagi habis ' + n + '. Cari berpasangan: 1 × ' + n + ', 2 × …', ['Faktor ' + n + ': ' + f.join(', ') + '.']);
        },
        function (r) {
          var n = ri(r, 3, 9), k = [n, 2 * n, 3 * n, 4 * n, 5 * n];
          return Q('Lima kelipatan pertama dari ' + n + ' adalah …', k.join(', '), [[1, n, 2 * n, 3 * n, 4 * n].join(', '), [n, n + 2, n + 4, n + 6, n + 8].join(', '), faktor(n * 4).slice(0, 5).join(', ')], null,
            'Kelipatan = ' + n + ' × 1, ' + n + ' × 2, dan seterusnya.', [k.join(', ') + '.']);
        }
      ],
      [
        function (r) {
          var g = ri(r, 2, 9), a, b; do { a = ri(r, 2, 9); b = ri(r, 2, 9); } while (a === b || gcd(a, b) > 1);
          var x = g * a, y = g * b;
          return N('FPB dari ' + x + ' dan ' + y + ' adalah …', g, [g * a * b, Math.min(x, y), g === 2 ? 1 : 1],
            'FPB = faktor terbesar yang dimiliki keduanya.', ['Faktor ' + x + ': ' + faktor(x).join(', ') + '.', 'Faktor ' + y + ': ' + faktor(y).join(', ') + '.', 'Faktor bersama terbesar: ' + g + '.']);
        },
        function (r) {
          var a, b; do { a = ri(r, 2, 12); b = ri(r, 2, 12); } while (a === b);
          var k = lcm(a, b);
          return N('KPK dari ' + a + ' dan ' + b + ' adalah …', k, [a * b === k ? k * 2 : a * b, gcd(a, b), a + b],
            'KPK = kelipatan bersama yang paling kecil.', ['Kelipatan ' + a + ': ' + [1, 2, 3, 4, 5, 6].map(function (i) { return a * i; }).join(', ') + ', …', 'Kelipatan ' + b + ': ' + [1, 2, 3, 4, 5, 6].map(function (i) { return b * i; }).join(', ') + ', …', 'Kelipatan bersama terkecil: ' + k + '.']);
        }
      ],
      [
        function (r) {
          var a, b; do { a = ri(r, 2, 8); b = ri(r, 3, 10); } while (a === b);
          var k = lcm(a, b), j = ri(r, 6, 9);
          return N(nm(r) + ' berenang setiap ' + a + ' hari sekali, dan temannya setiap ' + b + ' hari sekali. Hari ini mereka berenang bersama. Berapa hari lagi mereka berenang bersama lagi?', k, [a * b === k ? k + a : a * b, a + b, gcd(a, b) === 1 ? Math.max(a, b) : gcd(a, b)],
            'Cari KPK dari ' + a + ' dan ' + b + '.', ['KPK(' + a + ', ' + b + ') = ' + k + '.', 'Mereka berenang bersama lagi ' + k + ' hari kemudian.'], function (x) { return num(x) + ' hari'; });
        },
        function (r) {
          var g = ri(r, 3, 8), a, b; do { a = ri(r, 2, 7); b = ri(r, 2, 7); } while (a === b || gcd(a, b) > 1);
          var x = g * a, y = g * b;
          return N('Ada ' + x + ' pensil dan ' + y + ' buku. Semuanya akan dibagikan ke beberapa anak sama banyak, tanpa sisa. Paling banyak berapa anak yang bisa menerima?', g, [lcm(x, y), x + y, Math.min(x, y)],
            'Cari FPB dari ' + x + ' dan ' + y + '.', ['FPB(' + x + ', ' + y + ') = ' + g + '.', 'Jadi paling banyak ' + g + ' anak (tiap anak ' + a + ' pensil dan ' + b + ' buku).'], function (x) { return num(x) + ' anak'; });
        }
      ]
    ]
  });

  // ===== SD 7. Operasi pecahan, desimal, persen =====
  T.push({
    id: 'sdpecah2', nama: 'Operasi pecahan, desimal, dan persen', at: 5, label: 'SD kelas 5', sd: true,
    pola: [
      [
        function (r) {
          var f = pick(r, [[1, 2], [1, 4], [3, 4], [1, 5], [2, 5], [3, 10], [7, 10], [1, 10]]);
          return Q('Pecahan ' + frr(f[0], f[1]) + ' jika ditulis dalam bentuk desimal adalah …', num(f[0] / f[1]), [num(f[0] / f[1] * 10), num(f[0] + f[1] / 10), num(rd(f[0] / f[1] / 10))], function (k) { return num(rd(f[0] / f[1] + k / 10)); },
            'Ubah penyebutnya menjadi 10 atau 100.', [frr(f[0], f[1]) + ' = ' + num(f[0] / f[1]) + '.']);
        },
        function (r) {
          var p = pick(r, [10, 20, 25, 50, 75]), f = [p / gcd(p, 100), 100 / gcd(p, 100)];
          return Q(p + '% jika ditulis dalam pecahan paling sederhana adalah …', frr(f[0], f[1]), [frr(p, 10), frr(1, p), frr(f[1], f[0])], null,
            'Persen artinya per seratus: ' + p + '% = ' + frr(p, 100) + '. Lalu sederhanakan.', [frr(p, 100) + ' = ' + frr(f[0], f[1]) + '.']);
        }
      ],
      [
        function (r) {
          var b = pick(r, [2, 3, 4, 5, 6]), d; do { d = pick(r, [2, 3, 4, 6, 8]); } while (d === b);
          var a = ri(r, 1, b - 1), c = ri(r, 1, d - 1), L = lcm(b, d);
          return F(frr(a, b) + ' + ' + frr(c, d) + ' = …', a * L / b + c * L / d, L, [[a + c, b + d], [a * c, b * d], [a + c, L]],
            'Samakan penyebutnya dulu dengan KPK.', ['KPK(' + b + ', ' + d + ') = ' + L + '.', frr(a * L / b, L) + ' + ' + frr(c * L / d, L) + ' = ' + fr(a * L / b + c * L / d, L) + '.']);
        },
        function (r) {
          var a = ri(r, 1, 4), b = pick(r, [2, 3, 4, 5]), c = ri(r, 1, 4), d = pick(r, [2, 3, 5, 7]);
          return F(frr(a, b) + ' × ' + frr(c, d) + ' = …', a * c, b * d, [[a + c, b + d], [a * d, b * c], [a * c, b + d]],
            'Kalikan pembilang dengan pembilang, penyebut dengan penyebut.', [frr(a + ' × ' + c, b + ' × ' + d) + ' = ' + fr(a * c, b * d) + '.']);
        },
        function (r) {
          var x = ri(r, 11, 99) / 10, y = ri(r, 11, 49) / 10;
          return N(num(x) + ' + ' + num(y) + ' = …', rd(x + y), [rd(x + y + 1), rd(x * 10 + y) / 10 + 1, rd(Math.abs(x - y))],
            'Luruskan komanya, lalu jumlahkan.', [num(x) + ' + ' + num(y) + ' = ' + num(rd(x + y)) + '.'], null, 0.1);
        }
      ],
      [
        function (r) {
          var H = ri(r, 2, 20) * 10000, p = pick(r, [10, 20, 25, 50]);
          return N('Harga sepatu ' + rp(H) + ' dan diskon ' + p + '%. Harga setelah diskon adalah …', H * (100 - p) / 100, [H * p / 100, H - p * 100, H + H * p / 100],
            'Hitung diskonnya, lalu kurangkan dari harga.', ['Diskon: ' + p + '% × ' + rp(H) + ' = ' + rp(H * p / 100) + '.', rp(H) + ' − ' + rp(H * p / 100) + ' = ' + rp(H * (100 - p) / 100) + '.'], rp, 5000);
        },
        function (r) {
          var w = ri(r, 1, 3), b = pick(r, [2, 3, 4]), a = ri(r, 1, b - 1), c = pick(r, [2, 4]), m = ri(r, 1, c - 1);
          var n1 = w * b + a, L = lcm(b, c), tot = n1 * L / b - m * L / c;
          return F(w + frr(a, b) + ' − ' + frr(m, c) + ' = …', tot, L, [[n1 - m, b - c || b], [tot + L, L], [w * L + a - m, L]],
            'Ubah pecahan campuran ke pecahan biasa, lalu samakan penyebutnya.', [w + frr(a, b) + ' = ' + frr(n1, b) + '.', frr(n1 * L / b, L) + ' − ' + frr(m * L / c, L) + ' = ' + fr(tot, L) + '.']);
        }
      ]
    ]
  });

  // ===== SD 8. Sudut, segitiga, jajargenjang =====
  T.push({
    id: 'sdsudut', nama: 'Sudut, segitiga, dan jajargenjang', at: 5, label: 'SD kelas 5', sd: true,
    pola: [
      [
        function (r) {
          var s = pick(r, [[ri(r, 10, 85), 'lancip'], [90, 'siku-siku'], [ri(r, 95, 170), 'tumpul']]);
          return Q('Sudut sebesar ' + s[0] + '° termasuk sudut …', s[1], ['lancip', 'siku-siku', 'tumpul', 'lurus'].filter(function (x) { return x !== s[1]; }), null,
            'Lancip: kurang dari 90°. Siku-siku: tepat 90°. Tumpul: antara 90° dan 180°.', [s[0] + '° adalah sudut ' + s[1] + '.']);
        },
        function (r) {
          var a = ri(r, 4, 20) * 2, t = ri(r, 3, 15);
          return N('Luas segitiga dengan alas ' + a + ' cm dan tinggi ' + t + ' cm adalah …', a * t / 2, [a * t, a + t, a * t / 4],
            'Luas segitiga = alas × tinggi : 2.', [a + ' × ' + t + ' : 2 = ' + a * t / 2 + ' cm².'], function (x) { return u2(x, 'cm'); });
        }
      ],
      [
        function (r) {
          var A = ri(r, 30, 80), B = ri(r, 30, 140 - A);
          return N('Dua sudut sebuah segitiga besarnya ' + A + '° dan ' + B + '°. Besar sudut ketiga adalah …', 180 - A - B, [360 - A - B, A + B, 90 - Math.min(A, B)],
            'Jumlah ketiga sudut segitiga = 180°.', ['180° − ' + A + '° − ' + B + '° = ' + (180 - A - B) + '°.'], deg, 5);
        },
        function (r) {
          var a = ri(r, 5, 20), t = ri(r, 3, 12);
          return N('Luas jajargenjang dengan alas ' + a + ' cm dan tinggi ' + t + ' cm adalah …', a * t, [a * t / 2, 2 * (a + t), a + t],
            'Luas jajargenjang = alas × tinggi.', [a + ' × ' + t + ' = ' + a * t + ' cm².'], function (x) { return u2(x, 'cm'); });
        }
      ],
      [
        function (r) {
          var a = ri(r, 3, 12) * 2, L = a * ri(r, 3, 12), t = 2 * L / a;
          return N('Luas segitiga ' + L + ' cm² dan alasnya ' + a + ' cm. Tingginya adalah …', t, [L / a, L - a, t * 2],
            'Tinggi = 2 × luas : alas.', ['2 × ' + L + ' = ' + 2 * L + '.', 2 * L + ' : ' + a + ' = ' + t + ' cm.'], function (x) { return num(x) + ' cm'; });
        },
        function (r) {
          var p = ri(r, 8, 16), l = ri(r, 4, 8) * 2, a = ri(r, 2, p - 2);
          var L = p * l + a * l / 2;
          return N('Sebuah bangun terdiri dari persegi panjang ' + p + ' cm × ' + l + ' cm dan sebuah segitiga di sampingnya dengan alas ' + a + ' cm dan tinggi ' + l + ' cm. Luas seluruh bangun adalah …', L, [p * l + a * l, p * l, L - p],
            'Hitung luas tiap bagian, lalu jumlahkan.', ['Persegi panjang: ' + p + ' × ' + l + ' = ' + p * l + ' cm².', 'Segitiga: ' + a + ' × ' + l + ' : 2 = ' + a * l / 2 + ' cm².', 'Jumlah: ' + L + ' cm².'], function (x) { return u2(x, 'cm'); });
        }
      ]
    ]
  });

  // ===== SD 9. Volume kubus dan balok =====
  T.push({
    id: 'sdvolume', nama: 'Volume kubus dan balok', at: 5, label: 'SD kelas 5', sd: true,
    pola: [
      [
        function (r) {
          var s = ri(r, 2, 10);
          return N('Volume kubus dengan rusuk ' + s + ' cm adalah …', s * s * s, [s * s, 6 * s * s, 3 * s],
            'Volume kubus = rusuk × rusuk × rusuk.', [s + ' × ' + s + ' × ' + s + ' = ' + s * s * s + ' cm³.'], function (x) { return u3(x, 'cm'); });
        },
        function (r) {
          var p = ri(r, 3, 12), l = ri(r, 2, 8), t = ri(r, 2, 8);
          return N('Volume balok dengan panjang ' + p + ' cm, lebar ' + l + ' cm, dan tinggi ' + t + ' cm adalah …', p * l * t, [p + l + t, p * l, 2 * (p * l + p * t + l * t)],
            'Volume balok = panjang × lebar × tinggi.', [p + ' × ' + l + ' × ' + t + ' = ' + p * l * t + ' cm³.'], function (x) { return u3(x, 'cm'); });
        }
      ],
      [
        function (r) {
          var s = ri(r, 2, 10), V = s * s * s;
          return N('Volume sebuah kubus ' + V + ' cm³. Panjang rusuknya adalah …', s, [V / 3 % 1 ? s + 1 : V / 3, s * s, s + 2],
            'Cari bilangan yang dikalikan tiga kali dengan dirinya sendiri hasilnya ' + V + '.', [s + ' × ' + s + ' × ' + s + ' = ' + V + ', jadi rusuknya ' + s + ' cm.'], function (x) { return num(x) + ' cm'; });
        },
        function (r) {
          var p = ri(r, 4, 12), l = ri(r, 3, 8), t = ri(r, 2, 10), V = p * l * t;
          return N('Volume balok ' + V + ' cm³, panjangnya ' + p + ' cm, dan lebarnya ' + l + ' cm. Tingginya adalah …', t, [V / p, V - p - l, t + 2],
            'Tinggi = volume : (panjang × lebar).', [p + ' × ' + l + ' = ' + p * l + '.', V + ' : ' + p * l + ' = ' + t + ' cm.'], function (x) { return num(x) + ' cm'; });
        }
      ],
      [
        function (r) {
          var p = ri(r, 4, 10) * 10, l = ri(r, 3, 6) * 10, t = ri(r, 3, 6) * 10, V = p * l * t / 1000;
          return N('Akuarium berbentuk balok berukuran ' + p + ' cm × ' + l + ' cm × ' + t + ' cm diisi air sampai penuh. Banyak air di akuarium adalah … (1 liter = 1.000 cm³)', V, [V * 10, V / 10, V * 100],
            'Hitung volume dalam cm³, lalu bagi 1.000 untuk mendapat liter.', [p + ' × ' + l + ' × ' + t + ' = ' + rib(p * l * t) + ' cm³.', rib(p * l * t) + ' : 1.000 = ' + num(V) + ' liter.'], function (x) { return num(x) + ' liter'; });
        },
        function (r) {
          var s = ri(r, 2, 5), P = s * ri(r, 2, 4), L = s * ri(r, 2, 3), T0 = s * ri(r, 1, 3);
          var n = (P / s) * (L / s) * (T0 / s);
          return N('Sebuah kardus balok berukuran ' + P + ' cm × ' + L + ' cm × ' + T0 + ' cm akan diisi kubus kecil berusuk ' + s + ' cm sampai penuh. Berapa kubus kecil yang muat?', n, [P * L * T0, n * s, P + L + T0],
            'Hitung berapa kubus yang muat di tiap sisi, lalu kalikan.', ['Panjang: ' + P + ' : ' + s + ' = ' + P / s + ', lebar: ' + L / s + ', tinggi: ' + T0 / s + '.', P / s + ' × ' + L / s + ' × ' + T0 / s + ' = ' + n + ' kubus.'], function (x) { return num(x) + ' kubus'; });
        }
      ]
    ]
  });

  // ===== SD 10. Kecepatan dan debit =====
  T.push({
    id: 'sdkecepatan', nama: 'Kecepatan, jarak, waktu, dan debit', at: 5.5, label: 'SD kelas 5', sd: true,
    pola: [
      [
        function (r) {
          var v = ri(r, 3, 12) * 10, t = ri(r, 2, 5);
          return N('Sebuah mobil melaju dengan kecepatan ' + v + ' km/jam selama ' + t + ' jam. Jarak yang ditempuh adalah …', v * t, [v + t, v / t % 1 ? v * t + v : v / t, v * t + 10],
            'Jarak = kecepatan × waktu.', [v + ' × ' + t + ' = ' + v * t + ' km.'], function (x) { return num(x) + ' km'; });
        },
        function (r) {
          var t = ri(r, 2, 6), v = ri(r, 3, 12) * 10, s = v * t;
          return N('Jarak ' + s + ' km ditempuh dalam ' + t + ' jam. Kecepatan rata-ratanya adalah …', v, [s * t, s - t, v + 10],
            'Kecepatan = jarak : waktu.', [s + ' : ' + t + ' = ' + v + ' km/jam.'], function (x) { return num(x) + ' km/jam'; });
        }
      ],
      [
        function (r) {
          var v = ri(r, 4, 12) * 10, t = ri(r, 2, 5), s = v * t;
          return N('Jarak kota A ke kota B ' + s + ' km. Sebuah bus melaju ' + v + ' km/jam. Waktu yang diperlukan adalah …', t, [s - v > 0 ? Math.round((s - v) / 10) : t + 2, t + 1, s * v > 9999 ? t * 2 : t * 3],
            'Waktu = jarak : kecepatan.', [s + ' : ' + v + ' = ' + t + ' jam.'], function (x) { return num(x) + ' jam'; });
        },
        function (r) {
          var d = ri(r, 2, 10), t = ri(r, 3, 12), V = d * t;
          return N('Sebuah kolam diisi air dengan debit ' + d + ' liter/menit selama ' + t + ' menit. Volume air yang masuk adalah …', V, [d + t, V + d, V * 2],
            'Volume = debit × waktu.', [d + ' × ' + t + ' = ' + V + ' liter.'], function (x) { return num(x) + ' liter'; });
        }
      ],
      [
        function (r) {
          var v = ri(r, 4, 8) * 10, jam = 1, menit = pick(r, [30, 15, 45]), tm = jam * 60 + menit, s = v * tm / 60;
          if (s % 1) { menit = 30; tm = 90; s = v * 1.5; }
          return N('Sebuah motor berangkat pukul 07.00 dan tiba pukul ' + ('0' + (7 + Math.floor(tm / 60))).slice(-2) + '.' + ('0' + tm % 60).slice(-2) + ' dengan kecepatan ' + v + ' km/jam. Jarak yang ditempuh adalah …', s, [v * (jam + menit / 100), v * jam, v + menit],
            'Ubah waktu ke jam dulu: 30 menit = ½ jam, 15 menit = ¼ jam.', ['Lama perjalanan: ' + jam + ' jam ' + menit + ' menit = ' + num(tm / 60) + ' jam.', v + ' × ' + num(tm / 60) + ' = ' + num(s) + ' km.'], function (x) { return num(x) + ' km'; });
        },
        function (r) {
          var V = ri(r, 6, 20) * 60, d = pick(r, [10, 15, 20, 30, 60]), t = V / d;
          return N('Bak mandi bervolume ' + rib(V) + ' liter diisi dengan debit ' + d + ' liter/menit. Waktu sampai penuh adalah …', t, [V * d > 99999 ? t * 2 : V * d, t / 60 >= 1 ? t / 60 : t + 10, t + 5],
            'Waktu = volume : debit.', [rib(V) + ' : ' + d + ' = ' + t + ' menit.'], function (x) { return num(x) + ' menit'; });
        }
      ]
    ]
  });

  // ===== SD 11. Perbandingan dan skala =====
  T.push({
    id: 'sdskala', nama: 'Perbandingan dan skala', at: 5.5, label: 'SD kelas 5', sd: true,
    pola: [
      [
        function (r) {
          var m, n; do { m = ri(r, 1, 6); n = ri(r, 1, 6); } while (m === n || gcd(m, n) > 1);
          var g = ri(r, 2, 6);
          return Q('Perbandingan ' + m * g + ' : ' + n * g + ' dalam bentuk paling sederhana adalah …', m + ' : ' + n, [n + ' : ' + m, (m + 1) + ' : ' + n, m * 2 + ' : ' + n * g], function (k) { return (m + k) + ' : ' + (n + k); },
            'Bagi kedua bilangan dengan FPB-nya.', ['FPB = ' + g + '.', m * g + ' : ' + n * g + ' = ' + m + ' : ' + n + '.']);
        },
        function (r) {
          var k = pick(r, [100000, 200000, 500000, 1000000]), d = ri(r, 2, 9), ans = d * k / 100000;
          return N('Jarak dua kota pada peta ' + d + ' cm. Skala peta 1 : ' + rib(k) + '. Jarak sebenarnya adalah …', ans, [ans * 10, ans / 10, d * k / 1000],
            'Jarak sebenarnya = jarak peta × skala. 1 km = 100.000 cm.', [d + ' × ' + rib(k) + ' = ' + rib(d * k) + ' cm = ' + num(ans) + ' km.'], function (x) { return num(x) + ' km'; });
        }
      ],
      [
        function (r) {
          var m, n; do { m = ri(r, 1, 6); n = ri(r, 1, 6); } while (m === n || gcd(m, n) > 1);
          var k = ri(r, 2, 9), A = m * k, tot = (m + n) * k, siapa = nm(r);
          return N('Perbandingan kelereng ' + siapa + ' dan adiknya ' + m + ' : ' + n + '. Jumlah kelereng mereka ' + tot + '. Banyak kelereng ' + siapa + ' adalah …', A, [n * k, tot - n, A + k],
            'Satu bagian = jumlah : (' + m + ' + ' + n + ').', ['Satu bagian: ' + tot + ' : ' + (m + n) + ' = ' + k + '.', m + ' × ' + k + ' = ' + A + ' kelereng.'], function (x) { return num(x) + ' kelereng'; });
        },
        function (r) {
          var k = pick(r, [100, 200, 500]), d = ri(r, 2, 12), ans = d * k / 100;
          return N('Denah rumah berskala 1 : ' + k + '. Panjang kamar pada denah ' + d + ' cm. Panjang kamar sebenarnya adalah …', ans, [ans * 10, d * k, ans / 10],
            'Kalikan dengan skala, lalu ubah cm ke m (1 m = 100 cm).', [d + ' × ' + k + ' = ' + rib(d * k) + ' cm = ' + num(ans) + ' m.'], function (x) { return num(x) + ' m'; });
        }
      ],
      [
        function (r) {
          var m, n; do { m = ri(r, 2, 7); n = ri(r, 1, 6); } while (m <= n || gcd(m, n) > 1);
          var k = ri(r, 2, 9) * 1000;
          return N('Uang ' + nm(r) + ' dan kakaknya berbanding ' + n + ' : ' + m + '. Selisih uang mereka ' + rp((m - n) * k) + '. Jumlah uang mereka adalah …', (m + n) * k, [(m - n) * k * 2, m * k, (m + n) * k + k],
            'Satu bagian = selisih : (' + m + ' − ' + n + ').', ['Satu bagian: ' + rp((m - n) * k) + ' : ' + (m - n) + ' = ' + rp(k) + '.', '(' + m + ' + ' + n + ') × ' + rp(k) + ' = ' + rp((m + n) * k) + '.'], rp, 1000);
        },
        function (r) {
          var k = pick(r, [100000, 200000, 250000, 500000]), km = ri(r, 2, 20) * k / 100000, d = km * 100000 / k;
          return N('Jarak sebenarnya dua desa ' + num(km) + ' km. Pada peta berskala 1 : ' + rib(k) + ', jarak kedua desa adalah …', d, [d * 10, d / 10, km * k / 1000],
            'Jarak pada peta = jarak sebenarnya : skala. Ubah km ke cm dulu.', [num(km) + ' km = ' + rib(km * 100000) + ' cm.', rib(km * 100000) + ' : ' + rib(k) + ' = ' + num(d) + ' cm.'], function (x) { return num(x) + ' cm'; });
        }
      ]
    ]
  });

  // ===== SD 12. Bilangan bulat =====
  T.push({
    id: 'sdbulat', nama: 'Bilangan bulat (negatif)', at: 6, label: 'SD kelas 6', sd: true,
    pola: [
      [
        function (r) {
          var a = nz(r, -10, 10), b; do { b = nz(r, -10, 10); } while (b === a);
          var besar = Math.max(a, b);
          return Q('Mana yang lebih besar: ' + num(a) + ' atau ' + num(b) + '?', num(besar), [num(Math.min(a, b)), 'Sama besar'], null,
            'Pada garis bilangan, yang lebih kanan lebih besar. −2 lebih besar daripada −5.', [num(besar) + ' lebih besar.']);
        },
        function (r) {
          var a = nz(r, -15, 15), b = nz(r, -15, 15); if (a > 0 && b > 0) a = -a;
          return N(num(a) + ' + ' + pb(b) + ' = …', a + b, [a - b, -(a + b), Math.abs(a) + Math.abs(b)],
            'Menambah bilangan negatif sama dengan mengurangi.', [num(a) + ' + ' + pb(b) + ' = ' + num(a + b) + '.']);
        }
      ],
      [
        function (r) {
          var a = nz(r, -15, 15), b = nz(r, -15, 15);
          return N(num(a) + ' − ' + pb(b) + ' = …', a - b, [a + b, b - a, -(a + b)],
            'Mengurangi bilangan negatif sama dengan menambah.', [num(a) + ' − ' + pb(b) + ' = ' + num(a - b) + '.']);
        },
        function (r) {
          var a = nz(r, -9, 9), b = nz(r, -9, 9);
          return N(num(a) + ' × ' + pb(b) + ' = …', a * b, [-a * b, a + b, Math.abs(a * b) === a * b ? -a * b - 1 : Math.abs(a * b)],
            'Tanda sama: hasil positif. Tanda berbeda: hasil negatif.', [num(a) + ' × ' + pb(b) + ' = ' + num(a * b) + '.']);
        }
      ],
      [
        function (r) {
          var t0 = ri(r, -8, 5), naik = ri(r, 3, 12), turun = ri(r, 4, 15);
          var ans = t0 + naik - turun;
          return N('Suhu di kota es pada pagi hari ' + num(t0) + ' °C. Siang hari naik ' + naik + ' °C, lalu malam turun ' + turun + ' °C. Suhu malam hari adalah …', ans, [t0 - naik + turun, t0 + naik + turun, -ans === ans ? ans + 2 : -ans],
            'Naik = tambah, turun = kurang.', [num(t0) + ' + ' + naik + ' = ' + num(t0 + naik) + '.', num(t0 + naik) + ' − ' + turun + ' = ' + num(ans) + ' °C.'], function (x) { return num(x) + ' °C'; });
        },
        function (r) {
          var benar = ri(r, 10, 25), salah = ri(r, 2, 10), kosong = ri(r, 1, 5);
          var ans = benar * 4 - salah;
          return N('Dalam lomba, jawaban benar diberi nilai 4, salah diberi nilai −1, dan tidak dijawab 0. ' + nm(r) + ' menjawab benar ' + benar + ' soal, salah ' + salah + ' soal, dan tidak menjawab ' + kosong + ' soal. Nilainya adalah …', ans, [benar * 4 + salah, benar * 4, ans - kosong],
            'Kalikan tiap jenis jawaban dengan nilainya, lalu jumlahkan.', [benar + ' × 4 = ' + benar * 4 + '.', salah + ' × (−1) = −' + salah + '.', benar * 4 + ' − ' + salah + ' = ' + ans + '.']);
        }
      ]
    ]
  });

  // ===== SD 13. Lingkaran =====
  T.push({
    id: 'sdlingkaran', nama: 'Lingkaran: keliling dan luas', at: 6, label: 'SD kelas 6', sd: true,
    pola: [
      [
        function (r) {
          var rr = ri(r, 2, 15);
          if (r() < 0.5) return N('Jari-jari sebuah lingkaran ' + rr + ' cm. Diameternya adalah …', 2 * rr, [rr / 2 % 1 ? rr + 2 : rr / 2, rr * rr, 3 * rr],
            'Diameter = 2 × jari-jari.', ['2 × ' + rr + ' = ' + 2 * rr + ' cm.'], function (x) { return num(x) + ' cm'; });
          return N('Diameter sebuah lingkaran ' + 2 * rr + ' cm. Jari-jarinya adalah …', rr, [4 * rr, 2 * rr + 2, rr + 1],
            'Jari-jari = diameter : 2.', [2 * rr + ' : 2 = ' + rr + ' cm.'], function (x) { return num(x) + ' cm'; });
        },
        function (r) {
          var k = ri(r, 1, 3), rr = 7 * k;
          return N('Keliling lingkaran dengan jari-jari ' + rr + ' cm adalah … (π = ' + PI + ')', 44 * k, [22 * k, 154 * k * k, 88 * k],
            'Keliling = 2 × π × jari-jari.', ['2 × ' + PI + ' × ' + rr + ' = ' + 44 * k + ' cm.'], function (x) { return num(x) + ' cm'; });
        }
      ],
      [
        function (r) {
          var k = ri(r, 1, 3), rr = 7 * k;
          return N('Luas lingkaran dengan jari-jari ' + rr + ' cm adalah … (π = ' + PI + ')', 154 * k * k, [44 * k, 308 * k * k, 616 * k * k],
            'Luas = π × jari-jari × jari-jari.', [PI + ' × ' + rr + ' × ' + rr + ' = ' + 154 * k * k + ' cm².'], function (x) { return u2(x, 'cm'); });
        },
        function (r) {
          var rr = pick(r, [10, 20, 5]);
          return N('Luas lingkaran dengan jari-jari ' + rr + ' cm adalah … (π = 3,14)', rd(3.14 * rr * rr), [rd(2 * 3.14 * rr), rd(3.14 * rr * rr * 2), rd(3.14 * rr * 2 * rr * 2)],
            'Luas = π × jari-jari × jari-jari.', ['3,14 × ' + rr + ' × ' + rr + ' = ' + num(rd(3.14 * rr * rr)) + ' cm².'], function (x) { return u2(x, 'cm'); });
        }
      ],
      [
        function (r) {
          var k = ri(r, 1, 3), d = 14 * k;
          return N('Luas setengah lingkaran dengan diameter ' + d + ' cm adalah … (π = ' + PI + ')', 77 * k * k, [154 * k * k, 22 * k, 308 * k * k],
            'Jari-jari = diameter : 2. Luas setengah lingkaran = ½ × π × r × r.', ['r = ' + 7 * k + ' cm.', '½ × ' + PI + ' × ' + 7 * k + ' × ' + 7 * k + ' = ' + 77 * k * k + ' cm².'], function (x) { return u2(x, 'cm'); });
        },
        function (r) {
          var k = ri(r, 1, 2), d = 7 * k * 2, putaran = ri(r, 10, 50) * 10, kel = 44 * k;
          var cm = kel * putaran;
          return N('Roda sepeda berdiameter ' + d + ' cm berputar ' + putaran + ' kali. Jarak yang ditempuh adalah … (π = ' + PI + ')', cm / 100, [cm, cm / 1000, kel * putaran / 50],
            'Satu putaran = keliling roda. Kalikan dengan banyak putaran, lalu ubah ke meter.', ['Keliling: ' + PI + ' × ' + d + ' = ' + kel + ' cm.', kel + ' × ' + putaran + ' = ' + rib(cm) + ' cm = ' + num(cm / 100) + ' m.'], function (x) { return num(x) + ' m'; });
        }
      ]
    ]
  });

  // ===== SD 14. Rata-rata, median, modus =====
  T.push({
    id: 'sdstat', nama: 'Rata-rata, median, dan modus', at: 6, label: 'SD kelas 6', sd: true,
    pola: [
      [
        function (r) {
          var a = [], i; for (i = 0; i < 4; i++) a.push(ri(r, 5, 10));
          var s = a.reduce(function (x, y) { return x + y; }, 0), last = ri(r, 5, 10); while ((s + last) % 5) last = last >= 10 ? 5 : last + 1;
          a.push(last); s += last;
          return N('Nilai ulangan ' + nm(r) + ': ' + a.join(', ') + '. Rata-ratanya adalah …', s / 5, [s, s / 4 % 1 ? s / 5 + 1 : s / 4, Math.max.apply(null, a)],
            'Rata-rata = jumlah semua nilai : banyak nilai.', ['Jumlah: ' + s + '.', s + ' : 5 = ' + num(s / 5) + '.']);
        },
        function (r) {
          var mode = ri(r, 5, 9), arr = [mode, mode, mode], used = {}; used[mode] = 3;
          while (arr.length < 8) { var v = ri(r, 4, 10); if ((used[v] || 0) < 2 && v !== mode) { used[v] = (used[v] || 0) + 1; arr.push(v); } }
          shuffle(r, arr);
          return N('Modus dari data ' + arr.join(', ') + ' adalah …', mode, [arr[0] === mode ? arr[1] : arr[0], Math.max.apply(null, arr), Math.min.apply(null, arr)],
            'Modus = nilai yang paling sering muncul.', [mode + ' muncul paling sering (3 kali).']);
        }
      ],
      [
        function (r) {
          var a = [], i; for (i = 0; i < 7; i++) a.push(ri(r, 1, 20));
          var m = median(a);
          return N('Median dari data ' + a.join(', ') + ' adalah …', m, [a[3] === m ? m + 1 : a[3], Math.max.apply(null, a), Math.min.apply(null, a)],
            'Urutkan dulu, lalu ambil data yang di tengah.', ['Urut: ' + a.slice().sort(function (x, y) { return x - y; }).join(', ') + '.', 'Tengah: ' + m + '.']);
        },
        function (r) {
          var n = ri(r, 3, 6), m = ri(r, 60, 85), tot = n * m;
          return N('Rata-rata nilai ' + n + ' anak adalah ' + m + '. Jumlah nilai mereka semua adalah …', tot, [m + n, tot / 2, tot + m],
            'Jumlah = rata-rata × banyak data.', [m + ' × ' + n + ' = ' + tot + '.']);
        }
      ],
      [
        function (r) {
          var n = ri(r, 4, 6), m1 = ri(r, 65, 85), d = nz(r, -2, 3), m2 = m1 + d, ans = (n + 1) * m2 - n * m1;
          return N('Rata-rata nilai ' + n + ' anak adalah ' + m1 + '. Setelah nilai ' + nm(r) + ' ditambahkan, rata-ratanya menjadi ' + m2 + '. Nilai ' + 'anak itu adalah …', ans, [m2, m1 + m2, ans + n],
            'Hitung jumlah nilai sebelum dan sesudah, lalu kurangkan.', ['Sebelum: ' + n + ' × ' + m1 + ' = ' + n * m1 + '.', 'Sesudah: ' + (n + 1) + ' × ' + m2 + ' = ' + (n + 1) * m2 + '.', (n + 1) * m2 + ' − ' + n * m1 + ' = ' + ans + '.']);
        },
        function (r) {
          var nilai = [6, 7, 8, 9], f = nilai.map(function () { return ri(r, 1, 6); }), maxF = Math.max.apply(null, f);
          while (f.filter(function (x) { return x === maxF; }).length > 1) { f[f.indexOf(maxF)]++; maxF = Math.max.apply(null, f); }
          var tot = f.reduce(function (s, x) { return s + x; }, 0), mode = nilai[f.indexOf(maxF)];
          return N('Tabel nilai: nilai 6 ada ' + f[0] + ' anak, nilai 7 ada ' + f[1] + ' anak, nilai 8 ada ' + f[2] + ' anak, nilai 9 ada ' + f[3] + ' anak. Modus nilainya adalah …', mode, [maxF, tot, nilai.filter(function (x) { return x !== mode; })[0]],
            'Modus = nilai dengan banyak anak terbanyak (bukan banyak anaknya).', ['Terbanyak: ' + maxF + ' anak dengan nilai ' + mode + '.']);
        }
      ]
    ]
  });

  // =====================================================================
  // Topik dasar kelas 3 (d3: true). Hanya dipakai sebagai bekal: semuanya untuk kelas 4,
  // dan perkalian-pembagian juga untuk kelas 5 (lihat DASAR di bawah).
  // =====================================================================
  function urutTeks(arr) { return arr.map(rib).join(', '); }

  // ===== Dasar 1. Nilai tempat dan membandingkan bilangan =====
  T.push({
    id: 'sd3nilai', nama: 'Nilai tempat dan membandingkan bilangan', at: 3, label: 'Dasar kelas 3', sd: true, d3: true,
    pola: [
      [
        function (r) {
          var rt = ri(r, 1, 9), pl = ri(r, 0, 9), st = ri(r, 0, 9), a = rt * 100 + pl * 10 + st;
          return N(rt + ' ratusan + ' + pl + ' puluhan + ' + st + ' satuan = …', a, [rt + pl + st, st * 100 + pl * 10 + rt === a ? a + 10 : st * 100 + pl * 10 + rt, a + 100],
            'Ratusan × 100, puluhan × 10, satuan × 1, lalu jumlahkan.', [rt + ' × 100 = ' + rt * 100 + ', ' + pl + ' × 10 = ' + pl * 10 + ', ' + st + ' × 1 = ' + st + '.', 'Jumlahnya ' + a + '.']);
        },
        function (r) {
          var a = ri(r, 100, 999), b; do { b = ri(r, 100, 999); } while (b === a);
          var besar = Math.max(a, b);
          return Q('Bilangan yang lebih besar antara ' + a + ' dan ' + b + ' adalah …', String(besar), [String(Math.min(a, b)), 'Sama besar'], function (j) { return String(besar + j * 10); },
            'Bandingkan ratusan dulu; kalau sama, bandingkan puluhan, lalu satuan.', [besar + ' lebih besar dari ' + Math.min(a, b) + '.']);
        },
        function (r) {
          var a = ri(r, 1, 9) * 100 + ri(r, 1, 9) * 10 + ri(r, 1, 9), d = Math.floor(a / 10) % 10;
          return N('Angka ' + d + ' pada bilangan ' + a + ' bernilai …', d * 10, [d, d * 100, d + 10],
            'Angka di tengah bilangan tiga angka ada di posisi puluhan.', ['Angka ' + d + ' ada di posisi puluhan, nilainya ' + d + ' × 10 = ' + d * 10 + '.']);
        }
      ],
      [
        function (r) {
          var a = ri(r, 1000, 9999), pos = pick(r, [['ribuan', 1000], ['ratusan', 100]]), d;
          do { a = ri(r, 1000, 9999); d = Math.floor(a / pos[1]) % 10; } while (d === 0);
          return N('Nilai angka ' + d + ' pada bilangan ' + rib(a) + ' (posisi ' + pos[0] + ') adalah …', d * pos[1], [d, d * pos[1] / 10, d * pos[1] * 10],
            'Nilai angka = angka × nilai posisinya.', [d + ' × ' + rib(pos[1]) + ' = ' + rib(d * pos[1]) + '.']);
        },
        function (r) {
          var arr = [], x; while (arr.length < 4) { x = ri(r, 1000, 9999); if (arr.indexOf(x) < 0) arr.push(x); }
          var naik = arr.slice().sort(function (a, b) { return a - b; });
          var salah1 = naik.slice().reverse(), salah2 = [naik[1], naik[0], naik[2], naik[3]], salah3 = [naik[0], naik[2], naik[1], naik[3]];
          return Q('Urutan dari yang terkecil: ' + urutTeks(arr) + ' adalah …', urutTeks(naik), [urutTeks(salah1), urutTeks(salah2), urutTeks(salah3)], null,
            'Bandingkan ribuan dulu, lalu ratusan, puluhan, dan satuan.', ['Urutan naik: ' + urutTeks(naik) + '.']);
        },
        function (r) {
          var a = ri(r, 2, 9) * 100, s = pick(r, [5, 10, 25, 50, 100]);
          var ans = a + 4 * s;
          return N('Lanjutkan pola: ' + [a, a + s, a + 2 * s, a + 3 * s].map(rib).join(', ') + ', …', ans, [a + 3 * s + 1, a + 5 * s, a + 3 * s + 10 === ans ? ans + 5 : a + 3 * s + 10],
            'Cari selisih dua bilangan berurutan, lalu tambahkan lagi.', ['Setiap langkah bertambah ' + s + '.', rib(a + 3 * s) + ' + ' + s + ' = ' + rib(ans) + '.'], rib);
        }
      ],
      [
        function (r) {
          var a = ri(r, 1000, 9999), sat = pick(r, [10, 100]), nama = sat === 10 ? 'puluhan' : 'ratusan';
          var ans = Math.round(a / sat) * sat, lain = (Math.round(a / sat) === Math.floor(a / sat) ? Math.ceil(a / sat + 0.001) : Math.floor(a / sat)) * sat;
          return N('Hasil pembulatan ' + rib(a) + ' ke ' + nama + ' terdekat adalah …', ans, [lain, Math.round(a / 1000) * 1000 === ans ? ans + sat * 2 : Math.round(a / 1000) * 1000, ans - sat * 2],
            'Lihat angka di kanan posisi ' + nama + ': 5 ke atas dibulatkan naik, di bawah 5 turun.', [rib(a) + ' dibulatkan ke ' + nama + ' terdekat menjadi ' + rib(ans) + '.'], rib, sat);
        },
        function (r) {
          var dig; do { dig = [ri(r, 1, 9), ri(r, 0, 9), ri(r, 0, 9), ri(r, 0, 9)]; } while (new Set(dig).size < 4);
          var besar = Number(dig.slice().sort(function (a, b) { return b - a; }).join(''));
          var kecilArr = dig.slice().sort(function (a, b) { return a - b; }); if (kecilArr[0] === 0) { var i = 1; while (kecilArr[i] === 0) i++; kecilArr[0] = kecilArr[i]; kecilArr[i] = 0; }
          var kecil = Number(kecilArr.join(''));
          return N('Dari angka ' + dig.join(', ') + ', bilangan empat angka terbesar yang bisa disusun (tiap angka dipakai sekali) adalah …', besar, [kecil, Number(dig.join('')) === besar ? besar - 9 : Number(dig.join('')), Number(String(besar).split('').reverse().join('')) >= 1000 ? Number(String(besar).split('').reverse().join('')) : besar - 90],
            'Taruh angka terbesar di posisi ribuan, lalu angka berikutnya di ratusan, dan seterusnya.', ['Urutkan angka dari yang terbesar: ' + String(besar).split('').join(', ') + '.', 'Bilangannya ' + rib(besar) + '.'], rib);
        },
        function (r) {
          var a = ri(r, 2000, 8000), sel = pick(r, [100, 1000]), nama = sel === 100 ? 'seratus' : 'seribu';
          var lebih = r() < 0.5, ans = lebih ? a + sel : a - sel;
          return N('Bilangan yang ' + nama + ' ' + (lebih ? 'lebih' : 'kurang') + ' dari ' + rib(a) + ' adalah …', ans, [lebih ? a - sel : a + sel, lebih ? a + sel / 10 : a - sel / 10, lebih ? a + sel * 10 : a - sel * 10],
            (lebih ? 'Tambahkan ' : 'Kurangkan ') + rib(sel) + '.', [rib(a) + (lebih ? ' + ' : ' − ') + rib(sel) + ' = ' + rib(ans) + '.'], rib);
        }
      ]
    ]
  });

  // ===== Dasar 2. Penjumlahan dan pengurangan =====
  T.push({
    id: 'sd3tambah', nama: 'Penjumlahan dan pengurangan', at: 3, label: 'Dasar kelas 3', sd: true, d3: true,
    pola: [
      [
        function (r) {
          var a = ri(r, 20, 79), b = ri(r, 11, 99 - a);
          return N(a + ' + ' + b + ' = …', a + b, [a + b - 10, a + b + 10, Math.abs(a - b)],
            'Jumlahkan satuan dulu, lalu puluhan.', [a + ' + ' + b + ' = ' + (a + b) + '.']);
        },
        function (r) {
          var a = ri(r, 40, 99), b = ri(r, 11, a - 10);
          return N(a + ' − ' + b + ' = …', a - b, [a - b + 10, a + b, a - b - 1],
            'Kurangkan satuan dulu, pinjam dari puluhan bila perlu.', [a + ' − ' + b + ' = ' + (a - b) + '.']);
        }
      ],
      [
        function (r) {
          var a = ri(r, 120, 599), b = ri(r, 105, 399);
          return N(a + ' + ' + b + ' = …', a + b, [a + b - 10, a + b + 100, a + b - 100],
            'Jumlahkan bersusun: satuan, puluhan, lalu ratusan. Jangan lupa menyimpan.', [a + ' + ' + b + ' = ' + (a + b) + '.']);
        },
        function (r) {
          var a = ri(r, 400, 999), b = ri(r, 105, a - 50);
          return N(a + ' − ' + b + ' = …', a - b, [a - b + 10, a - b - 100 > 0 ? a - b - 100 : a - b + 100, a - b + 1],
            'Kurangkan bersusun dari satuan, pinjam bila angka atas lebih kecil.', [a + ' − ' + b + ' = ' + (a - b) + '.']);
        },
        function (r) {
          var b = ri(r, 25, 300), ans = ri(r, 30, 500), c = ans + b;
          return N('… + ' + b + ' = ' + c, ans, [c + b, ans + 10, ans - 10],
            'Bilangan yang hilang = ' + c + ' − ' + b + '.', [c + ' − ' + b + ' = ' + ans + '.']);
        }
      ],
      [
        function (r) {
          var awal = ri(r, 200, 600), beli = ri(r, 50, 300), jual = ri(r, 100, awal + beli - 20);
          var ans = awal + beli - jual;
          return N('Toko ' + nm(r) + ' punya ' + awal + ' buku tulis. Datang lagi ' + beli + ' buku, lalu terjual ' + jual + ' buku. Sisa buku tulis ada …', ans, [awal + beli, awal - jual + beli + 10, awal + beli + jual],
            'Tambahkan yang datang, lalu kurangkan yang terjual.', [awal + ' + ' + beli + ' = ' + (awal + beli) + '.', (awal + beli) + ' − ' + jual + ' = ' + ans + ' buku.'], function (x) { return num(x) + ' buku'; });
        },
        function (r) {
          var a = ri(r, 1200, 4999), b = ri(r, 1100, 4000);
          return N(rib(a) + ' + ' + rib(b) + ' = …', a + b, [a + b - 100, a + b + 1000, a + b - 10],
            'Jumlahkan bersusun dari satuan sampai ribuan.', [rib(a) + ' + ' + rib(b) + ' = ' + rib(a + b) + '.'], rib, 10);
        },
        function (r) {
          var harga = ri(r, 3, 18) * 500, bayar = harga <= 5000 ? 5000 : harga <= 10000 ? 10000 : 20000;
          if (bayar === harga) bayar *= 2;
          return N(nm(r) + ' membeli mainan seharga ' + rp(harga) + ' dan membayar dengan uang ' + rp(bayar) + '. Uang kembaliannya …', bayar - harga, [bayar + harga, bayar - harga + 500, bayar - harga - 500 > 0 ? bayar - harga - 500 : bayar - harga + 1000],
            'Kembalian = uang yang dibayarkan − harga.', [rp(bayar) + ' − ' + rp(harga) + ' = ' + rp(bayar - harga) + '.'], rp, 500);
        }
      ]
    ]
  });

  // ===== Dasar 3. Perkalian dan pembagian =====
  T.push({
    id: 'sd3kali', nama: 'Perkalian dan pembagian dasar', at: 3, label: 'Dasar kelas 3', sd: true, d3: true,
    pola: [
      [
        function (r) {
          var a = ri(r, 2, 9), b = ri(r, 2, 9);
          return N(a + ' × ' + b + ' = …', a * b, [a + b, a * b + a, a * b - b],
            'Perkalian adalah penjumlahan berulang.', [a + ' × ' + b + ' = ' + a * b + '.']);
        },
        function (r) {
          var b = ri(r, 2, 9), q = ri(r, 2, 9), a = b * q;
          return N(a + ' : ' + b + ' = …', q, [q + 1, q - 1 > 0 ? q - 1 : q + 2, a - b],
            'Cari bilangan yang jika dikali ' + b + ' hasilnya ' + a + '.', [b + ' × ' + q + ' = ' + a + ', jadi ' + a + ' : ' + b + ' = ' + q + '.']);
        },
        function (r) {
          var a = ri(r, 2, 9), n = ri(r, 3, 6);
          var deret = []; for (var i = 0; i < n; i++) deret.push(a);
          return N(deret.join(' + ') + ' = … × ' + a, n, [a, n + 1, n * a],
            'Hitung berapa kali ' + a + ' dijumlahkan.', [a + ' dijumlahkan ' + n + ' kali sama dengan ' + n + ' × ' + a + '.']);
        }
      ],
      [
        function (r) {
          var a = ri(r, 11, 30), b = ri(r, 2, 6);
          return N(a + ' × ' + b + ' = …', a * b, [a * b + 10, a + b, a * b - b],
            'Pecah ' + a + ' menjadi puluhan dan satuan, kalikan masing-masing.', [Math.floor(a / 10) * 10 + ' × ' + b + ' = ' + Math.floor(a / 10) * 10 * b + ', ' + a % 10 + ' × ' + b + ' = ' + (a % 10) * b + '.', 'Jumlah: ' + a * b + '.']);
        },
        function (r) {
          var kotak = ri(r, 3, 9), isi = ri(r, 4, 9);
          return N('Ada ' + kotak + ' kotak pensil. Setiap kotak berisi ' + isi + ' pensil. Banyak pensil seluruhnya …', kotak * isi, [kotak + isi, kotak * isi + isi, kotak * isi - kotak],
            'Banyak kotak × isi tiap kotak.', [kotak + ' × ' + isi + ' = ' + kotak * isi + ' pensil.'], function (x) { return num(x) + ' pensil'; });
        },
        function (r) {
          var anak = ri(r, 3, 8), per = ri(r, 3, 9), tot = anak * per;
          return N(tot + ' kelereng dibagi sama banyak kepada ' + anak + ' anak. Setiap anak mendapat …', per, [per + 1, tot - anak, anak],
            'Bagi semua kelereng dengan banyak anak.', [tot + ' : ' + anak + ' = ' + per + ' kelereng.'], function (x) { return num(x) + ' kelereng'; });
        }
      ],
      [
        function (r) {
          var b = ri(r, 3, 9), q = ri(r, 12, 40), a = b * q;
          return N(a + ' : ' + b + ' = …', q, [q + 1, q - 1, q + 10],
            'Bagi bertahap: puluhan dulu, lalu satuan.', [b + ' × ' + q + ' = ' + a + ', jadi ' + a + ' : ' + b + ' = ' + q + '.']);
        },
        function (r) {
          var harga = ri(r, 2, 9) * 500, n = ri(r, 3, 8), uang = harga * n + ri(r, 1, 4) * 1000;
          var sisa = uang - harga * n;
          return N(nm(r) + ' membawa ' + rp(uang) + ' dan membeli ' + n + ' buku seharga ' + rp(harga) + ' per buku. Sisa uangnya …', sisa, [harga * n, uang - harga, sisa + harga],
            'Hitung harga semua buku (kali), lalu kurangkan dari uang yang dibawa.', [n + ' × ' + rp(harga) + ' = ' + rp(harga * n) + '.', rp(uang) + ' − ' + rp(harga * n) + ' = ' + rp(sisa) + '.'], rp, 500);
        },
        function (r) {
          var a = ri(r, 2, 9), b = ri(r, 2, 9), c = ri(r, 2, 9);
          var ans = a * b + c;
          return N(a + ' × ' + b + ' + ' + c + ' = …', ans, [a * (b + c), a + b + c, ans + a],
            'Kerjakan perkalian dulu, baru penjumlahan.', [a + ' × ' + b + ' = ' + a * b + '.', a * b + ' + ' + c + ' = ' + ans + '.']);
        }
      ]
    ]
  });

  // ===== Dasar 4. Mengenal pecahan =====
  T.push({
    id: 'sd3pecah', nama: 'Mengenal pecahan', at: 3, label: 'Dasar kelas 3', sd: true, d3: true,
    pola: [
      [
        function (r) {
          var d = pick(r, [2, 3, 4, 5, 6, 8]), n = ri(r, 1, d - 1);
          return Q('Sebuah roti dipotong menjadi ' + d + ' bagian sama besar. Diambil ' + n + ' bagian. Bagian yang diambil adalah …', frr(n, d), [frr(d, n), frr(d - n, d) === frr(n, d) ? frr(n, d + 1) : frr(d - n, d), frr(n, d + n)], function (j) { return frr(n, d + j + 1); },
            'Pembilang = bagian yang diambil, penyebut = banyak semua bagian.', ['Diambil ' + n + ' dari ' + d + ' bagian, jadi ' + frr(n, d) + '.']);
        },
        function (r) {
          var d = pick(r, [2, 3, 4, 5, 6, 8, 10]);
          var kata = { 2: 'seperdua', 3: 'sepertiga', 4: 'seperempat', 5: 'seperlima', 6: 'seperenam', 8: 'seperdelapan', 10: 'sepersepuluh' };
          return Q('Pecahan "' + kata[d] + '" ditulis …', frr(1, d), [frr(d, 1), frr(1, d + 1), frr(1, d - 1 > 1 ? d - 1 : d + 2)], null,
            'Seper… berarti pembilangnya 1.', [kata[d] + ' = ' + frr(1, d) + '.']);
        }
      ],
      [
        function (r) {
          var a = pick(r, [2, 3, 4, 5, 6, 8]), b; do { b = pick(r, [2, 3, 4, 5, 6, 8]); } while (b === a);
          var besar = a < b ? a : b;
          return Q('Mana yang lebih besar: ' + frr(1, a) + ' atau ' + frr(1, b) + '?', frr(1, besar), [frr(1, besar === a ? b : a), 'Sama besar'], null,
            'Pembilangnya sama-sama 1. Makin besar penyebut, makin kecil bagiannya.', ['Penyebut ' + besar + ' lebih kecil, jadi ' + frr(1, besar) + ' lebih besar.']);
        },
        function (r) {
          var d = pick(r, [2, 3, 4, 5]), k = ri(r, 2, 6), tot = d * k;
          return N(frr(1, d) + ' dari ' + tot + ' kelereng adalah …', k, [tot - k, d, k + 1],
            'Bagi ' + tot + ' menjadi ' + d + ' kelompok sama banyak.', [tot + ' : ' + d + ' = ' + k + ' kelereng.'], function (x) { return num(x) + ' kelereng'; });
        },
        function (r) {
          var d = pick(r, [5, 6, 7, 8, 9, 10]), a = ri(r, 1, d - 2), b = ri(r, 1, d - a - 1);
          return Q(frr(a, d) + ' + ' + frr(b, d) + ' = …', frr(a + b, d), [frr(a + b, d + d), frr(a + b + 1, d), frr(a * b, d)], function (j) { return frr(a + b + j + 1, d); },
            'Penyebut sama: jumlahkan pembilangnya saja.', [a + ' + ' + b + ' = ' + (a + b) + ', jadi ' + frr(a + b, d) + '.']);
        }
      ],
      [
        function (r) {
          var d = pick(r, [3, 4, 5]), n = ri(r, 2, d - 1 < 2 ? 2 : d - 1), k = ri(r, 2, 6), tot = d * k;
          if (n >= d) n = d - 1;
          return N(frr(n, d) + ' dari ' + tot + ' apel adalah …', n * k, [k, tot - n * k === n * k ? n * k + k : tot - n * k, n * tot],
            'Bagi dulu dengan penyebut, lalu kali dengan pembilang.', [tot + ' : ' + d + ' = ' + k + '.', k + ' × ' + n + ' = ' + n * k + ' apel.'], function (x) { return num(x) + ' apel'; });
        },
        function (r) {
          var d = pick(r, [4, 6, 8, 10]), a = ri(r, 2, d - 1), b = ri(r, 1, a - 1);
          return Q(frr(a, d) + ' − ' + frr(b, d) + ' = …', frr(a - b, d), [frr(a - b, d - 1), frr(a + b, d), frr(a - b, d + d)], function (j) { return frr(a - b + j, d); },
            'Penyebut sama: kurangkan pembilangnya saja.', [a + ' − ' + b + ' = ' + (a - b) + ', jadi ' + frr(a - b, d) + '.']);
        },
        function (r) {
          var d = pick(r, [5, 7, 8, 9]), arr = [], x; while (arr.length < 3) { x = ri(r, 1, d - 1); if (arr.indexOf(x) < 0) arr.push(x); }
          var naik = arr.slice().sort(function (a, b) { return a - b; });
          var t = function (l) { return l.map(function (n) { return frr(n, d); }).join(', '); };
          return Q('Urutan dari yang terkecil: ' + t(arr) + ' adalah …', t(naik), [t(naik.slice().reverse()), t([naik[1], naik[0], naik[2]]), t([naik[0], naik[2], naik[1]])], null,
            'Penyebutnya sama, jadi urutkan pembilangnya.', ['Urutan pembilang: ' + naik.join(', ') + '.']);
        }
      ]
    ]
  });

  // ===== Dasar 5. Waktu dan uang =====
  T.push({
    id: 'sd3waktu', nama: 'Waktu dan uang', at: 3, label: 'Dasar kelas 3', sd: true, d3: true,
    pola: [
      [
        function (r) {
          var h = ri(r, 2, 6);
          return N(h + ' jam = … menit', h * 60, [h * 100, h * 10, h * 60 + 60],
            '1 jam = 60 menit.', [h + ' × 60 = ' + h * 60 + ' menit.'], function (x) { return num(x) + ' menit'; });
        },
        function (r) {
          var n = ri(r, 2, 9);
          return N(n + ' minggu = … hari', n * 7, [n * 5, n * 7 + 7, n * 10],
            '1 minggu = 7 hari.', [n + ' × 7 = ' + n * 7 + ' hari.'], function (x) { return num(x) + ' hari'; });
        },
        function (r) {
          var a = pick(r, [2000, 5000, 10000]), b = pick(r, [1000, 2000, 5000]), c = pick(r, [500, 1000]);
          var tot = a + b + c;
          return N(nm(r) + ' punya uang ' + rp(a) + ', ' + rp(b) + ', dan ' + rp(c) + '. Jumlah uangnya …', tot, [a + b, tot + 1000, tot - 500],
            'Jumlahkan semua uang.', [rp(a) + ' + ' + rp(b) + ' + ' + rp(c) + ' = ' + rp(tot) + '.'], rp, 500);
        }
      ],
      [
        function (r) {
          var j = ri(r, 6, 14), m = pick(r, [0, 15, 30, 45]), lama = pick(r, [30, 45, 75, 90, 105, 120]);
          var tot = j * 60 + m + lama, jj = Math.floor(tot / 60), mm = tot % 60;
          var jam = function (h, mi) { return ('0' + h).slice(-2) + '.' + ('0' + mi).slice(-2); };
          return Q(nm(r) + ' mulai belajar pukul ' + jam(j, m) + ' selama ' + lama + ' menit. Ia selesai pukul …', jam(jj, mm), [jam(j + 1, m), jam(jj + 1, mm), jam(j, (m + lama) % 60 === mm ? (mm + 15) % 60 : (m + lama) % 60)], function (k) { var t2 = tot + k * 15; return jam(Math.floor(t2 / 60), t2 % 60); },
            'Ubah lama belajar menjadi jam dan menit, lalu tambahkan.', [lama + ' menit = ' + Math.floor(lama / 60) + ' jam ' + lama % 60 + ' menit.', jam(j, m) + ' + ' + lama + ' menit = ' + jam(jj, mm) + '.']);
        },
        function (r) {
          var j1 = ri(r, 7, 10), j2 = j1 + ri(r, 2, 6), m = pick(r, [0, 30]);
          var jam = function (h, mi) { return ('0' + h).slice(-2) + '.' + ('0' + mi).slice(-2); };
          return N('Sekolah dimulai pukul ' + jam(j1, m) + ' dan selesai pukul ' + jam(j2, m) + '. Lama di sekolah …', j2 - j1, [j2 - j1 + 1, j2 - j1 + 2, j2 - j1 - 1],
            'Kurangkan jam selesai dengan jam mulai.', [j2 + ' − ' + j1 + ' = ' + (j2 - j1) + ' jam.'], function (x) { return num(x) + ' jam'; });
        },
        function (r) {
          var harga = ri(r, 2, 9) * 1000 + pick(r, [0, 500]), n = ri(r, 2, 5);
          return N('Harga 1 bungkus roti ' + rp(harga) + '. Harga ' + n + ' bungkus roti …', harga * n, [harga + n, harga * n + harga, harga * (n - 1)],
            'Harga satu × banyak bungkus.', [n + ' × ' + rp(harga) + ' = ' + rp(harga * n) + '.'], rp, 500);
        }
      ],
      [
        function (r) {
          var h = ri(r, 1, 3), m = pick(r, [15, 20, 30, 45]);
          return N(h + ' jam ' + m + ' menit = … menit', h * 60 + m, [h * 100 + m, h * 60, h * 60 + m + 60],
            'Ubah jam menjadi menit, lalu tambahkan menitnya.', [h + ' × 60 = ' + h * 60 + ' menit.', h * 60 + ' + ' + m + ' = ' + (h * 60 + m) + ' menit.'], function (x) { return num(x) + ' menit'; });
        },
        function (r) {
          var a = ri(r, 2, 6) * 1000 + pick(r, [0, 500]), b = ri(r, 1, 5) * 1000 + pick(r, [0, 500]), bayar = a + b <= 10000 ? 10000 : 20000;
          var kemb = bayar - a - b;
          return N(nm(r) + ' membeli buku ' + rp(a) + ' dan pensil ' + rp(b) + ', lalu membayar ' + rp(bayar) + '. Kembaliannya …', kemb, [a + b, bayar - a, kemb + 500],
            'Jumlahkan harga belanjaan, lalu kurangkan dari uang yang dibayar.', [rp(a) + ' + ' + rp(b) + ' = ' + rp(a + b) + '.', rp(bayar) + ' − ' + rp(a + b) + ' = ' + rp(kemb) + '.'], rp, 500);
        },
        function (r) {
          var hari = pick(r, ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']), n = ri(r, 8, 20);
          var H = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'], i = H.indexOf(hari), ans = H[(i + n) % 7];
          return Q('Hari ini hari ' + hari + '. ' + n + ' hari lagi adalah hari …', ans, [H[(i + n + 1) % 7], H[(i + n + 6) % 7], H[(i + n + 2) % 7]], null,
            'Setiap 7 hari, harinya kembali sama.', [n + ' = ' + Math.floor(n / 7) + ' minggu ' + n % 7 + ' hari.', 'Dari ' + hari + ' maju ' + n % 7 + ' hari: ' + ans + '.']);
        }
      ]
    ]
  });

  // ===== Dasar 6. Bangun datar dan panjang =====
  T.push({
    id: 'sd3bangun', nama: 'Bangun datar dan mengukur panjang', at: 3, label: 'Dasar kelas 3', sd: true, d3: true,
    pola: [
      [
        function (r) {
          var b = pick(r, [['segitiga', 3], ['persegi', 4], ['persegi panjang', 4], ['segi lima', 5], ['segi enam', 6]]);
          return N('Banyak sisi bangun ' + b[0] + ' adalah …', b[1], [b[1] + 1, b[1] - 1, b[1] * 2],
            'Hitung garis lurus yang membatasi bangun itu.', ['Bangun ' + b[0] + ' punya ' + b[1] + ' sisi.'], function (x) { return num(x) + ' sisi'; });
        },
        function (r) {
          var m = ri(r, 2, 9);
          return N(m + ' m = … cm', m * 100, [m * 10, m * 1000, m * 100 + 10],
            '1 m = 100 cm.', [m + ' × 100 = ' + m * 100 + ' cm.'], function (x) { return num(x) + ' cm'; });
        }
      ],
      [
        function (r) {
          var s = ri(r, 3, 15);
          return N('Keliling persegi dengan sisi ' + s + ' cm adalah …', 4 * s, [s * s, 2 * s, 4 * s + 4],
            'Keliling = jumlah semua sisi. Persegi punya 4 sisi sama panjang.', ['4 × ' + s + ' = ' + 4 * s + ' cm.'], function (x) { return num(x) + ' cm'; });
        },
        function (r) {
          var a = ri(r, 3, 12), b = ri(r, 4, 14), c = ri(r, Math.abs(a - b) + 1, a + b - 1);
          return N('Sisi-sisi sebuah segitiga panjangnya ' + a + ' cm, ' + b + ' cm, dan ' + c + ' cm. Kelilingnya …', a + b + c, [a + b, a * b, a + b + c + 1],
            'Keliling = jumlah semua sisi.', [a + ' + ' + b + ' + ' + c + ' = ' + (a + b + c) + ' cm.'], function (x) { return num(x) + ' cm'; });
        },
        function (r) {
          var m = ri(r, 1, 4), cm = ri(r, 5, 95);
          return N(m + ' m ' + cm + ' cm = … cm', m * 100 + cm, [m + cm, m * 10 + cm, m * 1000 + cm],
            'Ubah meter menjadi cm, lalu tambahkan.', [m + ' m = ' + m * 100 + ' cm.', m * 100 + ' + ' + cm + ' = ' + (m * 100 + cm) + ' cm.'], function (x) { return num(x) + ' cm'; });
        }
      ],
      [
        function (r) {
          var p = ri(r, 6, 20), l = ri(r, 2, p - 1);
          return N('Keliling persegi panjang dengan panjang ' + p + ' cm dan lebar ' + l + ' cm adalah …', 2 * (p + l), [p * l, p + l, 2 * p + l],
            'Keliling persegi panjang = 2 × (panjang + lebar).', [p + ' + ' + l + ' = ' + (p + l) + '.', '2 × ' + (p + l) + ' = ' + 2 * (p + l) + ' cm.'], function (x) { return num(x) + ' cm'; });
        },
        function (r) {
          var k = 4 * ri(r, 3, 15);
          return N('Keliling sebuah persegi ' + k + ' cm. Panjang sisinya …', k / 4, [k / 2, k - 4, k / 4 + 2],
            'Persegi punya 4 sisi sama panjang, jadi bagi keliling dengan 4.', [k + ' : 4 = ' + k / 4 + ' cm.'], function (x) { return num(x) + ' cm'; });
        },
        function (r) {
          var p = ri(r, 3, 9), l = ri(r, 2, p - 1);
          return N('Sebuah persegi panjang digambar di kertas berpetak. Panjangnya ' + p + ' petak dan lebarnya ' + l + ' petak. Banyak petak di dalamnya …', p * l, [2 * (p + l), p + l, p * l + p],
            'Hitung petak tiap baris, lalu kali dengan banyak baris.', [p + ' × ' + l + ' = ' + p * l + ' petak.'], function (x) { return num(x) + ' petak'; });
        }
      ]
    ]
  });

  // ---------- pembuat soal ----------
  function build(topicId, tier, tpl, seed) {
    var t = byId[topicId], list = t.pola[tier - 1];
    if (tpl == null || tpl >= list.length) tpl = seed % list.length;
    var r = rng(seed * 7919 + tier * 131 + tpl * 17 + topicId.length);
    var raw = list[tpl](r);
    var key = function (h) { return String(h).replace(/<[^>]+>/g, '|').replace(/\s+/g, ''); };
    var opts = [raw.a], seen = {}; seen[key(raw.a)] = 1;
    (raw.w || []).forEach(function (w) { if (w != null && !seen[key(w)] && opts.length < 4 && String(w).indexOf('NaN') < 0 && String(w).indexOf('Infinity') < 0) { seen[key(w)] = 1; opts.push(w); } });
    var k = 1, guard = 0;
    while (opts.length < 4 && raw.fill && guard++ < 60) { var f = raw.fill(k++); if (f != null && !seen[key(f)]) { seen[key(f)] = 1; opts.push(f); } }
    shuffle(r, opts);
    return { id: topicId + '|' + tier + '|' + tpl + '|' + seed, topic: topicId, tier: tier, q: raw.q, o: opts, a: opts.indexOf(raw.a), h: raw.h, p: raw.p || [] };
  }
  function fromId(id) { var s = id.split('|'); return build(s[0], +s[1], +s[2], +s[3]); }
  function random(topicId, tier) {
    var list = byId[topicId].pola[tier - 1], tpl = Math.floor(Math.random() * list.length);
    return build(topicId, tier, tpl, Math.floor(Math.random() * 1e9));
  }
  var byId = {};
  T.forEach(function (t) { byId[t.id] = t; });
  // topik yang sudah dipelajari: semester 1 kelas sekarang sudah lewat
  // SD (kelas 4–6) memakai topik SD; kelas 4 ditambah topik dasar kelas 3, kelas 5 ditambah perkalian-pembagian. Kelas 7 dan 8 baru melewati sedikit topik SMP, jadi ditambah
  // topik dasar SD yang menjadi bekal materi SMP. Kelas 9 ke atas memakai topik SMP/SMA saja.
  var DASAR = {
    4: ['sd3nilai', 'sd3tambah', 'sd3kali', 'sd3pecah', 'sd3waktu', 'sd3bangun'],
    5: ['sd3kali'],
    7: ['sdkpk', 'sdpecah2', 'sdsudut', 'sdvolume', 'sdkecepatan', 'sdskala', 'sdbulat', 'sdlingkaran', 'sdstat'],
    8: ['sdkpk', 'sdpecah2', 'sdskala', 'sdlingkaran']
  };
  // Topik yang di tes awal cukup 1 soal (materi lama). Kelas 6: 6 topik kelas 4 ditambah
  // sudut dan volume kelas 5, supaya tes awal 14 topik tetap 20 soal.
  // Kelas 10–12: materi SMP yang paling lama cukup 1 soal supaya tes awal tetap 20 soal.
  var SMP78 = ['hitung', 'persen', 'aljabar', 'linear', 'pythagoras', 'datar', 'ruang', 'data'];
  var SATU = {
    6: ['sdcacah', 'sdpecah', 'sdukur', 'sdkeliling', 'sddata', 'sdkpk', 'sdsudut', 'sdvolume'],
    10: ['hitung', 'persen'],
    11: SMP78,
    12: SMP78
  };
  function satuSoal(kelas) { return (SATU[kelas] || []).slice(); }
  function topicsFor(kelas) {
    var dasar = DASAR[kelas] || [];
    var bekal = T.filter(function (t) { return dasar.indexOf(t.id) >= 0; });
    if (kelas <= 6) return bekal.concat(T.filter(function (t) { return t.sd && !t.d3 && t.at <= kelas; }));
    return bekal.concat(T.filter(function (t) { return !t.sd && t.at <= kelas; }));
  }

  return { topics: T, byId: byId, build: build, fromId: fromId, random: random, topicsFor: topicsFor, satuSoal: satuSoal, num: num };
})();
if (typeof module !== 'undefined') module.exports = SOAL;
