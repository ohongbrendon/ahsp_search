// Koreksi salah ketik: mencari kata di data yang paling mirip dengan kata yang diketik.
window.Koreksi = (function () {
  "use strict";

  // Huruf yang sering tertukar dihitung setengah kesalahan
  var MIRIP = {};
  ["fp", "fv", "pv", "ck", "kq", "cq", "sz", "jz", "iy", "ae", "ai", "ei", "ou", "au", "dt", "bp", "gk", "cs"].forEach(function (p) {
    MIRIP[p] = MIRIP[p.charAt(1) + p.charAt(0)] = true;
  });

  // Jarak edit, termasuk dua huruf bersebelahan yang tertukar; berhenti bila melewati batas
  function jarak(a, b, batas) {
    var n = a.length, m = b.length, d = [], i, j;
    if (Math.abs(n - m) > batas * 2) return 99;
    for (i = 0; i <= n; i++) { d[i] = [i]; }
    for (j = 0; j <= m; j++) d[0][j] = j;
    for (i = 1; i <= n; i++) {
      var min = 99, x = a.charAt(i - 1);
      for (j = 1; j <= m; j++) {
        var y = b.charAt(j - 1);
        var v = Math.min(
          d[i - 1][j] + (i > 1 && x === a.charAt(i - 2) ? 0.5 : 1),  // huruf berlebih (dobel = setengah)
          d[i][j - 1] + (j > 1 && y === b.charAt(j - 2) ? 0.5 : 1),  // huruf kurang
          d[i - 1][j - 1] + (x === y ? 0 : MIRIP[x + y] ? 0.5 : 1));
        if (i > 1 && j > 1 && x === b.charAt(j - 2) && y === a.charAt(i - 2)) v = Math.min(v, d[i - 2][j - 2] + 0.75);
        d[i][j] = v;
        if (v < min) min = v;
      }
      if (min > batas + 1) return 99;
    }
    return d[n][m];
  }

  function urutHuruf(s) { return s.split("").sort().join(""); }
  function batasUntuk(kata) { return kata.length <= 4 ? 1 : kata.length <= 7 ? 1.5 : 2.5; }

  // teks: daftar [tulisan, bobot]
  function kamus(teks) {
    var f = Object.create(null);
    teks.forEach(function (t) {
      (t[0].match(/[a-z]{3,}/g) || []).forEach(function (w) { f[w] = (f[w] || 0) + t[1]; });
    });
    return f;
  }

  // Calon pengganti, terbaik dulu. Kata yang sering muncul di data didahulukan.
  // baku(kata): ejaan utama dari kelompok sinonimnya, agar sinonim tidak muncul dobel
  function calon(kata, f, baku) {
    var batas = batasUntuk(kata), acak = urutHuruf(kata), out = [], ada = {};
    Object.keys(f).forEach(function (w) {
      if (w.length < 3) return;
      var d = jarak(kata, w, batas);
      if (d > 1 && w.length === kata.length && w.charAt(0) === kata.charAt(0) && urutHuruf(w) === acak) d = 1; // "btoen"
      if (d > batas) return;
      out.push({ w: w, s: d + (kata.charAt(0) === w.charAt(0) ? 0 : 0.4) - 0.3 * Math.log(f[w] + 1) / Math.LN10 });
    });
    // Lupa spasi: "besibeton" -> "besi beton"
    for (var i = 3; i <= kata.length - 3; i++) {
      var a = kata.slice(0, i), b = kata.slice(i);
      if (f[a] >= 3 && f[b] >= 3) out.push({ w: a + " " + b, s: 0.5 - 0.3 * Math.log(Math.min(f[a], f[b]) + 1) / Math.LN10 });
    }
    return out.sort(function (x, y) { return x.s - y.s; }).filter(function (o) {
      o.w = baku(o.w);
      return ada[o.w] ? false : (ada[o.w] = true);
    }).slice(0, 8);
  }

  // kata: daftar kata yang diketik; dikenal(kata): cukup sering ada di data?; jumlah(daftarKata): banyaknya hasil
  // Hasil: null, atau { kata: [...], lain: [pertanyaan alternatif] }
  function perbaiki(kata, f, dikenal, jumlah, baku) {
    var hasil = kata.slice(), salah = [];
    // Kelebihan spasi: "poli karbonat" -> "polikarbonat"
    for (var j = 0; j + 1 < kata.length; j++) {
      var satu = kata[j] + kata[j + 1];
      if (!f[satu]) continue;
      var gabung = kata.slice(0, j).concat(baku(satu), kata.slice(j + 2));
      if (jumlah(gabung) > 0) return { kata: gabung, lain: [] };
    }
    kata.forEach(function (k, i) { if (/^[a-z]{3,}$/.test(k) && !dikenal(k)) salah.push(i); });
    if (!salah.length) return null;
    var pasti = kata.filter(function (k, i) { return salah.indexOf(i) === -1; }), lain = [];
    for (var n = 0; n < salah.length; n++) {
      var c = calon(kata[salah[n]], f, baku);
      var cocok = c.filter(function (o) { return jumlah(pasti.concat(o.w.split(" "))) > 0; });
      if (!cocok.length) return null;
      hasil[salah[n]] = cocok[0].w;
      pasti = pasti.concat(cocok[0].w.split(" "));
      if (salah.length === 1) lain = cocok.slice(1, 3).filter(function (o) { return o.s - cocok[0].s < 0.6; })
        .map(function (o) { var h = hasil.slice(); h[salah[0]] = o.w; return h.join(" "); });
    }
    return { kata: hasil.join(" ").split(" "), lain: lain };
  }

  return { kamus: kamus, perbaiki: perbaiki };
})();
