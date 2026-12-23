/* Tab Persiapan: simulasi biaya pekerjaan persiapan, SMKK, dan mobilisasi.
   Jumlah minimum SMKK: SE DJBK 47/2026 Lampiran III Tabel III.1 (risiko kecil) dan III.2 (sedang, besar).
   Harga SSH di bawah dicocokkan dengan PDF oleh tests/test_persiapan_harga.py.
   Disimpan di localStorage browser. Ekspor lewat export.js, pindah ke RAB lewat rab.js. */
(function () {
  "use strict";

  var KEY = "ahsp-persiapan", BY = {};
  (window.AHSP_DATA || []).forEach(function (e) { BY[e.id] = e; });

  // ---------- harga
  function ssh(nama, hal, harga) { return { h: harga, n: nama, s: "Perbup Bandung 32/2026 hal. " + hal + ": " + nama }; }
  var S = {
    helm: ssh("Topi Pelindung (Safety Helmet)", 121, 119000),
    sarung: ssh("Sarung tangan (safety gloves)", 121, 77400),
    rompi: ssh("Rompi keselamatan (Safety Vest)", 121, 59500),
    telinga: ssh("Pelindung Telinga (Ear Plug, Ear Muff)", 187, 67400),
    mata: ssh("Pelindung Mata (Goggles,Spectacles)", 187, 44900),
    harness: ssh("Penunjang seluruh tubuh (Full Body Harness)", 242, 1498000),
    tandu: ssh("Tandu Lipat ( 2 bagian )", 242, 2900000),
    petugas: ssh("Petugas Keselamatan Konstruksi, Petugas K3 Konstruksi", 262, 3000000),
    flagman: ssh("Petugas Pengatur lalu lintas", 262, 130000),
    ahli3: ssh("Jasa Tenaga Ahli S1, Pengalaman 3 Tahun", 265, 7600000),
    ahli10: ssh("Jasa Tenaga Ahli S1, Pengalaman 10 Tahun", 265, 10940000),
    muda3: ssh("Ahli Muda S1, Pengalaman 3 Tahun", 268, 22352000),
    madya3: ssh("Ahli Madya S1, Pengalaman 3 Tahun", 267, 25520000),
    p3k: ssh("Kotak P3K Custom Plus Isi Obat P3k Type A/B/C", 154, 240000),
    kumpul: ssh("Rambu Pengarah Titik Kumpul", 164, 292100),
    evak: ssh("Rambu Pengarah Jalur Evakuasi", 164, 165300),
    cone: ssh("Traffic Cone", 164, 291697),
    water: ssh("Water Barrier berbahan plastik Abs campuran", 164, 1650000),
    beton: ssh("CONCRETE BARRIER ( DOUBLE FACE )", 10, 1217272),
    rkerja: ssh("Rambu pekerjaan sementara", 131, 476000),
    terang: ssh("Lampu/ alat penerangan sementara", 119, 68100),
    darurat: ssh("Lampu Emergency", 113, 500000),
    apar: ssh("Fire Extinguisher 5 Kg dan Aksesoris", 205, 714000),
    kip: ssh("Cetak ID Card Wartawan,Tamu,Panitia", 91, 31200),
    banner: ssh("Cetak Banner, Flexsi 240", 91, 42800),
    poster: ssh("Poster Ukuran A2", 100, 70000),
    papan: ssh("Papan - Papan Nama Bangunan/Nomenklatur", 26, 822600),
    snack: ssh("Snack Tamu", 248, 20000),
    instruktur: ssh("Honorarium Instruktur Kegiatan", 250, 400000),
    jilid: ssh("Biaya Penjilidan - Ring plastik, 1 warna, tebal <5cm", 89, 38700),
    kopi: ssh("Fotocopy - A.4", 99, 600),
    wastafel: ssh("Wastafel porselin sedang lengkap", 47, 518700),
    cctv: ssh("CCTV Camera Motorize IP CCTV HD PT Camera C38S", 194, 2095600),
    tangga: ssh("Tangga Servis Tinggi 4 Meter", 42, 1950000),
    angin: ssh("Anemo Meter", 189, 5087300),
    mobilisasi: ssh("Mobilisasi / Demobilisasi", 284, 3343200)
  };
  var BENDERA = ssh("Bendera", 123, 193700);
  var SEPATU = { h: 577800, s: "Perbup Bandung 33/2026 hal. 197 (ASB, bahan M.315): Sepatu Keselamatan" };
  function kali(p, n, ket) { return { h: Math.round(p.h * n), s: ket + " x Rp " + rupiah(p.h) + ". " + p.s }; }
  // Biaya satu kali kegiatan: snack per orang, ditambah honor instruktur bila aturan meminta kuitansinya
  function acara(orang, instruktur) {
    return { h: orang * S.snack.h + (instruktur ? S.instruktur.h : 0),
      s: orang + " orang x snack Rp 20.000 (hal. 248)" + (instruktur ? " + instruktur Rp 400.000 (hal. 250)" : "") + ", Perbup Bandung 32/2026" };
  }
  var BUKU = { h: S.jilid.h + 100 * S.kopi.h, s: "Penjilidan Rp 38.700 (hal. 89) + 100 lembar fotokopi x Rp 600 (hal. 99, jumlah lembar = asumsi), Perbup Bandung 32/2026" };
  function analisa(id) {
    var e = BY[id];
    return e ? { h: e.price || 0, id: id, s: e.src + " " + e.code + ", " + e.src_label + " hal. " + e.page, u: e.unit } : { h: 0, s: "" };
  }

  // ---------- angka
  function rupiah(v) { return Math.round(v).toLocaleString("id-ID"); }
  // "1.500.000", "Rp 3.343.200", "1.500,25", "10,5". Kosong = 0, tidak terbaca = NaN.
  function num(s) {
    s = String(s === null || s === undefined ? "" : s).replace(/rp\.?/i, "").replace(/\s+/g, "");
    if (!s) return 0;
    if (/^\d{1,3}(\.\d{3})+(,\d*)?$/.test(s)) s = s.replace(/\./g, "");
    s = s.replace(",", ".");
    return /^\d+(\.\d*)?$/.test(s) ? parseFloat(s) : NaN;
  }
  function pos(s) { var v = num(s); return isNaN(v) ? 0 : v; }
  function teksVol(v) { return String(Math.round(v * 1e4) / 1e4).replace(".", ","); }

  // ---------- tingkat risiko, Permen PUPR 10/2021 Pasal 34
  var LV = ["KECIL", "SEDANG", "BESAR"];
  function risk(inp) {
    var hps = pos(inp.hps), p = pos(inp.pekerja), why = [];
    var a = hps > 100e9 ? 2 : hps > 10e9 ? 1 : 0, b = p > 100 ? 2 : p >= 25 ? 1 : 0, c = inp.angkat ? 2 : 0, auto = Math.max(a, b, c);
    if (auto && a === auto) why.push("HPS di atas Rp " + (a === 2 ? "100" : "10") + " miliar");
    if (auto && b === auto) why.push(b === 2 ? "pekerja lebih dari 100 orang" : "pekerja 25 sampai 100 orang");
    if (auto && c === auto) why.push("memakai pesawat angkat");
    if (!auto) why.push("HPS sampai Rp 10 miliar dan pekerja kurang dari 25 orang");
    var naik = inp.risiko === "" || inp.risiko === undefined || inp.risiko === null ? 0 : Math.min(2, Math.max(0, Number(inp.risiko) || 0));
    if (naik > auto) why = ["dinaikkan sendiri; menurut data proyek " + LV[auto]];
    return { lv: Math.max(auto, naik), auto: auto, nama: LV[Math.max(auto, naik)], why: why.join(", ") };
  }

  // ---------- daftar baris
  var PILIH = {
    pagar: [["AHSP-1.1.1.2-1", "seng"], ["HSPK-1.1.1.1-1", "kayu"], ["HSPK-1.1.1.3-1", "kawat duri"]],
    papan: [["HSPK-1.1.2.2-1", "0,6 x 0,8 m"], ["AHSP-1.1.2.1-1", "0,8 x 1,2 m"]],
    kantor: [["HSPK-1.1.2.4-1", "direksi keet / kantor"], ["HSPK-1.1.2.3-1", "bangunan sederhana"]],
    jaga: [["HSPK-1.1.2.3-1", "bangunan sederhana"], ["HSPK-1.1.2.4-1", "direksi keet / kantor"]],
    gudang: [["HSPK-1.1.2.3-1", "bangunan sederhana"], ["HSPK-1.1.2.4-1", "direksi keet / kantor"]],
    k3ahli: [[S.ahli3, "Tenaga Ahli S1 3 tahun"], [S.muda3, "Ahli Muda S1 3 tahun (jasa konstruksi)"]],
    k3madya: [[S.ahli10, "Tenaga Ahli S1 10 tahun"], [S.madya3, "Ahli Madya S1 3 tahun (jasa konstruksi)"]]
  };
  var KOMP = ["Penyiapan dokumen penerapan SMKK", "Sosialisasi, promosi, dan pelatihan", "Alat pelindung kerja dan alat pelindung diri",
    "Asuransi", "Personel keselamatan konstruksi", "Fasilitas sarana, prasarana, dan alat kesehatan", "Rambu dan perlengkapan lalu lintas",
    "Konsultasi dengan ahli keselamatan konstruksi", "Kegiatan dan peralatan pengendalian risiko"];
  var HAL = [["236-237", "237-238", "239-240", "240", "240", "241", "241-242", "243", "243-244"],
    ["245-247", "247-252", "252-260", "260-261", "261-265", "265-267", "267-274", "274-276", "276-279"]];
  var DASAR = {
    fisik: "Harga: Perbup Bandung 33/2026 dan SE DJBK 47/2026 Lampiran VI (sudah termasuk biaya umum dan keuntungan 15%)",
    mob: "Permen PUPR 8/2023 Lampiran A hal. 117-118: lump sum dengan rincian, termasuk demobilisasi",
    umum: "Permen PUPR 8/2023 Lampiran A hal. 115: isi biaya umum"
  };

  // Tiap baris: k kunci, u uraian, s satuan, v volume otomatis, min, max, p harga otomatis, off mati secara bawaan, c catatan
  function daftar(inp, lv) {
    var p = pos(inp.panjang), l = pos(inp.lebar), lp = pos(inp.lahanP), ll = pos(inp.lahanL), D = pos(inp.durasi),
      P = Math.ceil(pos(inp.pekerja)), T = Math.ceil(pos(inp.tinggi)), hps = pos(inp.hps), kecil = lv === 0;
    function t(a, b, c) { return [a, b, c][lv]; }
    function jepit(a, b) { return Math.min(b, Math.max(a, P)); }
    var keliling = 2 * (p + l);

    var fisik = [
      { k: "pagar", u: "Pagar proyek sementara", s: "m'", v: 2 * (lp + ll), c: "Keliling lahan: 2 x (panjang + lebar)." },
      { k: "papan", u: "Papan nama proyek", s: "bh", v: 1 },
      { k: "kantor", u: "Kantor sementara", s: "m2", v: 12, c: "Luas 12 m2 = asumsi. Permen PUPR 8/2023 (U.1.3.b) memberi pedoman paling kecil 36 m2 untuk kantor lapangan. Jangan dihitung lagi di Mobilisasi." },
      { k: "jaga", u: "Rumah jaga", s: "m2", v: 4, c: "Luas 4 m2 = asumsi." },
      { k: "gudang", u: "Gudang semen dan peralatan", s: "m2", v: 9, c: "Luas 9 m2 = asumsi. Jangan dihitung lagi di Mobilisasi." },
      { k: "bouwplank", u: "Pengukuran dan pemasangan bouwplank", s: "m'", v: p && l ? keliling + 8 : 0, p: analisa("HSPK-1.1.4.2-1"), c: "Keliling bangunan, 1 m di luar dinding: 2 x ((panjang + 2) + (lebar + 2))." }
    ];

    var ins = kecil, ringkas = Math.min(P, t(25, 25, 50)), semua = acara(P, true);
    var k = [[], [], [], [], [], [], [], [], []];
    k[0] = [
      { k: "dokrkk", u: "Dokumen SMKK (" + (kecil ? "RKK, RMPK" : "RKK, RMPK, RKPPL, RMLLP") + ") dan pemutakhirannya", s: "buku", v: 6, min: 6, p: BUKU, c: "3 buku + 3 buku pemutakhiran." },
      { k: "doksop", u: "Prosedur dan instruksi kerja (minimal " + (kecil ? 4 : 12) + " prosedur)", s: "buku", v: 1, min: 1, p: BUKU },
      { k: "doklap", u: "Laporan penerapan SMKK", s: "buku", v: kecil ? 3 : 3 * D, min: kecil ? 3 : 3 * D, p: BUKU, c: kecil ? "" : "Rangkap 3 setiap bulan." }
    ];
    var talkMax = 3 * D;
    k[1] = [
      { k: "induksi", u: "Induksi keselamatan", s: "kali", v: Math.max(1, Math.ceil(P / t(25, 50, 100))), min: 1, p: acara(Math.min(P, t(25, 50, 100)), true), c: "Paling banyak " + t(25, 50, 100) + " orang tiap kegiatan." },
      { k: "briefing", u: "Pengarahan keselamatan (safety briefing)", s: "kali", v: t(1, 1, 2) * D, min: t(1, 1, 2) * D, p: acara(ringkas, ins), c: t(1, 1, 2) + " kali per bulan, paling banyak " + t(25, 25, 50) + " orang." }
    ].concat(kecil ? [
      { k: "tbm", u: "Safety talk / tool box meeting", s: "kali", v: D, max: talkMax, p: acara(ringkas, true), c: "Risiko kecil: paling banyak 3 kali per bulan; diisi 1 kali per bulan (asumsi)." }
    ] : [
      { k: "talk", u: "Safety talk", s: "kali", v: t(0, 2, 4) * D, min: t(0, 2, 4) * D, p: acara(ringkas, false), c: t(0, 2, 4) + " kali per bulan. Jumlah peserta = asumsi." },
      { k: "tbm", u: "Tool box meeting", s: "kali", v: t(0, 2, 4) * D, min: t(0, 2, 4) * D, p: acara(ringkas, false), c: t(0, 2, 4) + " kali per bulan. Jumlah peserta = asumsi." },
      { k: "rapat", u: "Rapat keselamatan konstruksi", s: "kali", v: t(0, 2, 4) * D, min: t(0, 2, 4) * D, p: acara(10, false), c: t(0, 2, 4) + " kali per bulan. Peserta 10 orang = asumsi." },
      { k: "latak", u: "Pelatihan analisis keselamatan konstruksi (AKK)", s: "kali", v: 1, min: 1, p: acara(ringkas, true) },
      { k: "latp3k", u: "Pelatihan P3K", s: "kali", v: 1, min: 1, p: acara(ringkas, true) }
    ]).concat(!kecil && T ? [
      { k: "lattinggi", u: "Pelatihan bekerja di ketinggian", s: "kali", v: 1, min: 1, p: acara(T, true) }
    ] : []).concat([
      { k: "perilaku", u: "Pelatihan perilaku berbasis keselamatan", s: "kali", v: 1, min: 1, p: semua, c: "Untuk seluruh pekerja." },
      { k: "simulasi", u: "Simulasi tanggap darurat", s: "kali", v: 1, min: 1, p: semua, c: "Untuk seluruh pekerja." },
      { k: "spanduk", u: "Spanduk K3 " + (kecil ? "200 x 75 cm" : "400 x 150 cm"), s: "bh", v: t(1, 3, 6), min: t(1, 3, 6), p: kecil ? kali(S.banner, 1.5, "1,5 m2") : kali(S.banner, 6, "6 m2") },
      { k: "poster", u: "Poster K3 (minimal A3)", s: "bh", v: t(2, 6, 10), min: t(2, 6, 10), p: S.poster },
      { k: "infok3", u: "Papan informasi keselamatan (minimal " + (kecil ? "4,8" : "6") + " m2)", s: "bh", v: t(1, 2, 2), min: t(1, 2, 2), p: kecil ? kali(S.papan, 4.8, "4,8 m2") : kali(S.papan, 6, "6 m2") }
    ]);
    k[2] = [
      { k: "batas", u: "Pembatas area (restricted area)", s: "rol", v: 2, min: kecil ? 2 : 0, c: kecil ? "" : "Sesuaikan dengan keliling area yang dibatasi." },
      { k: "bencana", u: "Perlengkapan keselamatan bencana", s: "set", v: t(1, 1, 2), min: t(1, 1, 2), c: "Ransel berisi obat P3K, senter, peluit, jas hujan, dan sejenisnya." },
      { k: "helm", u: "Helm pelindung", s: "bh", v: t(Math.min(P, 25), jepit(25, 100), jepit(100, 1e9)), min: t(Math.min(P, 25), 25, 100), max: t(25, 100, 0), p: S.helm },
      { k: "earplug", u: "Penyumbat telinga (ear plug)", s: "psg", v: t(Math.min(P, 25), jepit(25, 50), jepit(100, 1e9)), min: t(0, 25, 100), max: t(25, 50, 0), p: S.telinga },
      { k: "sarung", u: "Sarung tangan", s: "psg", v: kecil ? Math.min(P, 25) : P, min: kecil ? Math.min(P, 25) : 0, max: t(25, 0, 0), p: S.sarung },
      { k: "sepatu", u: "Sepatu keselamatan", s: "psg", v: t(Math.min(P, 25), jepit(25, 50), jepit(100, 1e9)), min: t(0, 25, 100), max: t(25, 50, 0), p: SEPATU },
      { k: "rompi", u: "Rompi keselamatan", s: "bh", v: kecil ? Math.min(P, 25) : P, max: t(25, 0, 0), p: S.rompi },
      { k: "mata", u: "Pelindung mata", s: "bh", v: Math.ceil(P / 4), off: true, p: S.mata, c: "Nyalakan bila ada pekerjaan berdebu, gerinda, atau las." }
    ].concat(T ? [
      { k: "harness", u: "Full body harness", s: "set", v: T, min: kecil ? 0 : T, p: S.harness, c: "Sejumlah pekerja di ketinggian." },
      { k: "jaring", u: "Jaring pengaman (safety net)", s: "m2", v: keliling, c: "Keliling bangunan x 1 m = asumsi. Sesuaikan dengan sisi terbuka di atas 2 m." },
      { k: "tali", u: "Tali keselamatan (life line)", s: "m'", v: keliling, c: "Keliling bangunan = asumsi." },
      { k: "railing", u: "Pagar pengaman (guard railing)", s: "m'", v: keliling, c: "Keliling bangunan, satu lantai = asumsi." },
      { k: "tangga", u: "Tangga pekerja 4 m", s: "bh", v: 1, p: S.tangga }
    ] : []);
    if (!kecil) k[3] = [
      { k: "car", u: "Asuransi Construction All Risk (CAR)", s: "ls", v: 1, min: 1, p: hps ? { h: hps * 0.001, s: "0,1% x nilai pekerjaan Rp " + rupiah(hps) + " (minimum menurut Tabel III.2)" } : null, minH: hps * 0.001, c: "Minimal 0,1% dari nilai pekerjaan." }
    ];
    var nPet = P ? Math.ceil(P / t(60, 50, 40)) : 1, dar = t(0, 1, 2);
    k[4] = (kecil ? [] : [
      { k: "k3ahli", u: "Ahli muda K3 konstruksi", s: "org-bln", v: D, min: D, c: "1 orang selama pelaksanaan. Tarif “Ahli Muda” di Perbup jauh lebih tinggi; pilih di sini bila itu yang dipakai." }
    ]).concat(lv === 2 && P > 100 ? [
      { k: "k3madya", u: "Ahli utama/madya K3 konstruksi", s: "org-bln", v: D, min: D, c: "Wajib bila pekerja lebih dari 100 orang." }
    ] : []).concat([
      { k: "k3petugas", u: "Petugas K3 konstruksi", s: "org-bln", v: nPet * D, min: nPet * D, p: S.petugas, c: nPet + " orang (1 per " + t(60, 50, 40) + " pekerja) x " + teksVol(D) + " bulan. Gaji harus di atas UMP." }
    ]).concat(kecil ? [] : [
      { k: "tanggap", u: "Petugas tanggap darurat", s: "org-bln", v: dar * D, min: dar * D },
      { k: "damkar", u: "Petugas pemadam kebakaran", s: "org-bln", v: dar * D, min: dar * D },
      { k: "petp3k", u: "Petugas P3K", s: "org-bln", v: dar * D, min: dar * D },
      { k: "medis", u: "Petugas paramedis", s: "org-bln", v: dar * D, min: dar * D }
    ]).concat(!kecil && inp.jalan ? [
      { k: "flagman", u: "Petugas pengatur lalu lintas (flagman)", s: "OH", v: t(0, 2, 4) * D * 25, min: 0, p: S.flagman, c: t(0, 2, 4) + " orang x " + teksVol(D) + " bulan x 25 hari kerja (asumsi). Aturan: minimal " + t(0, 2, 4) + " orang." }
    ] : []);
    k[5] = [{ k: "p3k", u: "Kotak P3K tipe A dan isinya", s: "bh", v: Math.max(t(1, 2, 4), Math.ceil(P / 25)), min: t(1, 2, 4), p: S.p3k, c: "1 kotak tipe A untuk tiap 25 orang." }]
      .concat(kecil ? [] : [
        { k: "tandu", u: "Tandu lipat", s: "bh", v: 1, p: S.tandu },
        { k: "ruangp3k", u: "Ruang P3K", s: "bh", v: 1, min: 1 },
        { k: "wastafel", u: "Tempat cuci tangan (wastafel)", s: "bh", v: t(0, 1, 2), min: t(0, 1, 2), p: S.wastafel, c: "Harga barang, belum termasuk pemasangan." },
        { k: "ambulans", u: "Ambulans (sewa)", s: "bh", v: 1, off: P <= 100, c: "Tabel III.2 menyebut minimal 1 (bukti: sewa atau MoU dengan fasilitas kesehatan). Mati bila pekerja sampai 100 orang; nyalakan bila disyaratkan." },
        { k: "fogging", u: "Peralatan pengasapan (fogging)", s: "bh", v: 1, off: true, c: "Tabel III.2 menyebut minimal 1. Nyalakan bila disyaratkan." }
      ]);
    k[6] = [
      { k: "rkumpul", u: "Rambu petunjuk titik kumpul", s: "bh", v: t(1, 1, 2), min: t(1, 1, 2), p: S.kumpul },
      { k: "rlarang", u: "Rambu larangan (dilarang masuk, dilarang merokok)", s: "bh", v: t(4, 6, 10), min: t(4, 6, 10) },
      { k: "ringat", u: "Rambu peringatan", s: "bh", v: t(3, 8, 12), min: t(3, 8, 12) },
      { k: "rwajib", u: "Rambu kewajiban (pemakaian APD)", s: "bh", v: t(1, 2, 4), min: t(1, 2, 4) },
      { k: "rinfo", u: "Rambu informasi (APAR, P3K, K3)", s: "bh", v: t(4, 8, 15), min: t(4, 8, 15) },
      { k: "rkerja", u: "Rambu pekerjaan sementara", s: "bh", v: t(2, 12, 24), min: t(2, 12, 24), p: S.rkerja },
      { k: "revak", u: "Rambu jalur evakuasi", s: "bh", v: t(3, 6, 12), min: t(3, 6, 12), p: S.evak },
      { k: "rotary", u: "Lampu putar (rotary lamp)", s: "bh", v: t(1, 1, 2), min: t(1, 1, 2) },
      { k: "terang", u: "Lampu penerangan sementara", s: "bh", v: t(2, 4, 8), min: t(2, 4, 8), p: S.terang },
      { k: "lampudar", u: "Lampu darurat (emergency lamp)", s: "bh", v: t(1, 1, 2), min: t(1, 1, 2), p: S.darurat }
    ].concat(!kecil && inp.jalan ? [
      { k: "cone", u: "Kerucut lalu lintas (traffic cone)", s: "bh", v: t(0, 20, 40), min: t(0, 20, 40), p: S.cone },
      { k: "water", u: "Pembatas jalan (water barrier)", s: "bh", v: t(0, 5, 10), min: t(0, 5, 10), p: S.water },
      { k: "cbar", u: "Beton pembatas jalan (concrete barrier)", s: "m'", v: t(0, 25, 50), min: t(0, 25, 50), p: S.beton },
      { k: "selang", u: "Lampu selang 100 m", s: "rol", v: t(0, 1, 2), min: t(0, 1, 2) },
      { k: "isyarat", u: "Rambu/alat pemberi isyarat lalu lintas sementara", s: "bh", v: t(0, 2, 4), min: t(0, 2, 4) }
    ] : []);
    if (!kecil) k[7] = [{ k: "konsul", u: "Konsultasi ahli keselamatan konstruksi", s: "OJ", v: 1, min: 1, c: "Minimal 1 orang-jam untuk tiap bidang ahli yang diperlukan." }];
    k[8] = (kecil ? [] : [
      { k: "mutu", u: "Manajemen mutu", s: "ls", v: 1, min: 1 },
      { k: "tc", u: "Testing and commissioning (uji sistem)", s: "ls", v: 1, min: 1 }
    ]).concat([
      { k: "apar", u: "APAR 5 kg", s: "bh", v: t(1, 3, 5), min: t(1, 3, 5), p: S.apar },
      { k: "bendera", u: "Bendera K3", s: "bh", v: 1, min: 1, p: BENDERA, c: "Harga bendera umum." },
      { k: "kip", u: "Kartu identitas pekerja (KIP)", s: "bh", v: t(Math.min(P, 25), Math.min(P, 50), jepit(100, 1e9)), min: t(0, 0, 100), max: t(25, 50, 0), p: S.kip },
      { k: "patroli", u: "Patroli keselamatan konstruksi", s: "kali", v: t(3, 4, 12), min: t(3, 4, 12), c: "Tidak ada harga resmi untuk kegiatan ini." }
    ]).concat(kecil ? [] : [
      { k: "audit", u: "Audit internal", s: "kali", v: Math.max(1, Math.ceil(D / 12)), min: Math.max(1, Math.ceil(D / 12)), c: "1 kali setahun." },
      { k: "cctv", u: "CCTV", s: "bh", v: t(0, 2, 4), min: t(0, 2, 4), p: S.cctv, c: "Harga kamera saja." },
      { k: "washing", u: "Washing bay", s: "bh", v: 1, min: 1 },
      { k: "petir", u: "Penangkal petir", s: "bh", v: 1, off: !inp.angkat, c: "Tabel III.2 menyebut minimal 1. Mati bila tidak ada pesawat angkat; nyalakan bila disyaratkan." },
      { k: "angin", u: "Anemometer (dan windsock)", s: "bh", v: t(0, 1, 2), off: !inp.angkat, p: S.angin, c: "Harga anemometer saja. Tabel III.2 menyebut minimal " + t(0, 1, 2) + ". Mati bila tidak ada pesawat angkat." }
    ]).concat([
      { k: "ujiling", u: "Pengujian lingkungan (air, udara, getaran)", s: "kali", v: 3, off: true, c: "Bila disyaratkan: 3 kali, yaitu sebelum, selama, dan setelah pekerjaan." }
    ]);
    var smkk = [];
    k.forEach(function (rows, i) {
      rows.forEach(function (r) {
        r.sub = (i + 1) + ". " + KOMP[i]; r.smkk = true;
        r.d = "SE DJBK 47/2026 Lampiran III Tabel " + (kecil ? "III.1" : "III.2") + " hal. " + HAL[kecil ? 0 : 1][i];
        smkk.push(r);
      });
    });

    var mob = [
      { k: "mobalat", u: "Mobilisasi dan demobilisasi alat", s: "paket", v: 1, p: S.mobilisasi, c: "Ubah volumenya menurut jumlah alat yang didatangkan." },
      { k: "moborang", u: "Mobilisasi personel dan tenaga kerja", s: "ls", v: 1, off: true },
      { k: "moblain", u: "Demobilisasi dan pembersihan akhir lokasi", s: "ls", v: 1, off: true, c: "Nyalakan bila belum termasuk di harga paket di atas." }
    ];
    var umum = [
      { k: "dok", u: "Dokumentasi (foto, video, album)", s: "ls", v: 1, off: true, ganda: "dokumentasi sudah termasuk biaya umum (huruf m, percetakan)", c: "Sudah termasuk biaya umum." },
      { k: "air", u: "Air kerja", s: "bln", v: D, off: true, ganda: "periksa apakah air kerja sudah masuk biaya umum atau harga satuan pekerjaan", c: "Tidak disebut tersendiri di daftar biaya umum. Nyalakan hanya bila diminta sebagai mata pembayaran." },
      { k: "listrik", u: "Listrik kerja", s: "bln", v: D, off: true, ganda: "listrik sudah termasuk biaya umum (huruf l)", c: "Sudah termasuk biaya umum. Pembanding: sewa genset Rp 88.800/jam (Perbup 32/2026 hal. 286)." }
    ];
    return [["I", "Pekerjaan persiapan", fisik, DASAR.fisik], ["II", "Penerapan SMKK", smkk, ""], ["III", "Mobilisasi", mob, DASAR.mob],
      ["IV", "Umumnya sudah di dalam biaya umum", umum, DASAR.umum]];
  }

  // ---------- hitungan
  var LARANG = /tak\s*ter?duga|tidak\s+terduga|lain\s*-?\s*lain|\bpph\b|pajak\s+penghasilan/i;
  function compute(st) {
    var r = risk(st.inp), warns = [], out = { risk: r, groups: [], total: 0, lack: 0, warns: warns };
    function warn(t, k) { warns.push({ t: t, k: k || "" }); }
    var butuh = [["panjang", "panjang bangunan"], ["lebar", "lebar bangunan"], ["lahanP", "panjang lahan"], ["lahanL", "lebar lahan"],
      ["durasi", "lama pekerjaan"], ["pekerja", "jumlah pekerja"], ["hps", "nilai HPS"]];
    var salah = butuh.concat([["tinggi", "pekerja di ketinggian"]]).filter(function (b) { return isNaN(num(st.inp[b[0]])); });
    if (salah.length) warn("Isian tidak terbaca, dihitung 0: " + salah.map(function (b) { return b[1]; }).join(", ") + ".");
    out.kurang = butuh.filter(function (b) { return num(st.inp[b[0]]) === 0; }).map(function (b) { return b[1]; });

    daftar(st.inp, r.lv).forEach(function (g) {
      var rows = g[2];
      (st.custom || []).forEach(function (c, i) {
        if ((c.g === "smkk" ? "II" : "III") !== g[0]) return;
        rows.push({ k: "x" + i, x: i, u: c.u, s: c.s, v: 1, smkk: g[0] === "II", sub: g[0] === "II" ? "Tambahan sendiri" : undefined, d: g[0] === "II" ? "Permen PUPR 10/2021 Pasal 40" : undefined, own: c });
      });
      var G = { no: g[0], name: g[1], rows: [], jumlah: 0 };
      rows.forEach(function (d) {
        var o = d.own || (st.rows || {})[d.k] || {}, pil = PILIH[d.k], idx = 0, p = d.p || null;
        if (pil) { idx = Math.min(pil.length - 1, Math.max(0, (st.pick || {})[d.k] | 0)); p = typeof pil[idx][0] === "string" ? analisa(pil[idx][0]) : pil[idx][0]; }
        var on = o.on === undefined ? !d.off : !!o.on;
        var v = o.vol === undefined || o.vol === "" ? d.v : window.AHSPRab.evalVol(o.vol);
        var ubahH = o.harga !== undefined && o.harga !== "", h = ubahH ? num(o.harga) : p ? p.h : 0;
        var x = { k: d.k, x: d.x, u: d.u, s: d.s, sub: d.sub, c: d.c || "", d: d.d || g[3], on: on, autoVol: d.v, vol: v, volTeks: o.vol, harga: h, autoHarga: p ? p.h : 0,
          badV: isNaN(v) || v < 0, badH: isNaN(h), ubahV: o.vol !== undefined && o.vol !== "", ubahH: ubahH, min: d.min || 0, max: d.max || 0, pilihan: pil, idx: idx,
          src: ubahH ? "Isian sendiri" : p ? p.s : "", id: !ubahH && p && p.id || null };
        if (x.badV) x.vol = 0;
        if (x.badH) x.harga = 0;
        x.jumlah = on ? x.vol * x.harga : 0;
        x.kosong = on && x.vol > 0 && !x.harga;
        if (x.kosong) out.lack++;
        if (on && (x.badV || x.badH)) warn(d.u + ": " + (x.badV ? "volume" : "harga") + " tidak terbaca, dihitung 0.", d.k);
        if (d.min && (!on || x.vol < d.min - 1e-9)) {
          x.kurang = true;
          warn("SMKK di bawah minimum: " + d.u + " " + (on ? teksVol(x.vol) : "dimatikan") + ", aturan minimal " + teksVol(d.min) + " " + d.s + ".", d.k);
        }
        if (on && d.max && x.vol > d.max + 1e-9) warn("SMKK melebihi batas: " + d.u + " " + teksVol(x.vol) + ", aturan paling banyak " + teksVol(d.max) + " " + d.s + ".", d.k);
        if (on && d.minH && x.jumlah < d.minH - 0.5) warn("SMKK di bawah minimum: " + d.u + " kurang dari 0,1% nilai pekerjaan (Rp " + rupiah(d.minH) + ").", d.k);
        if (on && d.ganda) warn(d.u + " dinyalakan: bisa terhitung dua kali, " + d.ganda + ".", d.k);
        if (on && d.own && LARANG.test(d.u || "")) warn("“" + d.u + "” tidak boleh ada di HPS (Peraturan LKPP 3/2026: tanpa biaya tak terduga, biaya lain-lain, dan PPh).", d.k);
        G.rows.push(x); G.jumlah += x.jumlah;
      });
      out.total += G.jumlah;
      out.groups.push(G);
    });
    return out;
  }

  // ---------- ke RAB
  function toRab(c) {
    var fisik = [], smkk = [];
    function ls(r) { return { id: "LS", vol: teksVol(r.vol), psp: 1, m: { u: r.u, s: r.s, h: r.harga, d: r.src || "belum ada harga" } }; }
    c.groups.forEach(function (g) {
      var on = g.rows.filter(function (r) { return r.on && r.vol > 0; });
      if (g.no === "II") smkk = on.map(ls);
      else if (g.no === "III") {
        if (on.length) fisik.push({ id: "LS", vol: "1", psp: 1, m: { u: "Mobilisasi dan demobilisasi", s: "ls", h: g.jumlah, l: on.some(function (r) { return r.kosong; }) ? 1 : 0,
          d: "Rincian: " + on.map(function (r) { return r.u + " " + teksVol(r.vol) + " " + r.s + " x Rp " + rupiah(r.harga); }).join("; ") } });
      } else fisik = fisik.concat(on.map(function (r) { return r.id ? { id: r.id, vol: teksVol(r.vol), psp: 1 } : ls(r); }));
    });
    return [{ name: "PEKERJAAN PERSIAPAN", items: fisik }, { name: "PENERAPAN SMKK", items: smkk }];
  }

  // ---------- ekspor
  var ATURAN = [
    ["Permen PUPR 10/2021 Pasal 34", "Tingkat risiko keselamatan: nilai HPS, jumlah pekerja, pesawat angkat; yang tertinggi menentukan. Ditetapkan oleh Pengguna Jasa."],
    ["Permen PUPR 10/2021 Pasal 40", "Sembilan komponen biaya penerapan SMKK. Asuransi dan konsultasi ahli tidak wajib untuk risiko kecil."],
    ["SE DJBK 47/2026 Lampiran III", "Tabel III.1 (risiko kecil) dan Tabel III.2 (sedang dan besar): rincian dan jumlah minimum SMKK. SMKK adalah pokok pekerjaan tersendiri, tanpa biaya umum dan keuntungan."],
    ["Permen PUPR 8/2023 Pasal 22 dan Lampiran A", "Biaya SMKK; isi biaya umum (hal. 115); mobilisasi lump sum dengan rincian (hal. 117-118)."],
    ["Peraturan LKPP 3/2026", "HPS memuat biaya umum, keuntungan, dan PPN; tidak memuat biaya tak terduga, biaya lain-lain, dan PPh."],
    ["Perbup Bandung 33/2026 (HSPK TA 2027)", "Harga pagar, papan nama, bangunan sementara, dan bouwplank."],
    ["Perbup Bandung 32/2026 (SSH TA 2027)", "Harga APD, rambu, personel, kegiatan, dan mobilisasi alat."],
    ["SE DJBK 47/2026 Lampiran VI (AHSP)", "Koefisien pekerjaan persiapan yang tidak ada di HSPK."]
  ];
  function exportData(st, c) {
    var i = st.inp;
    return { nama: i.nama || "Simulasi pekerjaan persiapan", c: c, aturan: ATURAN, info: [
      ["Ukuran bangunan", (i.panjang || "-") + " x " + (i.lebar || "-") + " m"], ["Ukuran lahan", (i.lahanP || "-") + " x " + (i.lahanL || "-") + " m"],
      ["Lama pekerjaan", (i.durasi || "-") + " bulan"], ["Pekerja paling banyak", (i.pekerja || "-") + " orang, " + (i.tinggi || "0") + " di ketinggian"],
      ["Nilai HPS", pos(i.hps) ? "Rp " + rupiah(pos(i.hps)) : "-"], ["Risiko keselamatan", c.risk.nama + " (" + c.risk.why + ")"]] };
  }

  // ---------- keadaan
  function blank() {
    return { inp: { nama: "", panjang: "", lebar: "", lahanP: "", lahanL: "", durasi: "", pekerja: "", tinggi: "", hps: "", risiko: "", angkat: false, jalan: false }, pick: {}, rows: {}, custom: [] };
  }
  function bersih(s) {
    var o = blank(), a = s && typeof s === "object" ? s : {}, inp = a.inp || {}, teks = function (v) { return v === null || v === undefined ? "" : String(v); };
    Object.keys(o.inp).forEach(function (k) { if (inp[k] !== undefined) o.inp[k] = typeof o.inp[k] === "boolean" ? !!inp[k] : teks(inp[k]); });
    Object.keys(PILIH).forEach(function (k) { if (a.pick && a.pick[k]) o.pick[k] = Number(a.pick[k]) || 0; });
    Object.keys(a.rows || {}).forEach(function (k) {
      var r = a.rows[k] || {}, x = {};
      if (r.on !== undefined) x.on = !!r.on;
      if (r.vol !== undefined) x.vol = teks(r.vol);
      if (r.harga !== undefined) x.harga = teks(r.harga);
      o.rows[k] = x;
    });
    if (Array.isArray(a.custom)) o.custom = a.custom.map(function (c) {
      c = c || {}; return { g: c.g === "smkk" ? "smkk" : "mob", u: teks(c.u), s: teks(c.s) || "ls", vol: teks(c.vol), harga: teks(c.harga), on: c.on === undefined ? true : !!c.on };
    });
    return o;
  }
  function baca() { try { return bersih(JSON.parse(localStorage.getItem(KEY) || "null")); } catch (err) { return blank(); } }
  function simpan() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (err) { /* penyimpanan penuh atau diblokir */ } }

  // ---------- tampilan
  var st = baca(), box = null, opts = {}, tunggu = null, tekan = false;
  function esc(s) {
    return String(s === null || s === undefined ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function q(sel) { return box.querySelector(sel); }
  function kotak(k, label, unit, cls) {
    return '<label>' + label + ' <input type="text" ' + (k === "nama" ? "" : 'inputmode="decimal" ') + 'data-inp="' + k + '"' + (cls ? ' class="' + cls + '"' : '') + '>' + (unit || "") + '</label>';
  }
  function kerangka() {
    box.innerHTML =
      '<div class="rabsec"><div class="pspgrid">' +
      kotak("nama", "Nama kegiatan", "", "lebar") +
      '<span class="grp">Bangunan ' + kotak("panjang", "panjang", " m") + kotak("lebar", "lebar", " m") + '</span>' +
      '<span class="grp">Lahan ' + kotak("lahanP", "panjang", " m") + kotak("lahanL", "lebar", " m") + '</span>' +
      kotak("durasi", "Lama pekerjaan", " bulan") + kotak("pekerja", "Pekerja paling banyak", " orang") +
      kotak("tinggi", "Bekerja di ketinggian &gt; 2 m", " orang") + kotak("hps", "Nilai HPS / pagu Rp", "", "uang") +
      '<label><input type="checkbox" data-inp="angkat"> Memakai pesawat angkat (tower crane, dsb.)</label>' +
      '<label><input type="checkbox" data-inp="jalan"> Pekerjaan di tepi jalan (perlu pengaturan lalu lintas)</label></div>' +
      '<div class="psprisk"><span data-risk="1"></span><label>Tingkat risiko <select data-inp="risiko"><option value="">otomatis</option><option value="1">naikkan ke sedang</option><option value="2">naikkan ke besar</option></select></label></div></div>' +
      '<div data-psp="warn" aria-live="polite"></div><div data-psp="isi"></div>' +
      '<div class="rabsum"><div data-psp="total"></div><div class="row"><button class="btn main" type="button" data-pact="rab">Masukkan ke RAB</button>' +
      '<button class="btn" type="button" data-pact="xlsx">Unduh Excel</button><button class="btn" type="button" data-pact="pdf">Unduh PDF</button>' +
      '<button class="btn" type="button" data-pact="reset">Kosongkan</button></div></div>';
  }
  function isiInput() {
    box.querySelectorAll("[data-inp]").forEach(function (n) {
      var v = st.inp[n.getAttribute("data-inp")];
      if (n.type === "checkbox") n.checked = !!v; else n.value = v;
    });
  }
  function atas(c) {
    q("[data-risk]").innerHTML = 'Risiko keselamatan: <b>' + c.risk.nama + '</b> <span class="src">(' + esc(c.risk.why) + '; ditetapkan oleh Pengguna Jasa)</span>';
    box.querySelectorAll("input[type=text][data-inp]").forEach(function (n) {
      n.classList.toggle("bad", n.getAttribute("data-inp") !== "nama" && isNaN(num(n.value)));
    });
  }
  function baris(r) {
    var pr = r.on && (r.kosong || r.kurang);
    return '<tr data-k="' + esc(r.k) + '" class="' + (r.on ? pr ? "check-row" : "" : "mati") + '"><td class="c"><input type="checkbox" data-on="' + r.k + '"' + (r.on ? " checked" : "") + ' aria-label="Pakai ' + esc(r.u) + '"></td><td>' +
      (r.x === undefined ? esc(r.u) : '<input type="text" class="lebar" data-cu="' + r.x + '" value="' + esc(r.u) + '" placeholder="uraian" aria-label="Uraian"> <button class="btn icon" type="button" data-pact="rm" data-i="' + r.x + '" title="Hapus baris">✕</button>') +
      (r.pilihan ? ' <select data-pick="' + r.k + '" aria-label="Jenis ' + esc(r.u) + '">' + r.pilihan.map(function (p, i) { return '<option value="' + i + '"' + (i === r.idx ? " selected" : "") + '>' + esc(p[1]) + '</option>'; }).join("") + '</select>' : '') +
      (r.c ? '<div class="src">' + esc(r.c) + '</div>' : '') +
      (r.min || r.max ? '<div class="src' + (r.kurang ? ' kurang' : '') + '">' + (r.min ? "Minimal " + teksVol(r.min) : "") + (r.min && r.max ? ", " : "") + (r.max ? (r.min ? "p" : "P") + "aling banyak " + teksVol(r.max) : "") + '</div>' : '') + '</td>' +
      '<td class="c">' + (r.x === undefined ? esc(r.s) : '<input type="text" class="sat" data-cs="' + r.x + '" value="' + esc(r.s) + '" aria-label="Satuan">') + '</td>' +
      '<td class="vol"><input type="text" inputmode="decimal" data-vol="' + r.k + '" value="' + esc(r.ubahV ? r.volTeks : teksVol(r.autoVol)) + '"' + (r.badV ? ' class="bad"' : '') + ' aria-label="Volume ' + esc(r.u) + '">' +
      (r.ubahV && r.x === undefined ? '<div class="src">otomatis: ' + teksVol(r.autoVol) + '</div>' : '') + '</td>' +
      '<td class="vol harga"><input type="text" inputmode="decimal" data-harga="' + r.k + '" value="' + (r.badH ? esc(ambil(r).harga) : r.harga ? desimal(r.harga) : "") + '"' + (r.badH ? ' class="bad"' : r.kosong ? ' class="kosong"' : '') + ' placeholder="isi harga" aria-label="Harga ' + esc(r.u) + '">' +
      (r.ubahH && r.autoHarga ? '<div class="src">otomatis: ' + desimal(r.autoHarga) + '</div>' : '') + '</td>' +
      '<td class="n">' + rupiah(r.jumlah) + '</td><td class="src">' + (r.src ? esc(r.src) : r.on ? "<b>Belum ada harga resmi.</b> Isi dari survei." : "Belum ada harga resmi.") + '</td></tr>';
  }
  function desimal(v) { return (Math.round(v * 100) / 100).toLocaleString("id-ID", { maximumFractionDigits: 2 }); }
  function ambil(r) { return r.x === undefined ? st.rows[r.k] || (st.rows[r.k] = {}) : st.custom[r.x]; }
  function render() {
    if (!box) return;
    var c = compute(st), a = document.activeElement, fk = null;
    atas(c);
    if (a && box.contains(a)) ["data-vol", "data-harga", "data-on", "data-pick", "data-cu", "data-cs"].forEach(function (n) { if (a.hasAttribute(n)) fk = [n, a.getAttribute(n)]; });
    var info = c.kurang.length ? '<div class="note2">Isi dulu data proyek di atas agar volume terhitung: ' + esc(c.kurang.join(", ")) + '.</div>' : "";
    q('[data-psp="warn"]').innerHTML = info + (c.warns.length ? '<div class="warn"><b>Perlu diperiksa</b><ul>' + c.warns.map(function (w) { return '<li>' + esc(w.t) + '</li>'; }).join("") + '</ul></div>' : "");
    q('[data-psp="isi"]').innerHTML = c.groups.map(function (g) {
      var sub = "";
      return '<div class="rabsec"><div class="sechead"><span class="rom">' + g.no + '.</span><b>' + esc(g.name) + '</b><span class="grow"></span><b>Rp ' + rupiah(g.jumlah) + '</b></div>' +
        '<div class="scroll"><table class="rabt psp"><thead><tr><th>Pakai</th><th>Uraian</th><th>Sat</th><th>Volume</th><th>Harga satuan (Rp)</th><th>Jumlah (Rp)</th><th>Sumber harga</th></tr></thead><tbody>' +
        g.rows.map(function (r) {
          var h = r.sub && r.sub !== sub ? '<tr class="head"><td></td><td colspan="6">' + esc(r.sub) + '</td></tr>' : "";
          sub = r.sub || sub;
          return h + baris(r);
        }).join("") + '</tbody></table></div><div class="src">Dasar: ' + esc(g.no === "II" ? "SE DJBK 47/2026 Lampiran III Tabel " + (c.risk.lv ? "III.2" : "III.1") + ", Permen PUPR 10/2021 Pasal 40. Harga tanpa biaya umum dan keuntungan." : g.rows[0].d + ".") + '</div>' +
        (g.no === "II" || g.no === "III" ? '<button class="btn" type="button" data-pact="add" data-g="' + (g.no === "II" ? "smkk" : "mob") + '">+ Tambah baris</button>' : '') + '</div>';
    }).join("");
    q('[data-psp="total"]').innerHTML = '<table><tbody>' + c.groups.map(function (g) { return '<tr><td>' + g.no + '. ' + esc(g.name) + '</td><td class="n">' + rupiah(g.jumlah) + '</td></tr>'; }).join("") +
      '<tr class="sum f"><td>Jumlah, belum PPN</td><td class="n">' + rupiah(c.total) + '</td></tr></tbody></table>' +
      '<div class="src">' + (c.lack ? '<b>' + c.lack + ' baris belum ada harganya</b> (oranye), jadi jumlah ini masih kurang. ' : '') + 'PPN dihitung di tab RAB.</div>';
    if (fk) { var n = q("[" + fk[0] + '="' + fk[1] + '"]'); if (n) { n.focus(); if (n.select && n.type === "text") n.select(); } }
  }
  // Gambar ulang ditunda sampai fokus berpindah dan tombol mouse dilepas, supaya klik berikutnya tidak hilang
  function nanti() { clearTimeout(tunggu); if (!tekan) tunggu = setTimeout(render, 0); else tunggu = setTimeout(nanti, 60); }

  function ubah(t) {
    var k = t.getAttribute("data-inp"), r = null;
    if (k) { st.inp[k] = t.type === "checkbox" ? t.checked : t.value; simpan(); atas(compute(st)); nanti(); return; }
    ["data-on", "data-vol", "data-harga"].forEach(function (n) { if (t.hasAttribute(n)) k = t.getAttribute(n); });
    if (k) compute(st).groups.forEach(function (g) { g.rows.forEach(function (x) { if (x.k === k) r = x; }); });
    if (r) {
      var o = ambil(r), own = r.x !== undefined;
      if (t.hasAttribute("data-on")) o.on = t.checked;
      else if (t.hasAttribute("data-vol")) { if (!own && (!t.value.trim() || t.value.trim() === teksVol(r.autoVol))) delete o.vol; else o.vol = t.value; }
      else if (!own && (!t.value.trim() || r.autoHarga && t.value.trim() === desimal(r.autoHarga))) delete o.harga; else o.harga = t.value;
    } else if (t.hasAttribute("data-pick")) {
      k = t.getAttribute("data-pick"); st.pick[k] = +t.value; if (st.rows[k]) delete st.rows[k].harga;
    } else if (t.hasAttribute("data-cu")) st.custom[+t.getAttribute("data-cu")].u = t.value;
    else if (t.hasAttribute("data-cs")) st.custom[+t.getAttribute("data-cs")].s = t.value;
    else return;
    simpan(); nanti();
  }
  function aksi(b) {
    var a = b.getAttribute("data-pact"), c = compute(st), pesan = opts.toast || function () {};
    if (a === "add") {
      st.custom.push({ g: b.getAttribute("data-g"), u: "", s: "ls", vol: "1", harga: "", on: true }); simpan(); render();
      var n = q('[data-cu="' + (st.custom.length - 1) + '"]'); if (n) n.focus();
    } else if (a === "rm") { st.custom.splice(+b.getAttribute("data-i"), 1); simpan(); render(); }
    else if (a === "reset") {
      if (!confirm("Kosongkan semua isian di tab Persiapan? Isi RAB tidak berubah.")) return;
      st = blank(); simpan(); isiInput(); render();
    } else if (a === "rab") {
      if (window.AHSPRab.hasBlock() && !confirm("Hasil simulasi sebelumnya di RAB akan diganti, termasuk volume yang sudah diubah di sana. Baris RAB lain tetap. Lanjutkan?")) return;
      var dobel = window.AHSPRab.setBlock(toRab(c), st.inp.nama);
      pesan("Simulasi masuk RAB <b>" + esc(window.AHSPRab.current().name) + "</b>." + (dobel.length ? " Periksa pekerjaan yang jadi dobel: " + esc(dobel.join(", ")) + "." : ""));
    } else {
      var label = b.textContent; b.disabled = true; b.textContent = "Membuat…";
      setTimeout(function () {
        Promise.resolve().then(function () { return a === "pdf" ? AHSPExport.persiapanPdf(exportData(st, c)) : AHSPExport.persiapanExcel(exportData(st, c)); })
          .catch(function (err) { console.error(err); alert("Gagal membuat file: " + err.message); })
          .then(function () { b.disabled = false; b.textContent = label; });
      }, 30);
    }
  }
  function mount(el, o) {
    box = el; opts = o || {};
    kerangka(); isiInput(); render();
    box.addEventListener("pointerdown", function () { tekan = true; });
    ["pointerup", "pointercancel"].forEach(function (n) { document.addEventListener(n, function () { setTimeout(function () { tekan = false; }, 30); }); });
    box.addEventListener("change", function (ev) { ubah(ev.target); });
    box.addEventListener("click", function (ev) { var b = ev.target.closest("[data-pact]"); if (b && !b.disabled) aksi(b); });
    box.addEventListener("keydown", function (ev) { // Enter: pindah ke kotak yang sama di baris berikutnya
      var n = ev.target.hasAttribute("data-vol") ? "data-vol" : ev.target.hasAttribute("data-harga") ? "data-harga" : null;
      if (ev.key !== "Enter" || !n) return;
      ev.preventDefault();
      var all = Array.prototype.slice.call(box.querySelectorAll("[" + n + "]")), i = all.indexOf(ev.target);
      if (all[i + 1]) { all[i + 1].focus(); all[i + 1].select(); } else ev.target.blur();
    });
  }

  window.AHSPPersiapan = { mount: mount, render: render, blank: blank, num: num, risk: risk, compute: compute, toRab: toRab, exportData: exportData,
    load: function (s) { st = bersih(s); simpan(); if (box) { isiInput(); render(); } } };
})();
