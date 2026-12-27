/* Tiga harga pembanding untuk bahan di tab Harga: survei sendiri, harga toko, dan Perbup/Perwal daerah lain.
   Pembanding otomatis dihitung pembanding.py (kolom ke-13 harga.js). Survei dan pembanding yang disembunyikan disimpan di
   localStorage browser dan bisa disimpan/dibuka sebagai file .json. Tidak pernah mengubah harga AHSP, HSPK, atau RAB. */
(function () {
  "use strict";

  var KEY = "ahsp-survei-v1", BATAS = 30, o = null, st = null, centang = {}, dlg = null, aktif = null, ubahKe = -1;

  function esc(s) {
    return String(s === undefined || s === null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function rupiah(v) { return Math.round(v).toLocaleString("id-ID"); }
  function persen(v) { return (v > 0 ? "+" : "") + v.toLocaleString("id-ID", { maximumFractionDigits: 1 }) + "%"; }
  function teks(v, n) { return typeof v === "string" || typeof v === "number" ? String(v).trim().slice(0, n || 200) : ""; }
  function tanggal(v) { return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : ""; }
  function hariIni() {
    var d = new Date(), z = function (n) { return (n < 10 ? "0" : "") + n; };
    return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate());
  }
  // "85.000", "Rp 85.000,50", "85000" -> angka; selain itu NaN
  function angka(s) {
    s = String(s).replace(/^\s*rp\.?/i, "").replace(/\s/g, "").replace(/,-$/, "");
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
    else if (/^\d+(,\d+)?$/.test(s)) s = s.replace(",", ".");
    else return NaN;
    return Number(s);
  }

  // ---------- penyimpanan: { kunci: { nama, satuan, survei: [{toko, harga, tgl, kontak, cat}], sembunyi: [id] } }
  function bersih(d) {
    var out = {};
    if (!d || typeof d !== "object" || Array.isArray(d)) return out;
    Object.keys(d).forEach(function (k) {
      var x = d[k];
      if (k.indexOf("|") < 1 || !x || typeof x !== "object") return;
      var y = { nama: teks(x.nama, 300), satuan: teks(x.satuan, 40), survei: [], sembunyi: [] };
      (Array.isArray(x.survei) ? x.survei : []).forEach(function (s) {
        var h = s && Number(s.harga);
        if (h > 0 && isFinite(h) && teks(s.toko)) {
          y.survei.push({ toko: teks(s.toko), harga: h, tgl: tanggal(teks(s.tgl)), kontak: teks(s.kontak, 500), cat: teks(s.cat, 500) });
        }
      });
      (Array.isArray(x.sembunyi) ? x.sembunyi : []).forEach(function (s) { if (teks(s, 500)) y.sembunyi.push(teks(s, 500)); });
      if (y.survei.length || y.sembunyi.length) out[k] = y;
    });
    return out;
  }
  function baca() { try { return bersih(JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (err) { return {}; } }
  function simpan() {
    try { localStorage.setItem(KEY, JSON.stringify(st)); return true; } catch (err) {
      alert("Browser tidak bisa menyimpan survei. Pakai tombol Simpan survei supaya isiannya tidak hilang.");
      return false;
    }
  }
  function kunci(p) { return p._n + "|" + String(p.unit).toLowerCase().replace(/\s+/g, " ").trim(); }
  function data(p, buat) {
    var k = kunci(p);
    if (!Object.prototype.hasOwnProperty.call(st, k)) {
      if (!buat) return { survei: [], sembunyi: [] };
      st[k] = { nama: p.name, satuan: p.unit, survei: [], sembunyi: [] };
    }
    return st[k];
  }
  function rapikan(p) { var k = kunci(p); if (st[k] && !st[k].survei.length && !st[k].sembunyi.length) delete st[k]; }

  // ---------- pembanding
  function otomatis(p) {
    return (p.pb || []).map(function (x) {
      if (x[0] === 2) {
        var t = (window.HARGA_TOKO || [])[x[1]];
        return t && { h: t[2], s: t[0] + (t[1] ? ", " + t[1] : "") + (t[4] ? ", dicek " + t[4] : ""), url: t[3], id: "T|" + t[0] + "|" + t[1] };
      }
      var q = o.prices[x[1]];
      return q && { h: q.price, s: o.sumber[q.src] + (q.page ? ", hal. " + q.page : "") + (q.src === "TKO" && q.info ? ", " + q.info : "") +
        (x[0] === 1 ? ". Nama mirip: " + q.name : ""), url: q.url, id: q.src + "|" + q._n + "|" + q.price, mirip: x[0] === 1 };
    }).filter(Boolean);
  }
  function survei(s) {
    return { h: s.harga, s: "Survei: " + s.toko + (s.kontak ? ", " + s.kontak : "") + (s.tgl ? ", " + s.tgl : "") + (s.cat ? " (" + s.cat + ")" : ""),
      url: /^https?:\/\/\S+$/i.test(s.kontak) ? s.kontak : "", survei: true };
  }
  function dari(p) {
    var d = data(p), l = d.survei.map(survei).concat(otomatis(p).filter(function (x) { return d.sembunyi.indexOf(x.id) < 0; })).slice(0, 3);
    var rata = l.length ? l.reduce(function (a, x) { return a + x.h; }, 0) / l.length : null;
    return { list: l, rata: rata, selisih: rata !== null && p.price > 0 ? (rata - p.price) / p.price * 100 : null };
  }

  // ---------- tabel
  function kepala() {
    return "<th>Pembanding 1</th><th>Pembanding 2</th><th>Pembanding 3</th><th>Rata-rata</th>" +
      '<th title="Rata-rata pembanding dibanding harga utama. Kuning bila lebih dari ' + BATAS + '%">Selisih</th>';
  }
  function sel(p) {
    if (p.cat !== "bahan") return '<td class="pb"></td><td class="pb"></td><td class="pb"></td><td></td><td></td>';
    var d = dari(p), out = "";
    for (var i = 0; i < 3; i++) {
      var x = d.list[i];
      out += '<td class="pb">' + (x ? "<b>" + rupiah(x.h) + '</b><div class="src">' +
        (x.url ? '<a href="' + esc(x.url) + '" target="_blank" rel="noopener noreferrer">' + esc(x.s) + "</a>" : esc(x.s)) + "</div>" +
        (x.survei ? "" : '<button type="button" class="pblink" data-pbsem="' + p.i + '" data-id="' + esc(x.id) + '" title="Jangan pakai pembanding ini, mis. karena barangnya berbeda">sembunyikan</button>')
        : i === d.list.length ? '<button type="button" class="pblink" data-pbisi="' + p.i + '">+ Pembanding</button>' : "\u2013") + "</td>";
    }
    return out + '<td class="h">' + (d.rata === null ? "\u2013" : rupiah(d.rata)) + '</td><td class="h' + (d.selisih !== null && Math.abs(d.selisih) > BATAS ? " pbbeda" : "") + '">' +
      (d.selisih === null ? "\u2013" : persen(d.selisih)) +
      (d.list.length === 3 || data(p).survei.length || data(p).sembunyi.length ? '<div><button type="button" class="pblink" data-pbisi="' + p.i + '">Atur</button></div>' : "") + "</td>";
  }
  function kotak(p) {
    return '<td class="pbc">' + (p.cat === "bahan" ? '<input type="checkbox" data-pbc="' + p.i + '"' + (centang[p.i] ? " checked" : "") + ' aria-label="Pilih ' + esc(p.name) + ' untuk daftar survei harga">' : "") + "</td>";
  }
  function terpilih(list) {
    var l = Object.keys(centang).map(function (i) { return o.prices[i]; });
    return l.length ? l : list.filter(function (p) { return p.cat === "bahan"; });
  }
  function bilah(list) {
    var n = Object.keys(centang).length, m = list.filter(function (p) { return p.cat === "bahan"; }).length;
    return '<div class="pbbar"><span><b>Survei harga</b>: ' + (n ? n.toLocaleString("id-ID") + " bahan dicentang" : m.toLocaleString("id-ID") + " bahan di hasil ini (centang untuk memilih)") + "</span>" +
      '<button class="btn main" type="button" data-pbx="xlsx">Unduh Excel</button><button class="btn main" type="button" data-pbx="pdf">Unduh PDF</button>' +
      (n ? '<button class="btn" type="button" data-pbx="kosong">Hapus centang</button>' : "") +
      '<button class="btn" type="button" data-pbx="simpan" title="Simpan survei sendiri ke file .json untuk cadangan atau dipindah ke komputer lain">Simpan survei</button>' +
      '<button class="btn" type="button" data-pbx="buka">Buka survei</button></div>';
  }

  // ---------- formulir survei
  function isian(nama, label, v, extra) {
    return '<label>' + label + '<input name="' + nama + '" value="' + esc(v) + '" ' + (extra || "") + "></label>";
  }
  function gambarForm(pesan) {
    var p = aktif, d = data(p), s = d.survei[ubahKe] || { toko: "", harga: "", tgl: hariIni(), kontak: "", cat: "" };
    var hid = otomatis(p).filter(function (x) { return d.sembunyi.indexOf(x.id) >= 0; });
    dlg.innerHTML = '<form method="dialog" class="pbform"><b>' + esc(lengkap(p)) + '</b><div class="src">Harga utama Rp ' + rupiah(p.price) + " per " + esc(p.unit) + ", " + esc(o.sumber[p.src]) + "</div>" +
      (d.survei.length ? "<ul>" + d.survei.map(function (x, i) {
        return "<li><b>Rp " + rupiah(x.harga) + "</b> " + esc(survei(x).s.replace(/^Survei: /, "")) + ' <button type="button" class="pblink" data-ubah="' + i + '">ubah</button> <button type="button" class="pblink" data-hapus="' + i + '">hapus</button></li>';
      }).join("") + "</ul>" : "") +
      (hid.length ? '<div class="src">Disembunyikan:</div><ul>' + hid.map(function (x) {
        return "<li>Rp " + rupiah(x.h) + " " + esc(x.s) + ' <button type="button" class="pblink" data-tampil="' + esc(x.id) + '">tampilkan lagi</button></li>';
      }).join("") + "</ul>" : "") +
      "<h3>" + (d.survei[ubahKe] ? "Ubah harga survei" : "Tambah harga survei") + "</h3>" +
      isian("toko", "Nama toko atau pemasok", s.toko, 'maxlength="200"') + isian("harga", "Harga per " + esc(p.unit) + " (Rp)", s.harga === "" ? "" : String(s.harga).replace(".", ","), 'inputmode="decimal"') +
      isian("tgl", "Tanggal", s.tgl, 'type="date"') + isian("kontak", "Tautan, telepon, atau alamat", s.kontak, 'maxlength="500"') + isian("cat", "Catatan (boleh kosong)", s.cat, 'maxlength="500"') +
      '<div class="pbpesan" role="alert">' + esc(pesan || "") + '</div><div class="gbaksi"><button type="button" class="btn" data-tutup="1">Tutup</button><button type="submit" class="btn main">' + (d.survei[ubahKe] ? "Simpan perubahan" : "Tambah") + "</button></div></form>";
  }
  function buka(p) {
    if (!dlg) {
      dlg = document.createElement("dialog"); dlg.className = "gbdlg";
      dlg.addEventListener("submit", function (ev) { ev.preventDefault(); kirim(ev.target); });
      dlg.addEventListener("click", function (ev) {
        var b = ev.target.closest("button"), d;
        if (!b || !aktif) return;
        if (b.hasAttribute("data-tutup")) { dlg.close(); return; }
        d = data(aktif, true);
        if (b.hasAttribute("data-ubah")) ubahKe = +b.getAttribute("data-ubah");
        else if (b.hasAttribute("data-hapus")) { d.survei.splice(+b.getAttribute("data-hapus"), 1); ubahKe = -1; }
        else if (b.hasAttribute("data-tampil")) d.sembunyi = d.sembunyi.filter(function (x) { return x !== b.getAttribute("data-tampil"); });
        else return;
        rapikan(aktif); simpan(); gambarForm(); o.render();
      });
      document.body.appendChild(dlg);
    }
    aktif = p; ubahKe = -1; gambarForm(); dlg.showModal();
    dlg.querySelector("[name=toko]").focus();
  }
  function kirim(f) {
    var h = angka(f.elements.harga.value), toko = teks(f.elements.toko.value), el = dlg.querySelector(".pbpesan");
    if (!toko) { el.textContent = "Isi nama toko atau pemasoknya."; f.elements.toko.focus(); return; }
    if (!(h > 0)) { el.textContent = "Harga belum terbaca. Tulis misalnya 85.000 atau 85000."; f.elements.harga.focus(); return; }
    var d = data(aktif, true), s = { toko: toko, harga: h, tgl: tanggal(f.elements.tgl.value), kontak: teks(f.elements.kontak.value, 500), cat: teks(f.elements.cat.value, 500) };
    if (d.survei[ubahKe]) d.survei[ubahKe] = s; else d.survei.push(s);
    simpan(); o.render();
    if (h < aktif.price / 5 || h > aktif.price * 5) {
      ubahKe = d.survei.indexOf(s);
      gambarForm("Tersimpan, tetapi harganya jauh dari harga utama. Periksa apakah satuannya sama-sama per " + aktif.unit + ".");
    } else dlg.close();
  }

  // ---------- file .json
  function unduhJson() {
    var n = Object.keys(st).length;
    if (!n) { alert("Belum ada survei yang diisi."); return; }
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ format: "ahsp-survei", versi: 1, barang: st }, null, 1)], { type: "application/json" }));
    a.download = "Survei harga " + hariIni() + ".json";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
  }
  // Isi file ditambahkan ke yang sudah ada; survei yang sama persis tidak digandakan
  function gabung(d) {
    if (!d || d.format !== "ahsp-survei") throw new Error("bukan file survei harga");
    var x = bersih(d.barang), n = 0;
    Object.keys(x).forEach(function (k) {
      if (!Object.prototype.hasOwnProperty.call(st, k)) st[k] = { nama: x[k].nama, satuan: x[k].satuan, survei: [], sembunyi: [] };
      var ada = st[k].survei.map(function (s) { return JSON.stringify(s); });
      x[k].survei.forEach(function (s) { if (ada.indexOf(JSON.stringify(s)) < 0) { st[k].survei.push(s); n++; } });
      x[k].sembunyi.forEach(function (s) { if (st[k].sembunyi.indexOf(s) < 0) st[k].sembunyi.push(s); });
    });
    return n;
  }
  function bukaJson() {
    var f = document.createElement("input");
    f.type = "file"; f.accept = ".json,application/json";
    f.addEventListener("change", function () {
      if (!f.files[0]) return;
      var r = new FileReader();
      r.onload = function () {
        try { var n = gabung(JSON.parse(r.result)); simpan(); o.render(); o.toast(n + " harga survei ditambahkan."); }
        catch (err) { alert("File tidak bisa dibuka: " + err.message); }
      };
      r.readAsText(f.files[0]);
    });
    f.click();
  }

  // "Polos Diameter 6 mm" tidak jelas tanpa kelompoknya, "Besi Beton"
  function lengkap(p) { return p.name + (p.group && p.group.toLowerCase().trim() !== p.name.toLowerCase().trim() ? " (" + p.group + ")" : ""); }
  function untukEkspor(list) {
    return { tgl: hariIni(), rows: list.map(function (p) {
      return { nama: lengkap(p), satuan: p.unit, harga: p.price, sumber: o.sumber[p.src] + (p.page ? ", hal. " + p.page : ""), pb: dari(p).list };
    }) };
  }
  function ekspor(b, list) {
    var l = terpilih(list), label = b.textContent;
    if (!l.length) { alert("Tidak ada bahan di hasil ini."); return; }
    b.disabled = true; b.textContent = "Membuat\u2026";
    setTimeout(function () {
      Promise.resolve().then(function () {
        return b.getAttribute("data-pbx") === "pdf" ? AHSPExport.surveiPdf(untukEkspor(l)) : AHSPExport.surveiExcel(untukEkspor(l));
      }).catch(function (err) { console.error(err); alert("Gagal membuat file: " + err.message); })
        .then(function () { b.textContent = label; b.disabled = false; });
    }, 30);
  }

  // o: { box, prices, sumber, render, list, toast }
  function mount(opsi) {
    o = opsi; st = baca();
    o.box.addEventListener("click", function (ev) {
      var b = ev.target.closest("button");
      if (!b) return;
      if (b.hasAttribute("data-pbisi")) buka(o.prices[+b.getAttribute("data-pbisi")]);
      else if (b.hasAttribute("data-pbsem")) {
        data(o.prices[+b.getAttribute("data-pbsem")], true).sembunyi.push(b.getAttribute("data-id"));
        simpan(); o.render(); o.toast("Pembanding disembunyikan. Tampilkan lagi lewat tombol Atur.");
      } else if (b.hasAttribute("data-pbx")) {
        var a = b.getAttribute("data-pbx");
        if (a === "simpan") unduhJson(); else if (a === "buka") bukaJson();
        else if (a === "kosong") { centang = {}; o.render(); } else ekspor(b, o.list());
      }
    });
    o.box.addEventListener("change", function (ev) {
      var i = ev.target.getAttribute("data-pbc");
      if (i === null) return;
      if (ev.target.checked) centang[i] = 1; else delete centang[i];
      var bar = o.box.querySelector(".pbbar");
      if (bar) bar.outerHTML = bilah(o.list());
    });
  }

  window.AHSPPembanding = { mount: mount, kepala: kepala, sel: sel, kotak: kotak, bilah: bilah, dari: dari, angka: angka, bersih: bersih, gabung: gabung,
    kunci: kunci, untukEkspor: untukEkspor, isi: function () { return st; } };
})();
