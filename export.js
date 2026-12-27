/* Ekspor analisis terpilih ke Excel (ExcelJS) dan PDF (jsPDF + AutoTable). Semua berjalan offline di browser. */
(function () {
  "use strict";

  var BUK_DEFAULT = 0.15; // sama dengan yang dipakai Perbup 33/2026
  var NAVY = "FF1F3A5F", HEAD = "FFDCE6F1", INPUT = "FFFFF9DB", WARN = "FFB42318";
  var MONEY = '#,##0.00;-#,##0.00;"-"';

  function fileOf(e) { return (window.AHSP_FILES || {})[e.fk || e.src] || e.src_label; }

  function sumKind(r) {
    if (/harga\s+satuan\s+pekerjaan/i.test(r.u)) return "F";
    if (/biaya\s+umum/i.test(r.u)) return "E";
    if (/\(A\s*\+\s*B/i.test(r.u)) return "D";
    return "S";
  }

  function koefSrc(e) { return e.ext ? e.src_label : e.ed === "2026" ? "SE DJBK 182/2025" : "SE DJBK 47/2026"; }
  function sourceLine(e) { return e.ext ? e.src_label : e.src_label + ", hal. " + e.page + " (halaman file PDF)"; }

  // Keterangan asal harga satu baris; kosong untuk HSPK yang harganya memang dari dokumennya sendiri
  function priceSource(e, r) {
    if (e.src !== "AHSP") return "";
    if (!r.p) return "BELUM ADA HARGA";
    var s = (window.AHSP_SUMBER || {})[r.p.s] || r.p.s;
    return (r.q === 2 ? "Padanan: " + r.p.n + ". " : r.q === 3 ? "Luar Kab. Bandung: " + r.p.n + ". " : "") +
      s + (r.p.hal ? ", hal. " + r.p.hal : "") + (r.p.c ? ". " + r.p.c : "");
  }

  function fileName(list, ext) {
    var n = list.length === 1
      ? list[0].src + " " + list[0].code + " " + list[0].title
      : "Analisa " + list.length + " pekerjaan";
    return n.replace(/[\\/:*?"<>|\x00-\x1f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 90).trim() + "." + ext;
  }

  function download(blob, name) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
  }

  // ------------------------------------------------------------------ Excel
  // Kolom TKDN: setelah kolom sumber harga (AHSP) atau langsung setelah Jumlah (HSPK)
  function tkdnNote(e) {
    return "TKDN: perkiraan. Upah 100%; bahan memakai nilai tengah TKDN produk bersertifikat di daftar inventarisasi P3DN " +
      "Kemenperin; peralatan dan bahan tanpa data dihitung 0 (sel kosong), jadi hasilnya batas bawah. Ganti dengan nilai " +
      "sertifikat produk yang dipakai. Biaya umum dan keuntungan tidak dihitung sebagai KDN." +
      (e.tkdn_c !== null && e.tkdn_c !== undefined ? " Data TKDN tersedia untuk " + Math.round(e.tkdn_c) + "% nilai A+B+C." : "");
  }

  function tkdnSrc(r) {
    var m = (window.AHSP_TKDN || [])[r.tks];
    return r.tks === -1 ? "upah" : r.tks === -2 ? "TKDN pekerjaan HSPK" : m ? m[0] + " (nilai tengah " + m[4] + " produk)" : "";
  }

  function border(row) {
    for (var c = 1; c <= row.worksheet.lastCol; c++) {
      row.getCell(c).border = ["top", "left", "bottom", "right"].reduce(function (o, k) {
        o[k] = { style: "thin", color: { argb: "FFB8C2CC" } }; return o;
      }, {});
      if (!row.getCell(c).alignment) row.getCell(c).alignment = { vertical: "middle", wrapText: c === 2 };
    }
  }

  function fill(cell, argb) { cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: argb } }; }

  function sheetName(wb, e) {
    var base = ((e.fk || e.src) + " " + e.code).slice(0, 27), name = base, n = 2;
    while (wb.getWorksheet(name)) name = base + " (" + (n++) + ")";
    return name;
  }

  // Mengembalikan alamat sel harga satuan (F) agar bisa dirujuk sheet Rekap
  function addSheet(wb, e) {
    var ws = wb.addWorksheet(sheetName(wb, e), {
      pageSetup: { paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0,
        margins: { left: 0.5, right: 0.5, top: 0.6, bottom: 0.6, header: 0.3, footer: 0.3 } },
      views: [{ showGridLines: false }]
    });
    [6, 46, 11, 10, 12, 18, 20].forEach(function (w, i) { ws.getColumn(i + 1).width = w; });

    ws.priceCol = e.src === "AHSP";
    if (ws.priceCol) ws.getColumn(8).width = 58;
    var T = ws.priceCol ? 9 : 8, K = T + 1, TL = String.fromCharCode(64 + T), KL = String.fromCharCode(64 + K);
    ws.lastCol = K;
    ws.getColumn(T).width = 10; ws.getColumn(K).width = 18;

    ws.mergeCells("A1:G1");
    ws.getCell("A1").value = "ANALISA HARGA SATUAN PEKERJAAN";
    ws.getCell("A1").font = { bold: true, size: 14, color: { argb: NAVY } };
    [["Kode", e.code], ["Pekerjaan", e.title], ["Satuan", e.unit || "-"], ["Sumber", sourceLine(e)]].forEach(function (p, i) {
      var r = i + 2;
      ws.mergeCells(r, 2, r, 7);
      ws.getCell(r, 1).value = p[0];
      ws.getCell(r, 1).font = { size: 9, color: { argb: "FF667085" } };
      ws.getCell(r, 2).value = p[1];
      ws.getCell(r, 2).font = { bold: i < 2 };
      ws.getCell(r, 2).alignment = { wrapText: true, vertical: "top", horizontal: "left" };
    });
    ws.getColumn(1).width = 10;
    if (e.title.length > 100) ws.getRow(3).height = 15 * Math.ceil(e.title.length / 100);

    var h = ws.getRow(7);
    ["No", "Uraian", "Kode", "Satuan", "Koefisien", "Harga Satuan (Rp)", "Jumlah Harga (Rp)"].forEach(function (t, i) {
      var c = h.getCell(i + 1);
      c.value = t; c.font = { bold: true, color: { argb: "FFFFFFFF" } };
      c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      fill(c, NAVY);
    });
    (ws.priceCol ? [[8, "Sumber Harga"]] : []).concat([[T, "TKDN (%)"], [K, "Nilai KDN (Rp)"]]).forEach(function (p) {
      var c = h.getCell(p[0]);
      c.value = p[1]; c.font = { bold: true, color: { argb: "FFFFFFFF" } };
      c.alignment = { horizontal: "center", vertical: "middle", wrapText: true }; fill(c, NAVY);
    });
    h.height = 20; border(h);

    var r = 8, items = [], sections = [], val = {}, at = {};

    function total(label, no, kind, pct) {
      var row = ws.getRow(r), cell = row.getCell(7), f, v;
      if (kind === "S") {
        v = items.reduce(function (s, i) { return s + i.v; }, 0);
        f = items.length ? "SUM(G" + items[0].r + ":G" + items[items.length - 1].r + ")" : "0";
        var kv = items.reduce(function (s, i) { return s + i.k; }, 0);
        row.getCell(K).value = { formula: items.length ? "SUM(" + KL + items[0].r + ":" + KL + items[items.length - 1].r + ")" : "0", result: kv };
        row.getCell(K).numFmt = MONEY;
        sections.push({ r: r, v: v, k: kv }); items = [];
      } else if (kind === "D") {
        v = sections.reduce(function (s, i) { return s + i.v; }, 0);
        f = sections.map(function (s) { return "G" + s.r; }).join("+") || "0";
        var kd = sections.reduce(function (s, i) { return s + i.k; }, 0);
        row.getCell(K).value = { formula: sections.map(function (s) { return KL + s.r; }).join("+") || "0", result: kd };
        row.getCell(K).numFmt = MONEY;
        row.getCell(T).value = { formula: "IF(G" + r + "=0,0," + KL + r + "/G" + r + "*100)", result: v ? kd / v * 100 : 0 };
        row.getCell(T).numFmt = "0.00"; fill(row.getCell(T), HEAD);
      } else if (kind === "E") {
        v = val.D * pct; f = "G" + at.D + "*F" + r;
        row.getCell(6).value = pct; row.getCell(6).numFmt = "0.0#%"; fill(row.getCell(6), INPUT);
      } else {
        v = Math.round(val.D + val.E); f = "ROUND(G" + at.D + "+G" + at.E + ",0)";
      }
      val[kind] = v; at[kind] = r;
      row.getCell(1).value = no; row.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
      row.getCell(2).value = label;
      ws.mergeCells(r, 2, r, kind === "E" ? 5 : 6);
      row.getCell(2).alignment = { horizontal: kind === "S" ? "right" : "left", vertical: "middle" };
      cell.value = { formula: f, result: v }; cell.numFmt = MONEY;
      border(row); row.font = { bold: true };
      if (kind === "F") for (var c = 1; c <= 7; c++) fill(row.getCell(c), HEAD);
      if (kind === "D") at.T = TL + r;
      r++;
    }

    function need(kind) { // baris yang tidak tercantum di PDF tetap dibuat agar rumus utuh
      if (at[kind]) return;
      if (kind === "E") need("D");
      if (kind === "F") need("E");
      if (kind === "D" && items.length) total("Jumlah Harga", "", "S");
      total({ D: "Jumlah Harga Tenaga Kerja, Bahan dan Peralatan (A+B+C)", E: "Biaya Umum dan Keuntungan",
        F: "Harga Satuan Pekerjaan (D+E)" }[kind], kind, kind, BUK_DEFAULT);
    }

    e.rows.forEach(function (x) {
      var row = ws.getRow(r);
      if (x.t === "sum" && e.src === "ASB") { // ASB: jumlah dan rekap disalin dari PDF apa adanya
        row.getCell(2).value = x.u; ws.mergeCells(r, 2, r, 6);
        row.getCell(2).alignment = { horizontal: "right", vertical: "middle" };
        if (x.pct) { row.getCell(6).value = x.pct; }
        row.getCell(7).value = x.j; row.getCell(7).numFmt = MONEY;
        border(row); row.font = { bold: true };
        at.F = r; val.F = x.j; r++;
        return;
      }
      if (x.t === "sum") {
        var k = sumKind(x);
        if (k === "E") need("D");
        if (k === "F") need("E");
        total(x.u, x.no, k, x.pct ? parseFloat(x.pct.replace(",", ".")) / 100 : BUK_DEFAULT);
        return;
      }
      row.getCell(1).value = x.no; row.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
      row.getCell(2).value = x.u;
      if (x.t === "head") {
        border(row); row.font = { bold: true };
        if (/^[A-C]$/.test(x.no)) for (var c = 1; c <= K; c++) fill(row.getCell(c), "FFF2F5F9");
      } else {
        row.getCell(2).alignment = { vertical: "middle", wrapText: true, indent: 1 };
        row.getCell(3).value = x.kode; row.getCell(4).value = x.s;
        row.getCell(3).alignment = row.getCell(4).alignment = { horizontal: "center", vertical: "middle" };
        row.getCell(5).value = x.kn === null ? x.k : x.kn; row.getCell(5).numFmt = "#,##0.0000####";
        row.getCell(6).numFmt = MONEY; fill(row.getCell(6), INPUT);
        if (x.h !== null) row.getCell(6).value = x.h;
        var v = (x.kn || 0) * (x.h || 0);
        row.getCell(7).value = { formula: "E" + r + "*F" + r, result: v }; row.getCell(7).numFmt = MONEY;
        var tk = x.tk === null || x.tk === undefined ? null : x.tk;
        row.getCell(T).numFmt = "0.00"; fill(row.getCell(T), tk === null ? "FFFDE3CF" : INPUT);
        if (tk !== null) row.getCell(T).value = tk;
        if (tkdnSrc(x)) row.getCell(T).note = tkdnSrc(x);
        row.getCell(K).value = { formula: "G" + r + "*" + TL + r + "/100", result: v * (tk || 0) / 100 };
        row.getCell(K).numFmt = MONEY;
        items.push({ r: r, v: v, k: v * (tk || 0) / 100 });
        border(row);
        var src = priceSource(e, x);
        if (src) {
          row.getCell(8).value = src;
          row.getCell(8).alignment = { wrapText: true, vertical: "middle" };
          row.getCell(8).font = { size: 8, bold: !x.p, color: { argb: !x.p || x.p.x ? WARN : "FF667085" } };
        }
        row.height = Math.max(15, 15 * Math.ceil(x.u.length / 44), 11.5 * Math.ceil(src.length / 66) + 3);
      }
      r++;
    });
    if (e.src !== "ASB") need("F");

    var notes = [];
    if (e.src === "AHSP") notes.push("Koefisien dari " + koefSrc(e) + ", yang tidak memuat harga. Harga satuan diambil dari sumber di kolom H. " +
      "Biaya umum dan keuntungan diisi 15%, dapat diubah antara 10% dan 15%.");
    if (e.price !== null && Math.abs(val.F - e.price) > 1) {
      var small = Math.abs(val.F - e.price) < 0.005 * e.price;
      notes.push((small ? "Harga di PDF Rp " : "PERHATIAN: hasil hitung ulang berbeda dari harga di PDF, yaitu Rp ") +
        e.price.toLocaleString("id-ID") + (small ? "; selisih kecil karena koefisien di PDF sudah dibulatkan." : "."));
    }
    (e.warn || []).forEach(function (w) { notes.push("PERHATIAN: " + w); });
    if ((e.notes || []).length) notes.push(e.notes.join(" "));
    notes.push(tkdnNote(e) + " Sel TKDN oranye = belum ada data.");
    r++;
    notes.forEach(function (t) {
      ws.mergeCells(r, 1, r, 7);
      var c = ws.getCell(r, 1);
      c.value = t; c.alignment = { wrapText: true, vertical: "top" };
      c.font = { size: 9, italic: true, color: { argb: /^PERHATIAN/.test(t) ? WARN : "FF667085" } };
      ws.getRow(r).height = 13 * Math.ceil(t.length / 120);
      r++;
    });
    return { name: ws.name, cell: "G" + at.F, value: val.F, tkdn: at.T, tkdnValue: e.tkdn };
  }
  function rekapTkdn(ref) {
    return ref.tkdn ? { formula: "'" + ref.name + "'!" + ref.tkdn, result: ref.tkdnValue || 0 } : ref.tkdnValue;
  }

  function buildWorkbook(list) {
    var wb = new ExcelJS.Workbook();
    wb.calcProperties.fullCalcOnLoad = true;
    var rk = list.length > 1 ? wb.addWorksheet("Rekap", {
      views: [{ showGridLines: false, state: "frozen", ySplit: 3 }],
      pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 }
    }) : null;
    var refs = list.map(function (e) { return addSheet(wb, e); });
    if (rk) {
      [5, 14, 70, 10, 22, 12, 44].forEach(function (w, i) { rk.getColumn(i + 1).width = w; });
      rk.getCell("A1").value = "REKAP HARGA SATUAN PEKERJAAN";
      rk.getCell("A1").font = { bold: true, size: 14, color: { argb: NAVY } };
      ["No", "Kode", "Uraian Pekerjaan", "Satuan", "Harga Satuan (Rp)", "TKDN (%)", "Sumber"].forEach(function (t, i) {
        var c = rk.getCell(3, i + 1);
        c.value = t; c.font = { bold: true, color: { argb: "FFFFFFFF" } }; fill(c, NAVY);
        c.alignment = { horizontal: "center", vertical: "middle" };
      });
      list.forEach(function (e, i) {
        var row = rk.getRow(i + 4), ref = refs[i];
        row.values = [i + 1, { text: e.code, hyperlink: "#'" + ref.name + "'!A1" }, e.title, e.unit,
          { formula: "'" + ref.name + "'!" + ref.cell, result: ref.value },
          rekapTkdn(ref), sourceLine(e)];
        row.getCell(6).numFmt = "0.00";
        row.getCell(2).font = { color: { argb: "FF1F6FEB" }, underline: true };
        row.getCell(3).alignment = { wrapText: true, vertical: "middle" };
        row.getCell(5).numFmt = MONEY;
        if (e.title.length > 75) row.height = 15 * Math.ceil(e.title.length / 72);
      });
    }
    sertSheet(wb, list);
    return wb;
  }

  // Sheet daftar sertifikat TKDN untuk jenis bahan yang dipakai di analisis yang diekspor
  function sertSheet(wb, list) {
    var M = window.AHSP_TKDN || [], S = window.AHSP_TKDN_SERT || [], used = [];
    list.forEach(function (e) {
      e.rows.forEach(function (r) { if (r.t === "item" && typeof r.tks === "number" && r.tks >= 0 && used.indexOf(r.tks) === -1) used.push(r.tks); });
    });
    used = used.filter(function (i) { return (S[i] || []).length; });
    if (!used.length) return;
    var ws = wb.addWorksheet("Sertifikat TKDN", { views: [{ showGridLines: false, state: "frozen", ySplit: 3 }] });
    [26, 36, 44, 10, 10, 11, 14, 8, 14, 12].forEach(function (w, i) { ws.getColumn(i + 1).width = w; });
    ws.getCell("A1").value = "SERTIFIKAT TKDN BERLAKU (tkdn.kemenperin.go.id)";
    ws.getCell("A1").font = { bold: true, size: 13, color: { argb: NAVY } };
    ws.getCell("A2").value = "Nomor sertifikat tidak tersedia di data publik; ID adalah nomor basis data Kemenperin. " +
      "Syarat pengadaan: TKDN >= 25% dan TKDN + BMP >= 40%.";
    ws.getCell("A2").font = { size: 9, italic: true, color: { argb: "FF667085" } };
    ["Jenis bahan", "Perusahaan", "Produk / merek / tipe", "TKDN (%)", "BMP (%)", "TKDN+BMP (%)", "Berlaku s.d.", "LVI", "Provinsi", "ID"]
      .forEach(function (t, i) { var c = ws.getCell(3, i + 1); c.value = t; c.font = { bold: true, color: { argb: "FFFFFFFF" } }; fill(c, NAVY); });
    var r = 4;
    used.forEach(function (i) {
      S[i].forEach(function (c) {
        var row = ws.getRow(r++);
        row.values = [M[i][0], { text: c[1], hyperlink: c[11] }, [c[2], c[3], c[4]].filter(function (x) { return x && x !== "-"; }).join(" · "),
          c[5], c[6], c[7], c[8], c[9], c[10], c[0]];
        row.getCell(2).font = { color: { argb: "FF1F6FEB" }, underline: true };
        [4, 5, 6].forEach(function (k) { row.getCell(k).numFmt = "0.00"; });
      });
    });
  }

  function toExcel(list) {
    return buildWorkbook(list).xlsx.writeBuffer().then(function (buf) {
      download(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), fileName(list, "xlsx"));
    });
  }

  // -------------------------------------------------------------------- PDF
  // Font bawaan PDF tidak punya semua simbol, jadi diganti padanannya
  var GLYPH = { "∅": "Ø", "φ": "Ø", "≤": "<=", "≥": ">=", "−": "-", "–": "-", "—": "-", "⅝": "5/8", "Δ": "segitiga",
    "“": '"', "”": '"', "‘": "'", "’": "'", "●": "-", "•": "-" };
  function pdfText(s) {
    return String(s === null || s === undefined ? "" : s)
      .replace(/[^\x00-\x7f]/g, function (c) { return GLYPH[c] || (c.charCodeAt(0) < 256 ? c : "?"); });
  }
  function pc(v) { return v.toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function rp(v) {
    return v === null || v === undefined ? ""
      : v.toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function buildPdf(list) {
    var doc = new jspdf.jsPDF({ unit: "mm", format: "a4" });
    var L = 14, W = 182;
    list.forEach(function (e, i) {
      if (i) doc.addPage();
      doc.setTextColor(31, 58, 95).setFont("helvetica", "bold").setFontSize(13);
      doc.text("ANALISA HARGA SATUAN PEKERJAAN", L, 17);
      var y = 24;
      [["Kode", e.code], ["Pekerjaan", e.title], ["Satuan", e.unit || "-"], ["Sumber", sourceLine(e)]].forEach(function (p) {
        doc.setFontSize(9).setFont("helvetica", "normal").setTextColor(102, 112, 133);
        doc.text(p[0], L, y);
        doc.setTextColor(28, 34, 48).setFont("helvetica", p[0] === "Kode" || p[0] === "Pekerjaan" ? "bold" : "normal");
        var lines = doc.splitTextToSize(pdfText(p[1]), W - 24);
        doc.text(lines, L + 24, y);
        y += 4.2 * lines.length + 0.8;
      });

      var body = e.rows.map(function (r) {
        var bold = { fontStyle: "bold" };
        if (r.t === "head") {
          return [{ content: r.no, styles: bold }, { content: pdfText(r.u), colSpan: 7, styles: bold }];
        }
        if (r.t === "sum") {
          var k = sumKind(r), st = { fontStyle: "bold", halign: k === "S" ? "right" : "left" };
          if (k === "F") st.fillColor = [220, 230, 241];
          var F = k === "F" ? { fontStyle: "bold", fillColor: [220, 230, 241] } : bold;
          if (k === "E") {
            return [{ content: r.no, styles: bold }, { content: pdfText(r.u), colSpan: 4, styles: st },
              { content: r.pct || "....%", styles: bold }, { content: rp(r.j), styles: bold }, ""];
          }
          return [{ content: r.no, styles: F }, { content: pdfText(r.u), colSpan: 5, styles: st },
            { content: rp(r.j), styles: F },
            { content: k === "D" && e.tkdn !== null && e.tkdn !== undefined ? pc(e.tkdn) : "", styles: F }];
        }
        return [r.no, pdfText(r.u), r.kode, pdfText(r.s), pdfText(r.k), rp(r.h), rp(r.j),
          r.tk === null || r.tk === undefined ? "-" : pc(r.tk)];
      });
      doc.autoTable({
        startY: y + 1, margin: { left: L, right: L, bottom: 16 }, theme: "grid",
        head: [["No", "Uraian", "Kode", "Satuan", "Koefisien", "Harga Satuan (Rp)", "Jumlah Harga (Rp)", "TKDN (%)"]],
        body: body, rowPageBreak: "avoid",
        styles: { font: "helvetica", fontSize: 8, cellPadding: 1.4, lineColor: [184, 194, 204], lineWidth: 0.15, textColor: [28, 34, 48], valign: "middle" },
        headStyles: { fillColor: [31, 58, 95], textColor: 255, halign: "center" },
        columnStyles: { 0: { cellWidth: 9, halign: "center" }, 2: { cellWidth: 18, halign: "center" },
          3: { cellWidth: 16, halign: "center" }, 4: { cellWidth: 19, halign: "right" },
          5: { cellWidth: 26, halign: "right" }, 6: { cellWidth: 28, halign: "right" }, 7: { cellWidth: 14, halign: "right" } }
      });

      y = doc.lastAutoTable.finalY + 6;
      function note(t, warn) {
        doc.setFontSize(8).setFont("helvetica", warn ? "bold" : "normal");
        doc.setTextColor.apply(doc, warn ? [180, 35, 24] : [102, 112, 133]);
        doc.splitTextToSize(pdfText(t), W).forEach(function (ln) {
          if (y > 280) { doc.addPage(); y = 18; }
          doc.text(ln, L, y); y += 3.8;
        });
        y += 1;
      }
      (e.warn || []).forEach(function (w) { note("PERHATIAN: " + w, true); });
      if (e.src === "AHSP") {
        note("Koefisien dari " + koefSrc(e) + "; biaya umum dan keuntungan 15%. Sumber harga satuan:", false);
        var bySource = {}, order = [];
        e.rows.forEach(function (r) {
          if (r.t !== "item") return;
          var s = priceSource(e, r);
          if (!bySource[s]) { bySource[s] = []; order.push(s); }
          if (bySource[s].indexOf(r.u) === -1) bySource[s].push(r.u);
        });
        order.forEach(function (s) { note("- " + bySource[s].join("; ") + ": " + s, s === "BELUM ADA HARGA"); });
      }
      if ((e.notes || []).length) note(e.notes.join(" "), false);
      if (e.tkdn !== null && e.tkdn !== undefined) note("Perkiraan TKDN " + pc(e.tkdn) + "%. " + tkdnNote(e), false);
    });

    var n = doc.getNumberOfPages();
    for (var p = 1; p <= n; p++) {
      doc.setPage(p).setFontSize(7.5).setFont("helvetica", "normal").setTextColor(102, 112, 133);
      doc.text("Disalin dari dokumen sumber; cek ulang ke PDF asli sebelum dipakai.", L, 290);
      doc.text(p + " / " + n, L + W, 290, { align: "right" });
    }
    return doc;
  }

  function toPdf(list) {
    download(buildPdf(list).output("blob"), fileName(list, "pdf"));
    return Promise.resolve();
  }

  // ------------------------------------------------------------------- RAB
  function roman(n) {
    var r = "", m = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
    m.forEach(function (x) { while (n >= x[0]) { r += x[1]; n -= x[0]; } });
    return r;
  }
  function rabFile(d, ext) { return ("RAB " + d.name).replace(/[\\/:*?"<>|\x00-\x1f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 90) + "." + ext; }
  // Volume berupa hitungan ditulis sebagai rumus Excel agar tetap terlihat asalnya
  function volCell(it) {
    var s = String(it.volExpr || "").trim().replace(/\s+/g, "").replace(/[x×]/gi, "*").replace(/:/g, "/");
    if (s.indexOf(",") !== -1) s = s.replace(/\.(?=\d{3}(?!\d))/g, "").replace(/,/g, ".");
    var v = isNaN(it.vol) ? 0 : it.vol;
    return /[*/+()]|\d-/.test(s) && /^[0-9.+\-*/()]+$/.test(s) && !isNaN(it.vol) ? { formula: s, result: v } : v;
  }

  // d = { name, lokasi, ta, ppn, c: hasil AHSPRab.compute }
  function buildRabWorkbook(d) {
    var wb = new ExcelJS.Workbook();
    wb.calcProperties.fullCalcOnLoad = true;
    var ws = wb.addWorksheet("RAB", {
      views: [{ showGridLines: false, state: "frozen", ySplit: 6 }],
      pageSetup: { paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0,
        margins: { left: 0.5, right: 0.5, top: 0.6, bottom: 0.6, header: 0.3, footer: 0.3 }, printTitlesRow: "6:6" }
    });
    var refs = {}, list = [];
    d.c.sections.forEach(function (s) {
      s.items.forEach(function (it) { if (it.e && !it.e.m && !refs[it.e.id]) { list.push(it.e); refs[it.e.id] = addSheet(wb, it.e); } });
    });
    [6, 16, 58, 9, 12, 18, 20, 10, 18].forEach(function (w, i) { ws.getColumn(i + 1).width = w; });
    ws.lastCol = 9;
    ws.mergeCells("A1:I1");
    ws.getCell("A1").value = "RENCANA ANGGARAN BIAYA (RAB)";
    ws.getCell("A1").font = { bold: true, size: 14, color: { argb: NAVY } };
    [["Kegiatan", d.name], ["Lokasi", d.lokasi || "-"], ["Tahun anggaran", d.ta || "-"]].forEach(function (p, i) {
      ws.getCell(i + 2, 1).value = p[0]; ws.getCell(i + 2, 1).font = { size: 9, color: { argb: "FF667085" } };
      ws.mergeCells(i + 2, 3, i + 2, 9); ws.getCell(i + 2, 3).value = p[1]; ws.getCell(i + 2, 3).font = { bold: i === 0 };
    });
    var h = ws.getRow(6);
    ["No", "Kode", "Uraian Pekerjaan", "Satuan", "Volume", "Harga Satuan (Rp)", "Jumlah Harga (Rp)", "TKDN (%)", "Nilai KDN (Rp)"].forEach(function (t, i) {
      var c = h.getCell(i + 1);
      c.value = t; c.font = { bold: true, color: { argb: "FFFFFFFF" } }; fill(c, NAVY);
      c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    });
    h.height = 30; border(h);

    var r = 7, subs = [];
    d.c.sections.forEach(function (s, si) {
      var row = ws.getRow(r);
      row.getCell(1).value = roman(si + 1); row.getCell(2).value = s.name;
      ws.mergeCells(r, 2, r, 9);
      border(row); row.font = { bold: true };
      for (var k = 1; k <= 9; k++) fill(row.getCell(k), "FFF2F5F9");
      r++;
      var first = r;
      s.items.forEach(function (it, ii) {
        var row = ws.getRow(r), e = it.e, ref = e && !e.m && refs[e.id];
        row.getCell(1).value = ii + 1;
        row.getCell(2).value = ref ? { text: e.src + " " + e.code, hyperlink: "#'" + ref.name + "'!A1" } : e ? "LS" : it.id;
        if (!e || ref) row.getCell(2).font = { color: { argb: "FF1F6FEB" }, underline: !!e };
        if (e && e.m && e.d) row.getCell(3).note = e.d;
        row.getCell(3).value = e ? e.title : "Analisa tidak ditemukan";
        row.getCell(4).value = e ? e.unit : "";
        row.getCell(5).value = volCell(it); row.getCell(5).numFmt = "#,##0.00##"; fill(row.getCell(5), INPUT);
        row.getCell(6).value = ref ? { formula: "'" + ref.name + "'!" + ref.cell, result: ref.value || 0 } : e && e.price || 0;
        row.getCell(6).numFmt = MONEY;
        row.getCell(7).value = { formula: "E" + r + "*F" + r, result: it.jumlah }; row.getCell(7).numFmt = MONEY;
        row.getCell(8).value = ref ? rekapTkdn(ref) : null; row.getCell(8).numFmt = "0.00";
        row.getCell(9).value = { formula: "G" + r + "*H" + r + "/100", result: it.jumlah * (it.tkdn || 0) / 100 }; row.getCell(9).numFmt = MONEY;
        [1, 2, 4].forEach(function (k) { row.getCell(k).alignment = { horizontal: "center", vertical: "middle" }; });
        border(row);
        row.getCell(3).alignment = { wrapText: true, vertical: "middle" };
        if (!e || !e.price || e.lack) for (var c = 1; c <= 9; c++) if (c !== 5) fill(row.getCell(c), "FFFDE3CF");
        if (e && e.m && e.price && !e.lack) fill(row.getCell(6), INPUT);
        if (e && e.title.length > 62) row.height = 15 * Math.ceil(e.title.length / 60);
        r++;
      });
      var srow = ws.getRow(r);
      srow.getCell(2).value = "Jumlah " + roman(si + 1); ws.mergeCells(r, 2, r, 6);
      srow.getCell(2).alignment = { horizontal: "right" };
      srow.getCell(7).value = { formula: s.items.length ? "SUM(G" + first + ":G" + (r - 1) + ")" : "0", result: s.jumlah };
      srow.getCell(9).value = { formula: s.items.length ? "SUM(I" + first + ":I" + (r - 1) + ")" : "0", result: s.kdn };
      srow.getCell(7).numFmt = srow.getCell(9).numFmt = MONEY;
      border(srow); srow.font = { bold: true };
      subs.push({ r: r, name: s.name });
      r += 2;
    });

    // Rekapitulasi
    ws.getCell(r, 2).value = "REKAPITULASI"; ws.getCell(r, 2).font = { bold: true, color: { argb: NAVY } }; r++;
    var rekFirst = r;
    subs.forEach(function (s, i) {
      var row = ws.getRow(r);
      row.getCell(1).value = roman(i + 1); row.getCell(2).value = s.name; ws.mergeCells(r, 2, r, 6);
      row.getCell(7).value = { formula: "G" + s.r, result: d.c.sections[i].jumlah }; row.getCell(7).numFmt = MONEY;
      row.getCell(9).value = { formula: "I" + s.r, result: d.c.sections[i].kdn }; row.getCell(9).numFmt = MONEY;
      row.getCell(1).alignment = { horizontal: "center" };
      border(row); r++;
    });
    var rekLast = r - 1;
    function line(label, f, v, opt) {
      var row = ws.getRow(r);
      row.getCell(2).value = label; ws.mergeCells(r, 2, r, opt && opt.pct ? 5 : 6);
      row.getCell(2).alignment = { horizontal: "right" };
      if (opt && opt.pct) { row.getCell(6).value = d.ppn / 100; row.getCell(6).numFmt = "0.0#%"; fill(row.getCell(6), INPUT); }
      row.getCell(7).value = { formula: f, result: v }; row.getCell(7).numFmt = opt && opt.fmt || MONEY;
      border(row); row.font = { bold: true };
      if (opt && opt.hi) for (var c = 1; c <= 9; c++) fill(row.getCell(c), HEAD);
      return r++;
    }
    var rJ = line("Jumlah", subs.length ? "SUM(G" + rekFirst + ":G" + rekLast + ")" : "0", d.c.jumlah);
    ws.getCell(rJ, 9).value = { formula: subs.length ? "SUM(I" + rekFirst + ":I" + rekLast + ")" : "0", result: d.c.kdn };
    ws.getCell(rJ, 9).numFmt = MONEY;
    var rP = line("PPN", "G" + rJ + "*F" + r, d.c.ppn, { pct: true });
    var rT = line("Total", "G" + rJ + "+G" + rP, d.c.total);
    var rB = line("Dibulatkan", "ROUNDDOWN(G" + rT + ",-3)", d.c.bulat, { hi: true, fmt: "#,##0" });
    ws.mergeCells(r, 2, r, 9);
    ws.getCell(r, 2).value = "Terbilang: " + d.c.terbilang;
    ws.getCell(r, 2).font = { italic: true }; r++;
    var rK = line("Perkiraan TKDN gabungan (%)", "IF(G" + rJ + "=0,0,I" + rJ + "/G" + rJ + "*100)", d.c.tkdn || 0, { fmt: "0.00" });
    void rB; void rK;
    r++;
    ["Harga satuan merujuk ke sheet analisa masing-masing; ubah harga bahan atau koefisien di sana, RAB ikut berubah. " +
      "Volume (kolom kuning) boleh diganti. Baris oranye: harga satuannya belum lengkap. Baris LS: harga dari tab Persiapan, sumbernya di catatan sel uraian.",
      "TKDN adalah perkiraan batas bawah (upah 100%, bahan dari nilai tengah produk bersertifikat P3DN Kemenperin). " +
      "Total dibulatkan ke bawah per Rp 1.000. Cek ulang ke dokumen sumber sebelum dipakai."].forEach(function (t) {
      ws.mergeCells(r, 1, r, 9);
      var c = ws.getCell(r, 1);
      c.value = t; c.alignment = { wrapText: true, vertical: "top" }; c.font = { size: 9, italic: true, color: { argb: "FF667085" } };
      ws.getRow(r).height = 26; r++;
    });
    sertSheet(wb, list);
    return wb;
  }

  function rabExcel(d) {
    return buildRabWorkbook(d).xlsx.writeBuffer().then(function (buf) {
      download(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), rabFile(d, "xlsx"));
    });
  }

  function buildRabPdf(d) {
    var doc = new jspdf.jsPDF({ unit: "mm", format: "a4" });
    var L = 12, W = 186;
    doc.setTextColor(31, 58, 95).setFont("helvetica", "bold").setFontSize(13);
    doc.text("RENCANA ANGGARAN BIAYA (RAB)", L, 16);
    var y = 23;
    [["Kegiatan", d.name], ["Lokasi", d.lokasi || "-"], ["Tahun anggaran", d.ta || "-"]].forEach(function (p, i) {
      doc.setFontSize(9).setFont("helvetica", "normal").setTextColor(102, 112, 133); doc.text(p[0], L, y);
      doc.setTextColor(28, 34, 48).setFont("helvetica", i ? "normal" : "bold");
      var lines = doc.splitTextToSize(pdfText(p[1]), W - 30); doc.text(lines, L + 30, y); y += 4.2 * lines.length + 0.6;
    });
    var bold = { fontStyle: "bold" }, body = [];
    d.c.sections.forEach(function (s, si) {
      body.push([{ content: roman(si + 1), styles: { fontStyle: "bold", fillColor: [242, 245, 249] } },
        { content: pdfText(s.name), colSpan: 6, styles: { fontStyle: "bold", fillColor: [242, 245, 249] } }]);
      s.items.forEach(function (it, ii) {
        var e = it.e, warn = !e || !e.price || e.lack, st = warn ? { fillColor: [253, 227, 207] } : {};
        body.push([{ content: ii + 1, styles: st }, { content: e ? pdfText((e.src + " " + e.code).trim()) : it.id, styles: st },
          { content: pdfText(e ? e.title : "Analisa tidak ditemukan"), styles: st }, { content: pdfText(e ? e.unit : ""), styles: st },
          { content: isNaN(it.vol) ? "?" : it.vol.toLocaleString("id-ID", { maximumFractionDigits: 3 }), styles: st },
          { content: rp(it.harga), styles: st }, { content: rp(it.jumlah), styles: st }]);
      });
      body.push(["", { content: "Jumlah " + roman(si + 1), colSpan: 5, styles: { fontStyle: "bold", halign: "right" } }, { content: rp(s.jumlah), styles: bold }]);
    });
    var hi = { fontStyle: "bold", fillColor: [220, 230, 241] };
    body.push(["", { content: "REKAPITULASI", colSpan: 6, styles: { fontStyle: "bold", textColor: [31, 58, 95] } }]);
    d.c.sections.forEach(function (s, si) {
      body.push([roman(si + 1), { content: pdfText(s.name), colSpan: 5 }, rp(s.jumlah)]);
    });
    [["Jumlah", rp(d.c.jumlah), bold], ["PPN " + String(d.ppn).replace(".", ",") + "%", rp(d.c.ppn), bold], ["Total", rp(d.c.total), bold],
      ["Dibulatkan", d.c.bulat.toLocaleString("id-ID"), hi]].forEach(function (x) {
      body.push([{ content: "", styles: x[2] }, { content: x[0], colSpan: 5, styles: Object.assign({ halign: "right" }, x[2]) }, { content: x[1], styles: x[2] }]);
    });
    body.push([{ content: pdfText("Terbilang: " + d.c.terbilang), colSpan: 7, styles: { fontStyle: "italic" } }]);
    doc.autoTable({
      startY: y + 2, margin: { left: L, right: L, bottom: 16 }, theme: "grid",
      head: [["No", "Kode", "Uraian Pekerjaan", "Sat", "Volume", "Harga Satuan (Rp)", "Jumlah (Rp)"]],
      body: body, rowPageBreak: "avoid",
      styles: { font: "helvetica", fontSize: 8, cellPadding: 1.4, lineColor: [184, 194, 204], lineWidth: 0.15, textColor: [28, 34, 48], valign: "middle" },
      headStyles: { fillColor: [31, 58, 95], textColor: 255, halign: "center" },
      columnStyles: { 0: { cellWidth: 9, halign: "center" }, 1: { cellWidth: 22, halign: "center" }, 3: { cellWidth: 12, halign: "center" },
        4: { cellWidth: 17, halign: "right" }, 5: { cellWidth: 27, halign: "right" }, 6: { cellWidth: 29, halign: "right" } }
    });
    y = doc.lastAutoTable.finalY + 6;
    doc.setFontSize(8).setFont("helvetica", "normal").setTextColor(102, 112, 133);
    var note = "Harga satuan dari AHSP/HSPK (Kab. Bandung TA 2027). Total dibulatkan ke bawah per Rp 1.000." +
      (d.c.tkdn !== null ? " Perkiraan TKDN gabungan " + pc(d.c.tkdn) + "% (batas bawah)." : "") +
      (d.c.lack ? " Baris oranye: harga satuannya belum lengkap." : "");
    doc.splitTextToSize(pdfText(note), W).forEach(function (ln) { if (y > 282) { doc.addPage(); y = 16; } doc.text(ln, L, y); y += 3.8; });
    var n = doc.getNumberOfPages();
    for (var p = 1; p <= n; p++) {
      doc.setPage(p).setFontSize(7.5).setTextColor(102, 112, 133);
      doc.text(pdfText("RAB " + d.name).slice(0, 110), L, 290);
      doc.text(p + " / " + n, L + W, 290, { align: "right" });
    }
    return doc;
  }

  // ------------------------------------------------------- Simulasi persiapan
  // d = hasil AHSPPersiapan.exportData
  function pspFile(d, ext) { return ("Persiapan " + d.nama).replace(/[\\/:*?"<>|\x00-\x1f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 90) + "." + ext; }
  var PSP_CATATAN = "Jumlah belum termasuk PPN. Harga SMKK tanpa biaya umum dan keuntungan; harga analisa (kelompok I) sudah termasuk 15%. " +
    "Baris oranye belum ada harga resminya, isi dari survei. Volume yang disebut asumsi harus disesuaikan dengan lapangan.";

  function buildPersiapanWorkbook(d) {
    var wb = new ExcelJS.Workbook();
    wb.calcProperties.fullCalcOnLoad = true;
    var ws = wb.addWorksheet("Persiapan", {
      pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0,
        margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.3, footer: 0.3 } }
    });
    [6, 52, 9, 11, 18, 20, 10, 52, 44].forEach(function (w, i) { ws.getColumn(i + 1).width = w; });
    ws.lastCol = 9;
    ws.getCell("A1").value = "SIMULASI BIAYA PEKERJAAN PERSIAPAN";
    ws.getCell("A1").font = { bold: true, size: 14, color: { argb: NAVY } };
    var r = 2;
    [["Kegiatan", d.nama]].concat(d.info).forEach(function (p) {
      ws.getCell(r, 1).value = p[0]; ws.getCell(r, 1).font = { size: 9, color: { argb: "FF667085" } };
      ws.mergeCells(r, 1, r, 2); ws.getCell(r, 1).alignment = { horizontal: "left" };
      ws.mergeCells(r, 3, r, 9); ws.getCell(r, 3).value = p[1]; ws.getCell(r, 3).alignment = { horizontal: "left" }; r++;
    });
    r++;
    var h = ws.getRow(r);
    ["No", "Uraian", "Satuan", "Volume", "Harga Satuan (Rp)", "Jumlah (Rp)", "Minimum", "Sumber harga", "Dasar aturan"].forEach(function (t, i) {
      var c = h.getCell(i + 1); c.value = t; c.font = { bold: true, color: { argb: "FFFFFFFF" } }; fill(c, NAVY);
      c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    });
    border(h);
    ws.views = [{ showGridLines: false, state: "frozen", ySplit: r }];
    ws.pageSetup.printTitlesRow = r + ":" + r;
    r++;
    var subs = [];
    d.c.groups.forEach(function (g) {
      var rows = g.rows.filter(function (x) { return x.on; });
      if (!rows.length) return;
      var row = ws.getRow(r), sub = "", first = r + 1, n = 0;
      row.getCell(1).value = g.no; row.getCell(2).value = g.name; border(row); row.font = { bold: true };
      for (var k = 1; k <= 9; k++) fill(row.getCell(k), "FFDCE6F1");
      r++;
      rows.forEach(function (x) {
        if (x.sub && x.sub !== sub) {
          sub = x.sub; var hs = ws.getRow(r); hs.getCell(2).value = sub; border(hs); hs.font = { bold: true };
          for (var j = 1; j <= 9; j++) fill(hs.getCell(j), "FFF2F5F9");
          r++;
        }
        var w = ws.getRow(r);
        w.values = [++n, x.u + (x.pilihan ? " (" + x.pilihan[x.idx][1] + ")" : ""), x.s, x.vol, x.harga || null, { formula: "D" + r + "*E" + r, result: x.jumlah }, x.min || null,
          x.src || "BELUM ADA HARGA", x.d];
        w.getCell(4).numFmt = "#,##0.##"; w.getCell(5).numFmt = MONEY; w.getCell(6).numFmt = MONEY;
        border(w);
        [1, 3, 7].forEach(function (j) { w.getCell(j).alignment = { horizontal: "center", vertical: "middle" }; });
        [2, 8, 9].forEach(function (j) { w.getCell(j).alignment = { wrapText: true, vertical: "middle" }; });
        [8, 9].forEach(function (j) { w.getCell(j).font = { size: 9 }; });
        if (x.kosong) for (var m = 1; m <= 9; m++) fill(w.getCell(m), "FFFDE3CF");
        if (x.kurang) { fill(w.getCell(4), "FFFDE3CF"); fill(w.getCell(7), "FFFDE3CF"); }
        else fill(w.getCell(4), INPUT);
        fill(w.getCell(5), INPUT);
        w.height = 14 * Math.max(1, Math.ceil(String(w.getCell(2).value).length / 50), Math.ceil(String(x.src || "").length / 56), Math.ceil(x.d.length / 48)) + 2;
        r++;
      });
      var s = ws.getRow(r);
      s.getCell(2).value = "Jumlah " + g.no; s.getCell(2).alignment = { horizontal: "right" };
      s.getCell(6).value = { formula: "SUM(F" + first + ":F" + (r - 1) + ")", result: g.jumlah }; s.getCell(6).numFmt = MONEY;
      border(s); s.font = { bold: true }; subs.push("F" + r); r += 2;
    });
    var tr = ws.getRow(r);
    tr.getCell(2).value = "JUMLAH, BELUM PPN"; tr.getCell(2).alignment = { horizontal: "right" };
    tr.getCell(6).value = { formula: subs.join("+") || "0", result: d.c.total }; tr.getCell(6).numFmt = MONEY;
    border(tr); tr.font = { bold: true }; for (var q = 1; q <= 9; q++) fill(tr.getCell(q), HEAD);
    ws.totalRef = "F" + r; r += 2;
    [PSP_CATATAN].concat(d.c.warns.map(function (w) { return "PERIKSA: " + w.t; })).forEach(function (t, i) {
      ws.mergeCells(r, 1, r, 9); var c = ws.getCell(r, 1);
      c.value = t; c.alignment = { wrapText: true, vertical: "top" }; c.font = { size: 9, italic: !i, color: { argb: i ? WARN : "FF667085" } };
      ws.getRow(r).height = 13 * Math.ceil(t.length / 200) + 2; r++;
    });

    var ds = wb.addWorksheet("Dasar aturan", { views: [{ showGridLines: false }] });
    ds.getColumn(1).width = 46; ds.getColumn(2).width = 100;
    ds.getCell("A1").value = "DASAR ATURAN DAN HARGA"; ds.getCell("A1").font = { bold: true, size: 13, color: { argb: NAVY } };
    d.aturan.forEach(function (a, i) {
      var w = ds.getRow(i + 3); w.values = a; w.getCell(1).font = { bold: true };
      [1, 2].forEach(function (j) { w.getCell(j).alignment = { wrapText: true, vertical: "top" }; });
      w.height = 15 * Math.max(Math.ceil(a[0].length / 44), Math.ceil(a[1].length / 98));
    });
    return wb;
  }
  function persiapanExcel(d) {
    return buildPersiapanWorkbook(d).xlsx.writeBuffer().then(function (buf) {
      download(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), pspFile(d, "xlsx"));
    });
  }

  function buildPersiapanPdf(d) {
    var doc = new jspdf.jsPDF({ unit: "mm", format: "a4", orientation: "landscape" }), L = 12, W = 273;
    doc.setTextColor(31, 58, 95).setFont("helvetica", "bold").setFontSize(13);
    doc.text("SIMULASI BIAYA PEKERJAAN PERSIAPAN", L, 16);
    var y = 23;
    [["Kegiatan", d.nama]].concat(d.info).forEach(function (p, i) {
      doc.setFontSize(9).setFont("helvetica", "normal").setTextColor(102, 112, 133); doc.text(p[0], L, y);
      doc.setTextColor(28, 34, 48).setFont("helvetica", i ? "normal" : "bold");
      var lines = doc.splitTextToSize(pdfText(p[1]), W - 42); doc.text(lines, L + 42, y); y += 4.2 * lines.length + 0.4;
    });
    var body = [];
    d.c.groups.forEach(function (g) {
      var rows = g.rows.filter(function (x) { return x.on; }), sub = "";
      if (!rows.length) return;
      body.push([{ content: g.no, styles: { fontStyle: "bold", fillColor: [220, 230, 241] } }, { content: pdfText(g.name), colSpan: 7, styles: { fontStyle: "bold", fillColor: [220, 230, 241] } }]);
      rows.forEach(function (x, i) {
        if (x.sub && x.sub !== sub) { sub = x.sub; body.push(["", { content: pdfText(sub), colSpan: 7, styles: { fontStyle: "bold", fillColor: [242, 245, 249] } }]); }
        var f = x.kosong || x.kurang ? { fillColor: [253, 227, 207] } : {};
        body.push([i + 1, pdfText(x.u + (x.pilihan ? " (" + x.pilihan[x.idx][1] + ")" : "")), pdfText(x.s), x.vol.toLocaleString("id-ID", { maximumFractionDigits: 3 }), rp(x.harga), rp(x.jumlah),
          x.min ? x.min.toLocaleString("id-ID") : "", pdfText((x.src || "BELUM ADA HARGA") + (x.smkk || g.no === "II" ? " | " + x.d : ""))].map(function (t) { return { content: t, styles: f }; }));
      });
      body.push(["", { content: "Jumlah " + g.no, colSpan: 4, styles: { fontStyle: "bold", halign: "right" } }, { content: rp(g.jumlah), styles: { fontStyle: "bold" } }, "", ""]);
    });
    var hi = { fontStyle: "bold", fillColor: [220, 230, 241] };
    body.push([{ content: "", styles: hi }, { content: "JUMLAH, BELUM PPN", colSpan: 4, styles: Object.assign({ halign: "right" }, hi) }, { content: rp(d.c.total), styles: hi }, { content: "", styles: hi }, { content: "", styles: hi }]);
    doc.autoTable({
      startY: y + 2, margin: { left: L, right: L, bottom: 16 }, theme: "grid",
      head: [["No", "Uraian", "Sat", "Volume", "Harga Satuan (Rp)", "Jumlah (Rp)", "Minimum", "Sumber harga dan dasar aturan"]], body: body, rowPageBreak: "avoid",
      styles: { font: "helvetica", fontSize: 8, cellPadding: 1.3, lineColor: [184, 194, 204], lineWidth: 0.15, textColor: [28, 34, 48], valign: "middle" },
      headStyles: { fillColor: [31, 58, 95], textColor: 255, halign: "center" },
      columnStyles: { 0: { cellWidth: 9, halign: "center" }, 1: { cellWidth: 74 }, 2: { cellWidth: 15, halign: "center" }, 3: { cellWidth: 16, halign: "right" },
        4: { cellWidth: 27, halign: "right" }, 5: { cellWidth: 29, halign: "right" }, 6: { cellWidth: 17, halign: "center" }, 7: { fontSize: 6.8 } }
    });
    y = doc.lastAutoTable.finalY + 6;
    function tulis(t, warna, tebal) {
      doc.setFontSize(8).setFont("helvetica", tebal ? "bold" : "normal").setTextColor(warna[0], warna[1], warna[2]);
      doc.splitTextToSize(pdfText(t), W).forEach(function (ln) { if (y > 196) { doc.addPage(); y = 16; } doc.text(ln, L, y); y += 3.8; });
    }
    tulis(PSP_CATATAN, [102, 112, 133]);
    d.c.warns.forEach(function (w) { tulis("PERIKSA: " + w.t, [180, 35, 24]); });
    y += 3; tulis("Dasar aturan dan harga", [31, 58, 95], true);
    d.aturan.forEach(function (a) { tulis("- " + a[0] + ": " + a[1], [28, 34, 48]); });
    var n = doc.getNumberOfPages();
    for (var p = 1; p <= n; p++) {
      doc.setPage(p).setFontSize(7.5).setFont("helvetica", "normal").setTextColor(102, 112, 133);
      doc.text(pdfText("Simulasi persiapan " + d.nama).slice(0, 140), L, 203);
      doc.text(p + " / " + n, L + W, 203, { align: "right" });
    }
    return doc;
  }
  function persiapanPdf(d) {
    download(buildPersiapanPdf(d).output("blob"), pspFile(d, "pdf"));
    return Promise.resolve();
  }

  function rabPdf(d) {
    download(buildRabPdf(d).output("blob"), rabFile(d, "pdf"));
    return Promise.resolve();
  }

  // ------------------------------------------------------- Survei harga
  // d = AHSPPembanding.untukEkspor: { tgl, rows: [{nama, satuan, harga, sumber, pb: [{h, s, url}]}] }
  var SRV_CATATAN = "Selisih = (rata-rata pembanding - harga utama) / harga utama; kuning bila lebih dari 30%. Pembanding dari daerah atau tahun lain " +
    "dan harga toko belum tentu sama dengan harga di lokasi pekerjaan. Kosong berarti belum ada pembanding dengan ukuran dan satuan yang sama.";
  function srvRata(x) { return x.pb.length ? x.pb.reduce(function (a, p) { return a + p.h; }, 0) / x.pb.length : null; }

  function buildSurveiWorkbook(d) {
    var wb = new ExcelJS.Workbook();
    wb.calcProperties.fullCalcOnLoad = true;
    var ws = wb.addWorksheet("Survei harga", {
      pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0,
        margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.3, footer: 0.3 } }
    });
    [5, 42, 9, 15, 26, 15, 30, 15, 30, 15, 30, 15, 10].forEach(function (w, i) { ws.getColumn(i + 1).width = w; });
    ws.lastCol = 13;
    ws.getCell("A1").value = "SURVEI HARGA BAHAN"; ws.getCell("A1").font = { bold: true, size: 14, color: { argb: NAVY } };
    ws.getCell("A2").value = "Tanggal: " + d.tgl + ". Sel kuning boleh diubah; rata-rata dan selisih ikut berubah.";
    ws.getCell("A2").font = { size: 9, color: { argb: "FF667085" } };
    var h = ws.getRow(4);
    ["No", "Uraian", "Satuan", "Harga utama (Rp)", "Sumber harga utama", "Pembanding 1 (Rp)", "Sumber 1", "Pembanding 2 (Rp)", "Sumber 2",
      "Pembanding 3 (Rp)", "Sumber 3", "Rata-rata (Rp)", "Selisih"].forEach(function (t, i) {
      var c = h.getCell(i + 1); c.value = t; c.font = { bold: true, color: { argb: "FFFFFFFF" } }; fill(c, NAVY);
      c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    });
    h.height = 30; border(h);
    ws.views = [{ showGridLines: false, state: "frozen", xSplit: 2, ySplit: 4 }];
    ws.pageSetup.printTitlesRow = "4:4";
    d.rows.forEach(function (x, i) {
      var r = i + 5, w = ws.getRow(r), rata = srvRata(x), n = "COUNT(F" + r + ",H" + r + ",J" + r + ")", baris = Math.ceil(x.nama.length / 40);
      w.getCell(1).value = i + 1; w.getCell(2).value = x.nama; w.getCell(3).value = x.satuan; w.getCell(4).value = x.harga; w.getCell(5).value = x.sumber;
      [0, 1, 2].forEach(function (k) {
        var p = x.pb[k], a = w.getCell(6 + k * 2), b = w.getCell(7 + k * 2);
        fill(a, INPUT); fill(b, INPUT);
        if (!p) return;
        a.value = p.h; b.value = p.url ? { text: p.s, hyperlink: p.url } : p.s;
        baris = Math.max(baris, Math.ceil(p.s.length / 32));
      });
      w.getCell(12).value = { formula: "IF(" + n + "=0,\"\",AVERAGE(F" + r + ",H" + r + ",J" + r + "))", result: rata === null ? "" : rata };
      w.getCell(13).value = { formula: "IF(OR(" + n + "=0,D" + r + "=0),\"\",(L" + r + "-D" + r + ")/D" + r + ")", result: rata === null ? "" : (rata - x.harga) / x.harga };
      [4, 6, 8, 10, 12].forEach(function (j) { w.getCell(j).numFmt = MONEY; w.getCell(j).alignment = { vertical: "middle" }; });
      w.getCell(13).numFmt = "+0.0%;-0.0%;0.0%"; w.getCell(13).alignment = { vertical: "middle" };
      [1, 3].forEach(function (j) { w.getCell(j).alignment = { horizontal: "center", vertical: "middle" }; });
      [2, 5, 7, 9, 11].forEach(function (j) { w.getCell(j).alignment = { wrapText: true, vertical: "middle" }; });
      [5, 7, 9, 11].forEach(function (j) { w.getCell(j).font = { size: 9, color: { argb: w.getCell(j).value && w.getCell(j).value.hyperlink ? "FF1D4ED8" : "FF1C2230" } }; });
      border(w); w.height = 13 * Math.max(baris, 2) + 3;
    });
    var last = d.rows.length + 4;
    ws.addConditionalFormatting({ ref: "M5:M" + last, rules: [{ type: "expression", priority: 1, formulae: ["AND(ISNUMBER(M5),ABS(M5)>0.3)"],
      style: { fill: { type: "pattern", pattern: "solid", bgColor: { argb: "FFFFE58A" } } } }] });
    ws.mergeCells(last + 2, 1, last + 2, 13);
    var c = ws.getCell(last + 2, 1); c.value = SRV_CATATAN; c.alignment = { wrapText: true, vertical: "top" }; c.font = { size: 9, italic: true, color: { argb: "FF667085" } };
    ws.getRow(last + 2).height = 28;
    return wb;
  }
  function surveiExcel(d) {
    return buildSurveiWorkbook(d).xlsx.writeBuffer().then(function (buf) {
      download(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), "Survei harga " + d.tgl + ".xlsx");
    });
  }

  function buildSurveiPdf(d) {
    var doc = new jspdf.jsPDF({ unit: "mm", format: "a4", orientation: "landscape" }), L = 12, W = 273;
    doc.setTextColor(31, 58, 95).setFont("helvetica", "bold").setFontSize(13).text("SURVEI HARGA BAHAN", L, 15);
    doc.setFontSize(9).setFont("helvetica", "normal").setTextColor(102, 112, 133).text("Tanggal: " + d.tgl, L, 20.5);
    doc.autoTable({
      startY: 24, margin: { left: L, right: L, bottom: 14 }, theme: "grid", rowPageBreak: "avoid",
      head: [["No", "Uraian", "Sat", "Harga utama (Rp)", "Pembanding 1 (Rp)", "Pembanding 2 (Rp)", "Pembanding 3 (Rp)", "Rata-rata (Rp)", "Selisih"]],
      body: d.rows.map(function (x, i) {
        var rata = srvRata(x), s = rata === null ? null : (rata - x.harga) / x.harga * 100;
        function sel(p) { return p ? rp(p.h) + "\n" + pdfText(p.s) : "-"; }
        return [i + 1, pdfText(x.nama), pdfText(x.satuan), sel({ h: x.harga, s: x.sumber }), sel(x.pb[0]), sel(x.pb[1]), sel(x.pb[2]), rata === null ? "-" : rp(rata),
          { content: s === null ? "-" : (s > 0 ? "+" : "") + s.toLocaleString("id-ID", { maximumFractionDigits: 1 }) + "%", styles: s !== null && Math.abs(s) > 30 ? { fillColor: [255, 229, 138] } : {} }];
      }),
      styles: { font: "helvetica", fontSize: 7.4, cellPadding: 1.2, lineColor: [184, 194, 204], lineWidth: 0.15, textColor: [28, 34, 48], valign: "top", overflow: "linebreak" },
      headStyles: { fillColor: [31, 58, 95], textColor: 255, halign: "center" },
      columnStyles: { 0: { cellWidth: 9, halign: "center" }, 1: { cellWidth: 55 }, 2: { cellWidth: 14, halign: "center" }, 3: { cellWidth: 36 }, 4: { cellWidth: 40 }, 5: { cellWidth: 40 }, 6: { cellWidth: 40 },
        7: { cellWidth: 23, halign: "right" }, 8: { cellWidth: 16, halign: "right" } }
    });
    var y = doc.lastAutoTable.finalY + 5;
    if (y > 192) { doc.addPage(); y = 16; }
    doc.setFontSize(8).setFont("helvetica", "normal").setTextColor(102, 112, 133).text(doc.splitTextToSize(SRV_CATATAN, W), L, y);
    for (var p = 1, n = doc.getNumberOfPages(); p <= n; p++) {
      doc.setPage(p).setFontSize(7.5).setTextColor(102, 112, 133).text("Survei harga bahan", L, 203);
      doc.text(p + " / " + n, L + W, 203, { align: "right" });
    }
    return doc;
  }
  function surveiPdf(d) { download(buildSurveiPdf(d).output("blob"), "Survei harga " + d.tgl + ".pdf"); return Promise.resolve(); }

  window.AHSPExport = {
    surveiExcel: surveiExcel, surveiPdf: surveiPdf, buildSurveiWorkbook: buildSurveiWorkbook, buildSurveiPdf: buildSurveiPdf, toExcel: toExcel, toPdf: toPdf, buildWorkbook: buildWorkbook, buildPdf: buildPdf, sumKind: sumKind, priceSource: priceSource,
    rabExcel: rabExcel, rabPdf: rabPdf, buildRabWorkbook: buildRabWorkbook, buildRabPdf: buildRabPdf,
    persiapanExcel: persiapanExcel, persiapanPdf: persiapanPdf, buildPersiapanWorkbook: buildPersiapanWorkbook, buildPersiapanPdf: buildPersiapanPdf };
})();
