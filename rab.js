/* Tab RAB: pilih pekerjaan AHSP/HSPK/ASB, isi volume, hitung jumlah, PPN, total, dan TKDN gabungan.
   Disimpan di localStorage browser; bisa disimpan/dibuka sebagai file .json. Ekspor lewat export.js. */
(function () {
  "use strict";

  var KEY = "ahsp-rab", PPN_DEFAULT = 11;
  var BY = {};
  (window.AHSP_DATA || []).forEach(function (e) { BY[e.id] = e; });
  var st = load(), box = null, onChange = function () {}, findQ = "";

  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || "null");
      if (s && Array.isArray(s.projects)) { s.cur = Math.min(Math.max(0, s.cur | 0), Math.max(0, s.projects.length - 1)); return s; }
    } catch (err) { /* data rusak: mulai baru */ }
    return { cur: 0, projects: [] };
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (err) { /* penyimpanan penuh atau diblokir */ }
    onChange(count());
  }
  function proj() { return st.projects[st.cur]; }
  function count() {
    var p = proj();
    return p ? p.sections.reduce(function (n, s) { return n + s.items.length; }, 0) : 0;
  }
  function blankProject(name) {
    return { name: name || "Proyek baru", lokasi: "Kabupaten Bandung", ta: "2027", ppn: PPN_DEFAULT,
      sections: [{ name: "PEKERJAAN PERSIAPAN", items: [] }], active: 0 };
  }
  function ensure() {
    if (!proj()) { st.projects.push(blankProject("Proyek 1")); st.cur = st.projects.length - 1; }
    var p = proj();
    if (!p.sections.length) p.sections.push({ name: "PEKERJAAN", items: [] });
    if (!(p.active < p.sections.length)) p.active = p.sections.length - 1;
    return p;
  }

  // ---------- angka
  // Volume boleh berupa hitungan: "4*3,5*2", "12 x 0,15", "(3+4)*2". Koma = desimal.
  function normExpr(s) {
    s = String(s === null || s === undefined ? "" : s).trim().replace(/\s+/g, "").replace(/[x×]/gi, "*").replace(/:/g, "/");
    if (s.indexOf(",") !== -1) s = s.replace(/\.(?=\d{3}(?!\d))/g, "").replace(/,/g, ".");
    return s;
  }
  function evalVol(raw) {
    var s = normExpr(raw), i = 0;
    if (!s) return 0;
    if (/[^0-9.+\-*/()]/.test(s)) return NaN;
    function peek() { return s.charAt(i); }
    function expr() {
      var v = term();
      while (peek() === "+" || peek() === "-") { var op = s.charAt(i++), w = term(); v = op === "+" ? v + w : v - w; }
      return v;
    }
    function term() {
      var v = factor();
      while (peek() === "*" || peek() === "/") { var op = s.charAt(i++), w = factor(); v = op === "*" ? v * w : v / w; }
      return v;
    }
    function factor() {
      if (peek() === "-") { i++; return -factor(); }
      if (peek() === "+") { i++; return factor(); }
      if (peek() === "(") { i++; var v = expr(); if (peek() !== ")") throw 0; i++; return v; }
      var m = /^\d*\.?\d+|^\d+\./.exec(s.slice(i));
      if (!m) throw 0;
      i += m[0].length;
      return parseFloat(m[0]);
    }
    try { var v = expr(); return i === s.length && isFinite(v) ? v : NaN; } catch (err) { return NaN; }
  }
  function money(v, d) {
    return (v || 0).toLocaleString("id-ID", { minimumFractionDigits: d === undefined ? 2 : d, maximumFractionDigits: d === undefined ? 2 : d });
  }
  function vol(v) { return isNaN(v) ? "?" : v.toLocaleString("id-ID", { maximumFractionDigits: 4 }); }
  function roman(n) {
    var r = "", m = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
    m.forEach(function (x) { while (n >= x[0]) { r += x[1]; n -= x[0]; } });
    return r;
  }
  function terbilang(n) {
    n = Math.floor(Math.abs(n));
    var a = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];
    function t(x) {
      if (x < 12) return a[x];
      if (x < 20) return t(x - 10) + " belas";
      if (x < 100) return t(Math.floor(x / 10)) + " puluh " + t(x % 10);
      if (x < 200) return "seratus " + t(x - 100);
      if (x < 1000) return t(Math.floor(x / 100)) + " ratus " + t(x % 100);
      if (x < 2000) return "seribu " + t(x - 1000);
      if (x < 1e6) return t(Math.floor(x / 1000)) + " ribu " + t(x % 1000);
      if (x < 1e9) return t(Math.floor(x / 1e6)) + " juta " + t(x % 1e6);
      if (x < 1e12) return t(Math.floor(x / 1e9)) + " miliar " + t(x % 1e9);
      return t(Math.floor(x / 1e12)) + " triliun " + t(x % 1e12);
    }
    var s = n ? t(n).replace(/\s+/g, " ").trim() + " rupiah" : "nol rupiah";
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  // Baris lump sum (tanpa analisa), dibuat oleh tab Persiapan: m = { u uraian, s satuan, h harga, d sumber, l harga belum lengkap }
  function entry(it) {
    var m = it.m;
    if (it.id !== "LS" || !m) return BY[it.id];
    return { id: "", src: "LS", code: "", title: m.u, unit: m.s, price: Number(m.h) || 0, lack: m.l ? 1 : 0, tkdn: null, m: true, d: m.d || "" };
  }

  // Hitungan lengkap satu proyek (dipakai tampilan dan ekspor)
  function compute(p) {
    var out = { sections: [], jumlah: 0, kdn: 0, lack: 0, bad: 0 };
    p.sections.forEach(function (s) {
      var sec = { name: s.name, items: [], jumlah: 0, kdn: 0 };
      s.items.forEach(function (it) {
        var e = entry(it), v = evalVol(it.vol), h = e && e.price ? e.price : 0, j = isNaN(v) ? 0 : v * h;
        var tk = e && e.tkdn !== null && e.tkdn !== undefined ? e.tkdn : null;
        if (!e || !e.price || e.lack) out.lack++;
        if (isNaN(v)) out.bad++;
        sec.items.push({ e: e, id: it.id, volExpr: it.vol || "", vol: v, harga: h, jumlah: j, tkdn: tk });
        sec.jumlah += j; sec.kdn += j * (tk || 0) / 100;
      });
      out.jumlah += sec.jumlah; out.kdn += sec.kdn;
      out.sections.push(sec);
    });
    out.ppnPct = Number(p.ppn) || 0;
    out.ppn = out.jumlah * out.ppnPct / 100;
    out.total = out.jumlah + out.ppn;
    out.bulat = Math.floor(out.total / 1000) * 1000;
    out.tkdn = out.jumlah ? out.kdn / out.jumlah * 100 : null;
    out.terbilang = terbilang(out.bulat);
    return out;
  }

  // ---------- tampilan
  function esc(s) {
    return String(s === null || s === undefined ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function edLabel(e) {
    return e.ed === "2026" ? (e.src === "AHSP" ? " SE 182/2025" : " TA 2026") : "";
  }

  function render() {
    if (!box) return;
    var p = proj();
    if (!p) {
      box.innerHTML = '<div class="rabempty"><p><b>Belum ada proyek RAB.</b></p>' +
        '<p>Buat proyek, misalnya <i>Pembangunan Kantor Desa</i>, lalu tambahkan pekerjaan dari kotak cari di tab ini atau ' +
        'tombol <b>+ RAB</b> di tab Pekerjaan. Setelah itu tinggal isi volumenya.</p>' +
        '<button class="btn main" type="button" data-act="new">+ Buat proyek</button> ' +
        '<button class="btn" type="button" data-act="open">Buka file proyek (.json)</button>' +
        '<input type="file" accept=".json,application/json" hidden data-file="1"></div>';
      return;
    }
    var c = compute(p);
    var h = '<div class="rabbar">' +
      '<label>Proyek <select data-f="cur">' + st.projects.map(function (x, i) {
        return '<option value="' + i + '"' + (i === st.cur ? " selected" : "") + '>' + esc(x.name) + '</option>';
      }).join("") + '</select></label>' +
      '<button class="btn" type="button" data-act="new">+ Proyek baru</button>' +
      '<button class="btn" type="button" data-act="dup">Salin</button>' +
      '<button class="btn" type="button" data-act="del">Hapus proyek</button>' +
      '<span class="grow"></span>' +
      '<button class="btn" type="button" data-act="open" title="Buka proyek dari file .json">Buka file</button>' +
      '<button class="btn" type="button" data-act="savejson" title="Simpan proyek ke file .json untuk dipindah atau dibagikan">Simpan file</button>' +
      '<input type="file" accept=".json,application/json" hidden data-file="1"></div>' +
      '<div class="rabinfo">' +
      '<label>Nama kegiatan <input type="text" data-f="name" value="' + esc(p.name) + '"></label>' +
      '<label>Lokasi <input type="text" data-f="lokasi" value="' + esc(p.lokasi || "") + '"></label>' +
      '<label>Tahun anggaran <input type="text" data-f="ta" class="short" value="' + esc(p.ta || "") + '"></label></div>' +
      '<div class="rabadd"><label>Tambah pekerjaan ke bagian <b>' + roman(p.active + 1) + '. ' + esc(p.sections[p.active].name) + '</b>' +
      '<input type="search" data-f="find" autocomplete="off" placeholder="ketik kode atau nama, mis. 3.5.2.1, plafon gypsum, galian tanah"></label>' +
      '<div class="rabfind" data-list="find"></div></div>';

    c.sections.forEach(function (s, si) {
      var on = si === p.active;
      h += '<div class="rabsec' + (on ? ' on' : '') + '"><div class="sechead">' +
        '<span class="rom">' + roman(si + 1) + '.</span>' +
        '<input type="text" class="secname" data-sec="' + si + '" value="' + esc(s.name) + '" aria-label="Nama bagian">' +
        (on ? '<span class="tag">pekerjaan baru masuk ke sini</span>' : '<button class="btn" type="button" data-act="activate" data-sec="' + si + '">Masukkan pekerjaan ke sini</button>') +
        '<span class="grow"></span>' +
        '<button class="btn icon" type="button" data-act="secup" data-sec="' + si + '" title="Naikkan bagian"' + (si ? '' : ' disabled') + '>↑</button>' +
        '<button class="btn icon" type="button" data-act="secdown" data-sec="' + si + '" title="Turunkan bagian"' + (si < c.sections.length - 1 ? '' : ' disabled') + '>↓</button>' +
        '<button class="btn icon" type="button" data-act="secdel" data-sec="' + si + '" title="Hapus bagian">✕</button></div>';
      if (!s.items.length) {
        h += '<div class="rabnone">Belum ada pekerjaan di bagian ini.</div>';
      } else {
        h += '<div class="scroll"><table class="rabt"><thead><tr><th>No</th><th>Kode</th><th>Uraian pekerjaan</th><th>Sat</th>' +
          '<th>Volume</th><th>Harga satuan (Rp)</th><th>Jumlah (Rp)</th><th>TKDN</th><th></th></tr></thead><tbody>' +
          s.items.map(function (it, ii) {
            var e = it.e, warn = !e || !e.price || e.lack;
            return '<tr' + (warn ? ' class="check-row"' : '') + '><td class="c">' + (ii + 1) + '</td>' +
              (e && e.m ? '<td class="c">LS</td><td>' + esc(e.title) + '<div class="src">' + (warn ? '<b>Periksa:</b> harga belum lengkap. ' : '') + esc(e.d) + '</div></td><td class="c">' + esc(e.unit) + '</td>'
                : e ? '<td class="c"><a href="#' + esc(encodeURIComponent(e.id)) + '" data-job="' + esc(e.id) + '" title="Buka rincian analisa">' +
                '<span class="badge b-' + e.src + '">' + e.src + esc(edLabel(e)) + '</span> ' + esc(e.code) + '</a></td><td>' + esc(e.title) +
                (warn ? '<div class="src"><b>Periksa:</b> harga satuan analisa ini belum lengkap.</div>' : '') + '</td><td class="c">' + esc(e.unit || "") + '</td>'
                : '<td class="c">' + esc(it.id) + '</td><td><b>Analisa tidak ditemukan</b> di data sekarang. Hapus lalu pilih ulang.</td><td></td>') +
              '<td class="vol"><input type="text" inputmode="decimal" data-vol="' + si + ':' + ii + '" value="' + esc(it.volExpr) + '"' +
              (isNaN(it.vol) ? ' class="bad"' : '') + ' placeholder="0" aria-label="Volume">' +
              '<div class="src" data-volv="' + si + ':' + ii + '">' + (/[*/+()x×:]|\d-/.test(it.volExpr) ? "= " + vol(it.vol) : "") + '</div></td>' +
              '<td class="n">' + money(it.harga) + '</td>' +
              '<td class="n" data-j="' + si + ':' + ii + '">' + money(it.jumlah) + '</td>' +
              '<td class="n">' + (it.tkdn === null ? "–" : it.tkdn.toLocaleString("id-ID", { maximumFractionDigits: 1 }) + "%") + '</td>' +
              '<td class="c act"><button class="btn icon" type="button" data-act="up" data-it="' + si + ':' + ii + '" title="Naikkan"' + (ii ? '' : ' disabled') + '>↑</button>' +
              '<button class="btn icon" type="button" data-act="down" data-it="' + si + ':' + ii + '" title="Turunkan"' + (ii < s.items.length - 1 ? '' : ' disabled') + '>↓</button>' +
              (c.sections.length > 1 ? '<select data-move="' + si + ':' + ii + '" title="Pindahkan ke bagian lain"><option value="">pindah…</option>' +
                c.sections.map(function (x, k) { return k === si ? '' : '<option value="' + k + '">' + roman(k + 1) + '. ' + esc(x.name.slice(0, 30)) + '</option>'; }).join("") + '</select>' : '') +
              '<button class="btn icon" type="button" data-act="rm" data-it="' + si + ':' + ii + '" title="Hapus dari RAB">✕</button></td></tr>';
          }).join("") +
          '<tr class="sum"><td></td><td colspan="5" class="lbl">Jumlah ' + roman(si + 1) + '</td><td class="n" data-sj="' + si + '">' + money(s.jumlah) + '</td><td colspan="2"></td></tr>' +
          '</tbody></table></div>';
      }
      h += '</div>';
    });
    h += '<button class="btn" type="button" data-act="addsec">+ Bagian baru</button>';

    h += '<div class="rabsum"><table><tbody>' +
      c.sections.map(function (s, si) {
        return '<tr><td>' + roman(si + 1) + '. ' + esc(s.name) + '</td><td class="n" data-rj="' + si + '">' + money(s.jumlah) + '</td></tr>';
      }).join("") +
      '<tr class="sum"><td>Jumlah</td><td class="n" data-t="jumlah">' + money(c.jumlah) + '</td></tr>' +
      '<tr><td>PPN <input type="text" inputmode="decimal" data-f="ppn" class="pct" value="' + esc(p.ppn) + '"> %</td><td class="n" data-t="ppn">' + money(c.ppn) + '</td></tr>' +
      '<tr class="sum"><td>Total</td><td class="n" data-t="total">' + money(c.total) + '</td></tr>' +
      '<tr class="sum f"><td>Dibulatkan</td><td class="n" data-t="bulat">' + money(c.bulat, 0) + '</td></tr>' +
      '<tr><td colspan="2" class="terb" data-t="terbilang"><i>Terbilang: ' + esc(c.terbilang) + '</i></td></tr>' +
      '<tr><td title="Rata-rata TKDN analisa, ditimbang dengan jumlah harga; batas bawah">Perkiraan TKDN gabungan</td><td class="n" data-t="tkdn">' +
      (c.tkdn === null ? "–" : c.tkdn.toLocaleString("id-ID", { maximumFractionDigits: 2 }) + "%") + '</td></tr>' +
      '</tbody></table>' +
      '<div class="src" data-t="warn">' + warnText(c) + '</div>' +
      '<div class="row"><button class="btn main" type="button" data-rabexport="xlsx">Unduh Excel (RAB + analisa)</button>' +
      '<button class="btn main" type="button" data-rabexport="pdf">Unduh PDF RAB</button></div></div>';
    box.innerHTML = h;
    if (findQ) { box.querySelector('[data-f="find"]').value = findQ; drawFind(findQ); }
  }
  function warnText(c) {
    return (c.bad ? '<b>' + c.bad + ' volume tidak terbaca</b> (dihitung 0). ' : '') +
      (c.lack ? c.lack + ' pekerjaan harganya belum lengkap (baris kuning). ' : '') +
      'Harga satuan dari AHSP/HSPK di aplikasi ini (Kab. Bandung TA 2027); baris LS dari tab Persiapan. Dibulatkan ke bawah per Rp 1.000.';
  }

  // Perbarui angka tanpa menggambar ulang (agar kursor di kotak volume tidak hilang)
  function refresh() {
    var p = proj(), c = compute(p);
    function set(sel, v) { var n = box.querySelector(sel); if (n) n.textContent = v; }
    c.sections.forEach(function (s, si) {
      s.items.forEach(function (it, ii) {
        var k = si + ":" + ii;
        set('[data-j="' + k + '"]', money(it.jumlah));
        set('[data-volv="' + k + '"]', /[*/+()x×:]|\d-/.test(it.volExpr) ? "= " + vol(it.vol) : "");
        var inp = box.querySelector('[data-vol="' + k + '"]');
        if (inp) inp.classList.toggle("bad", isNaN(it.vol));
      });
      set('[data-sj="' + si + '"]', money(s.jumlah));
      set('[data-rj="' + si + '"]', money(s.jumlah));
    });
    set('[data-t="jumlah"]', money(c.jumlah)); set('[data-t="ppn"]', money(c.ppn));
    set('[data-t="total"]', money(c.total)); set('[data-t="bulat"]', money(c.bulat, 0));
    set('[data-t="terbilang"]', "Terbilang: " + c.terbilang);
    set('[data-t="tkdn"]', c.tkdn === null ? "–" : c.tkdn.toLocaleString("id-ID", { maximumFractionDigits: 2 }) + "%");
    var w = box.querySelector('[data-t="warn"]'); if (w) w.innerHTML = warnText(c);
  }

  // ---------- cari pekerjaan langsung dari tab RAB
  function norm(s) { return String(s || "").toLowerCase().replace(/[-–—]/g, " ").replace(/\s+/g, " ").trim(); }
  var ALL = null;
  function find(q) {
    if (!ALL) ALL = (window.AHSP_DATA || []).map(function (e) { return { e: e, t: norm(e.code + " " + e.title + " " + (e._alias || "")) }; });
    var w = norm(q).split(" ").filter(Boolean);
    if (!w.length) return [];
    var out = [];
    ALL.forEach(function (x) {
      if ((x.e.ed || "2027") !== "2027") return;
      for (var i = 0; i < w.length; i++) if (x.t.indexOf(w[i]) === -1) return;
      var sc = (x.e.code === q.trim() ? 10 : 0) + (x.e.code.indexOf(q.trim()) === 0 ? 5 : 0) + (x.e.src === "AHSP" ? 1 : 0);
      out.push({ e: x.e, s: sc });
    });
    return out.sort(function (a, b) { return b.s - a.s || a.e.title.length - b.e.title.length; }).slice(0, 15).map(function (x) { return x.e; });
  }
  function drawFind(q) {
    var l = box.querySelector('[data-list="find"]');
    if (!l) return;
    var r = find(q);
    l.innerHTML = !q.trim() ? "" : !r.length ? '<div class="src">Tidak ada pekerjaan yang cocok.</div>' : r.map(function (e) {
      return '<button type="button" data-addid="' + esc(e.id) + '"><span class="badge b-' + e.src + '">' + e.src + '</span> ' +
        '<span class="code">' + esc(e.code) + '</span> ' + esc(e.title) +
        ' <span class="unit">' + esc(e.unit || "") + (e.price ? ' · Rp ' + e.price.toLocaleString("id-ID") : '') + '</span></button>';
    }).join("");
  }

  // ---------- aksi
  function add(id, quiet) {
    if (!BY[id]) return false;
    var p = ensure();
    p.sections[p.active].items.push({ id: id, vol: "" });
    save();
    if (!quiet) render();
    return p.sections[p.active].name;
  }
  function hasBlock() {
    var p = proj();
    return !!p && p.sections.some(function (s) { return s.items.some(function (it) { return it.psp; }); });
  }
  // Isi hasil tab Persiapan: ganti baris dari simulasi sebelumnya, biarkan baris lain.
  // Mengembalikan judul pekerjaan yang juga sudah ditambahkan sendiri oleh pengguna.
  function setBlock(blocks, name) {
    var baru = !proj(), p = ensure(), aktif = p.sections[p.active], dobel = [];
    if (baru && name && name.trim()) p.name = name.trim();
    p.sections.forEach(function (s) { s.items = s.items.filter(function (it) { return !it.psp; }); });
    blocks.forEach(function (b, bi) {
      var sec = p.sections.filter(function (s) { return s.name.trim().toUpperCase() === b.name; })[0];
      if (!sec) {
        if (!b.items.length) return;
        sec = { name: b.name, items: [] };
        p.sections.splice(bi, 0, sec);
      }
      b.items.forEach(function (it) {
        if (BY[it.id] && p.sections.some(function (s) { return s.items.some(function (x) { return !x.psp && x.id === it.id; }); })) dobel.push(BY[it.id].title);
      });
      sec.items = JSON.parse(JSON.stringify(b.items)).concat(sec.items);
    });
    p.active = p.sections.indexOf(aktif);
    save(); render();
    return dobel;
  }
  function pos(s) { var a = String(s).split(":"); return [+a[0], +a[1]]; }
  function swap(arr, i, j) { if (j < 0 || j >= arr.length) return; var t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
  function fileSafe(s) { return String(s).replace(/[\\/:*?"<>|\x00-\x1f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "RAB"; }

  function act(a, el) {
    var p = proj(), si = +el.getAttribute("data-sec"), it = el.getAttribute("data-it") ? pos(el.getAttribute("data-it")) : null;
    if (a === "new") {
      var name = prompt("Nama kegiatan / proyek:", "Pembangunan Kantor");
      if (name === null) return;
      st.projects.push(blankProject(name.trim() || "Proyek baru")); st.cur = st.projects.length - 1;
    } else if (a === "dup") {
      var cp = JSON.parse(JSON.stringify(p)); cp.name += " (salinan)";
      st.projects.push(cp); st.cur = st.projects.length - 1;
    } else if (a === "del") {
      if (!confirm("Hapus proyek “" + p.name + "” beserta semua isinya?")) return;
      st.projects.splice(st.cur, 1); st.cur = Math.max(0, st.cur - 1);
    } else if (a === "addsec") {
      var nm = prompt("Nama bagian, mis. PEKERJAAN TANAH, PEKERJAAN STRUKTUR, LANTAI 2:", "PEKERJAAN ");
      if (nm === null) return;
      p.sections.push({ name: nm.trim() || "PEKERJAAN", items: [] }); p.active = p.sections.length - 1;
    } else if (a === "activate") {
      p.active = si;
    } else if (a === "secup" || a === "secdown") {
      var to = si + (a === "secup" ? -1 : 1);
      swap(p.sections, si, to);
      if (p.active === si) p.active = to; else if (p.active === to) p.active = si;
    } else if (a === "secdel") {
      if (p.sections[si].items.length && !confirm("Hapus bagian “" + p.sections[si].name + "” dan " + p.sections[si].items.length + " pekerjaannya?")) return;
      p.sections.splice(si, 1);
      if (!p.sections.length) p.sections.push({ name: "PEKERJAAN", items: [] });
      p.active = Math.min(p.active, p.sections.length - 1);
    } else if (a === "up" || a === "down") {
      swap(p.sections[it[0]].items, it[1], it[1] + (a === "up" ? -1 : 1));
    } else if (a === "rm") {
      p.sections[it[0]].items.splice(it[1], 1);
    } else if (a === "savejson") {
      var blob = new Blob([JSON.stringify({ format: "ahsp-rab", versi: 1, proyek: p }, null, 1)], { type: "application/json" });
      var link = document.createElement("a");
      link.href = URL.createObjectURL(blob); link.download = fileSafe("RAB " + p.name) + ".json";
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(function () { URL.revokeObjectURL(link.href); }, 10000);
      return;
    } else if (a === "open") {
      box.querySelector("[data-file]").click();
      return;
    }
    save(); render();
  }

  function importFile(file) {
    var r = new FileReader();
    r.onload = function () {
      try {
        var d = JSON.parse(r.result), p = d && (d.proyek || d);
        if (!p || !Array.isArray(p.sections)) throw new Error("bukan file proyek RAB");
        var clean = blankProject(String(p.name || "Proyek dari file"));
        clean.lokasi = String(p.lokasi || ""); clean.ta = String(p.ta || ""); clean.ppn = Number(p.ppn) || 0;
        clean.sections = p.sections.map(function (s) {
          return { name: String(s.name || "PEKERJAAN"), items: (s.items || []).map(function (x) {
            var y = { id: String(x.id), vol: String(x.vol || "") };
            if (x.psp) y.psp = 1;
            if (x.m) y.m = { u: String(x.m.u || ""), s: String(x.m.s || ""), h: Number(x.m.h) || 0, d: String(x.m.d || ""), l: x.m.l ? 1 : 0 };
            return y;
          }) };
        });
        if (!clean.sections.length) clean.sections.push({ name: "PEKERJAAN", items: [] });
        st.projects.push(clean); st.cur = st.projects.length - 1;
        save(); render();
      } catch (err) { alert("File tidak bisa dibuka: " + err.message); }
    };
    r.readAsText(file);
  }

  function rabExport(btn) {
    var p = proj(), c = compute(p), label = btn.textContent;
    if (!count()) { alert("RAB masih kosong."); return; }
    var data = { name: p.name, lokasi: p.lokasi, ta: p.ta, ppn: c.ppnPct, c: c };
    btn.disabled = true; btn.textContent = "Membuat…";
    setTimeout(function () {
      Promise.resolve().then(function () {
        return btn.getAttribute("data-rabexport") === "pdf" ? AHSPExport.rabPdf(data) : AHSPExport.rabExcel(data);
      }).then(function () { btn.textContent = label; }, function (err) {
        console.error(err); btn.textContent = label; alert("Gagal membuat file: " + err.message);
      }).then(function () { btn.disabled = false; });
    }, 30);
  }

  function mount(el, opts) {
    box = el;
    onChange = opts && opts.onChange || onChange;
    box.addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-act]");
      if (b && !b.disabled) { act(b.getAttribute("data-act"), b); return; }
      var a = ev.target.closest("a[data-job]");
      if (a && opts && opts.openJob) { ev.preventDefault(); opts.openJob(a.getAttribute("data-job")); return; }
      var ad = ev.target.closest("[data-addid]");
      if (ad) {
        add(ad.getAttribute("data-addid"));
        var f = box.querySelector('[data-f="find"]');
        if (f) f.focus();
        return;
      }
      var x = ev.target.closest("[data-rabexport]");
      if (x) rabExport(x);
    });
    box.addEventListener("input", function (ev) {
      var t = ev.target, p = proj();
      if (t.hasAttribute("data-vol")) {
        var k = pos(t.getAttribute("data-vol"));
        p.sections[k[0]].items[k[1]].vol = t.value; save(); refresh();
      } else if (t.classList.contains("secname")) {
        p.sections[+t.getAttribute("data-sec")].name = t.value; save();
      } else if (t.getAttribute("data-f") === "find") {
        findQ = t.value; drawFind(t.value);
      } else if (t.getAttribute("data-f") === "ppn") {
        var v = evalVol(t.value); p.ppn = isNaN(v) ? 0 : v; save(); refresh();
      } else if (/^(name|lokasi|ta)$/.test(t.getAttribute("data-f"))) {
        p[t.getAttribute("data-f")] = t.value; save();
      }
    });
    box.addEventListener("change", function (ev) {
      var t = ev.target, p = proj();
      if (t.getAttribute("data-f") === "cur") { st.cur = +t.value; save(); render(); }
      else if (t.getAttribute("data-f") === "name" || t.classList.contains("secname")) render();
      else if (t.hasAttribute("data-move") && t.value !== "") {
        var k = pos(t.getAttribute("data-move")), item = p.sections[k[0]].items.splice(k[1], 1)[0];
        p.sections[+t.value].items.push(item); save(); render();
      } else if (t.hasAttribute("data-file") && t.files && t.files[0]) importFile(t.files[0]);
    });
    // Enter di kotak volume: pindah ke volume berikutnya
    box.addEventListener("keydown", function (ev) {
      if (ev.key !== "Enter" || !ev.target.hasAttribute("data-vol")) return;
      ev.preventDefault();
      var all = Array.prototype.slice.call(box.querySelectorAll("[data-vol]")), i = all.indexOf(ev.target);
      if (all[i + 1]) { all[i + 1].focus(); all[i + 1].select(); }
    });
    render();
    onChange(count());
  }

  window.AHSPRab = {
    mount: mount, render: render, add: add, count: count, evalVol: evalVol, terbilang: terbilang, compute: compute,
    setBlock: setBlock, hasBlock: hasBlock, project: proj,
    current: function () { var p = proj(); return p ? { name: p.name, section: p.sections[p.active].name } : null; }
  };
})();
