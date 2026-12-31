"""Harga pembanding untuk tiap baris bahan di daftar harga (tab Harga). Dipakai build_index.py.

Hanya barang yang sama ukuran dan satuannya. Tidak ada faktor konversi dan tidak ada interpolasi: lebih baik kosong
daripada pembanding yang salah. Harga pembanding tidak dipakai mengisi AHSP, HSPK, atau RAB.
"""
import bisect
import collections
import csv
import re

from harga import LOOSE, norm, squash, unit

# urutan pengisian slot: toko (paling dekat dengan harga pasar), daerah Jawa Barat dari yang terdekat, Bandung TA 2026
# (penerbitnya sama dengan harga utama, jadi pembanding yang lemah), lalu luar Jawa Barat
URUT = {k: i for i, k in enumerate("TOKO TKO P32 P33 JKB JBD CMH SMD GRT PWK KRW SKB MJL CRB P326 B55 SLT NTB BMS".split())}
SUMBER = {"P33": "P32", "B55": "P326"}  # terbitan yang sama tahunnya dari daerah yang sama dihitung satu sumber
# kata di LOOSE yang di sini membedakan barang (AHSP memakainya karena padanannya diperiksa per komponen)
KERAS = set("aw besi atap dinding main mesin gelombang dari alat peralatan kabel panel plafon semi hexagonal cover crop feeder uruk".split())
LONGGAR = LOOSE - KERAS
MAKS = 8           # simpan lebih dari 3 supaya ada pengganti bila satu disembunyikan
RENTANG = (0.2, 5)  # di luar ini hampir pasti satuan atau barangnya berbeda

# kelompok yang tidak menerangkan jenis barangnya
UMUM = set("lainnya bangunan konstruksi komponen darat bahan peralatan perlengkapan alat kimia cair padat cat".split()) - {"cat"}
ISTILAH = {"upvc": "pvc", "fitter": "", "fitting": "", "fiting": "", "knee": "elbow", "sock": "socket", "sok": "socket",
           "shock": "socket", "mixed": "mix", "phase": "fasa", "phasa": "fasa", "ph": "fasa", "stopkontak": "stop kontak",
           "stecker": "steker", "setara": "", "ex": "", "sni": "", "listrik": "", "wire": "wiremesh", "mesh": "wiremesh",
           "fowder": "powder", "cabe": "cabai", "sadle": "saddle", "nepple": "nipple", "soket": "socket",
           "socked": "socket", "klem": "clamp", "nd": "", "od": ""}
# barang yang sama tetapi ditulis jauh berbeda, dicocokkan satu per satu dengan tangan: nama di Bandung -> nama di sumber
# lain (satuannya tetap harus sama)
PASANGAN = {
    "Laston Lapis Aus (AC-WC / Asphalt Concrete Wearing Course) ( Loco )":
        ["AC - WC (LASTON)", "Asphalt Concreate/Laston (AC-WC)", "Material Laston (AC - WC)"],
    "Engsel Tanam (Floor Hinge)": ["Floor hinge, ex. DEKSON"],
    "Gypsumboard 1220 x2440 x12 mm": ["Papan Gypsum uk. 122 cm x 244 cm x 12 mm"],
    "Gypsum Board t = 12 mm uk. 122 cm x 244 cm": ["Papan Gypsum uk. 122 cm x 244 cm x 12 mm"],
    "Self Drilling Screw dia-6 x 20 mm (Main Trus Screw)":
        ["Self Drilling Screw dia6 x 20 mm (Truss Screw)", "Screw Drilling dia.6 x 20 mm"],
    "Self Drilling Screw dia-6 x 20 mm (Main Trus Screw) Main Truss Screw":
        ["Self Drilling Screw dia6 x 20 mm (Truss Screw)", "Screw Drilling dia.6 x 20 mm"],
    "Spring Knip Jendela": ["Grendel Jendela Spring Knip", "Spring knip"],
    "Baja L 40.40.4": ["Profil L.40.40.4", "Besi Siku L 40.40.4"],
    "Frame Besi L.30.30.3": ["Besi Siku L 30.30.3"],
    "Dolken Kayu 8/10cm Panjang 4m": ["Dolken kayu dia. 8 - 10 cm panjang 4 m"],
    "Balok Kayu, 6 x 12 Kelas II": ["Kayu Kelas II", "Kayu Klas II"],
    "Tiang Kayu 5/7 (II), T = 3 m": ["Kayu Kelas II", "Kayu Klas II"],
    "Tiang Kayu 8/12 Kelas II, Tinggi 4 m": ["Kayu Kelas II", "Kayu Klas II"],
    "Papan Kayu 2/20": ["Kayu Papan"],
    "Keramik anti slip": ["Lantai Keramik 30 x 30 cm Anti Slip"],
    "Biosolar (CN 48)": ["CN 48"],
    "Biosolar (CN 48 Non Subsidi)": ["CN 48 Non Subsidi"],
    "Solar Non Subsidi (CN 48)": ["CN 48 Non Subsidi"],
    "Pertamax Green (RON 95)": ["RON 95"],
    "Isi Tabung Gas LPG 50 Kg": ["Isi Tabung LPG 50kg"],
    "Lampu LED Bulb 65 Watt": ["LED Bulb 65 Watt (Lampu Jalan)", "Lampu LED Bulb 65 Watt (PJU)"],
    "Dudukan TL": ["Dudukan lampu TL 1 x 18 watt, setara philips"],
    "Starter Neon": ["Starter"],
    '(Reducing) Bend 90 GI, 3/4" x 1/2"': ['Bend Reducer GI 3/4" X 1/2"'],
    "Paku Rivet": ["Paku Rivet 3,2 x 11 mm"],
    "Mur dan Baut": ["Baut"],
    "Buis Beton 1/2 D 30 - 100cm": ["1/2 dia 30 panj. 100 cm", "Buis Beton 1/2 dia. 30 - pjg. 100 cm"],
    "Buis Beton D 100 - 100cm": ["dia 100 panj. 100 cm", "Buis beton dia. 100 cm"],
}

UKUR = re.compile(r"(\d+(?:[.,]\d+)?(?:/\d+)?)\s*(mm2|mm|cm|m2|m3|m|inch|inci|in|\"|\u201d|\u2033|'')(?![a-z])", re.I)
SAMA = {"inci": "inch", "in": "inch", '"': "inch", "\u201d": "inch", "\u2033": "inch", "''": "inch"}


def nama(s):
    s = s.replace("\u00e2\u00bd", "\u00bd").replace("\u00c2", "")  # huruf rusak di PDF Perbup 32
    s = re.sub(r"\s*\u00bc", " 1/4", s)  # norm() belum mengenal pecahan ini
    return re.sub(r"\bf\s?['\u2019]?\s?c\b['\u2019]?", "fc", s, flags=re.I)  # f'c, fc', fc


def terbalik(a, b):
    """'Minyak Cat' bukan 'Cat Minyak': dua kata yang sama dengan urutan terbalik."""
    a, b = (re.findall(r"[a-z]+", x.lower()) for x in (a, b))
    return len(a) == 2 and a == b[::-1] and a != b


def ukuran(name):
    """{angka: {satuan}}: pembeda 'Paku 3 cm' dengan 'Paku 3 inch', yang di norm() terlihat sama."""
    d = collections.defaultdict(set)
    for n, u in UKUR.findall(name.replace("\u00b2", "2").replace("\u00b3", "3")):
        d[n.replace(",", ".")].add(SAMA.get(u.lower(), u.lower()))
    return d


def urutan(name):
    """Ukuran 'a x b (x c)' menurut urutannya: U-ditch 60 x 80 bukan 80 x 60, padahal norm() mengurutkan angkanya."""
    m = re.search(r"\d+(?:[.,]\d+)?(?:\s*(?:mm|cm|m)?\s*[x\u00d7*/]\s*\d+(?:[.,]\d+)?)+", name, re.I)
    return [float(x.replace(",", ".")) for x in re.findall(r"\d+(?:[.,]\d+)?", m.group())] if m else []


def bentrok(a, b):
    return any(n in b and not a[n] & b[n] for n in a)


def huruf(name):
    """Kode satu huruf setelah kata tipe/kelas/grade, atau pipa D: dibuang norm(), padahal membedakan barang."""
    s = name.lower()
    out = set(re.findall(r"\b(?:tipe|type|kelas|klas|grade|class|mutu)\s*([a-z]|\d+|i{1,3}|iv)\b", s))
    if re.search(r"\bd\b(?!\s*[=.:]?\s*\d)", s) and "pvc" in s:
        out.add("d")
    return out


def kata(s):
    """norm() ditambah penyeragaman istilah yang hanya aman untuk membandingkan harga."""
    w, n = norm(nama(s))
    return frozenset(y for x in w for y in ISTILAH.get(x, x).split()), n


def kunci_nama(s, w, gw):
    """Nama yang diawali '+' ("+ Kabel" di kelompok Stop Kontak) tidak berarti tanpa kelompoknya."""
    return {w | gw} if s.lstrip().startswith("+") else {w, w | gw}


def pilih(js, prices):
    """Satu sumber hanya mengisi satu slot. Bila harganya ada beberapa, diambil yang tengah."""
    js = sorted(js, key=lambda j: (prices[j][4], j))
    return js[(len(js) - 1) // 2]


def hitung(prices, toko):
    """Mengembalikan (daftar toko, statistik, nama yang tidak ketemu). Isi kolom terakhir tiap baris bahan: daftar [jenis, indeks]; jenis 0 = nama sama, 1 = nama mirip (indeks ke
    prices), 2 = toko (indeks ke daftar toko yang dikembalikan). Kosong = None."""
    daftar, untuk, dipakai = [], collections.defaultdict(list), set()
    for r in toko:
        for t in r["toko"]:
            untuk[squash(r["untuk"]), unit(r["satuan"])].append(len(daftar))
            daftar.append(t)

    # tiap baris dikenal lewat namanya dan lewat kelompok + namanya, karena banyak nama di Perbup hanya potongan
    # ("Polos Diameter 10 mm" di kelompok "Besi Beton")
    asli = [norm(nama(r[1])) if r[0] == "bahan" else None for r in prices]
    info, exact, by_kata = [], collections.defaultdict(list), collections.defaultdict(list)
    by_num = collections.defaultdict(lambda: collections.defaultdict(list))
    for i, r in enumerate(prices):
        if r[0] != "bahan":
            info.append(None)
            continue
        (w, n), u = kata(r[1]), unit(r[3])
        gw = frozenset(x for x in kata(re.sub(r"\d", " ", r[2]))[0] if x not in UMUM)
        info.append((w, n, u, ukuran(r[1]), huruf(r[1]), urutan(r[1]), gw))
        for v in kunci_nama(r[1], w, gw):
            if v:
                exact[v, n, u].append(i)
                if v not in by_num[n, u]:
                    for x in v:
                        by_kata[n, u, x].append(v)
                by_num[n, u][v].append(i)

    def mirip(v, n, u):
        """Nama lain yang sedikitnya separuh katanya sama. Dicari lewat kata yang paling jarang supaya cepat."""
        jarang = sorted(v, key=lambda x: len(by_kata[n, u, x]))[:len(v) - (len(v) + 1) // 2 + 1]
        for x in {x for k in jarang for x in by_kata[n, u, k]}:
            if x != v and (v ^ x) <= LONGGAR and len(v & x) / len(v | x) >= 0.5:
                yield x

    ejaan = collections.defaultdict(list)
    for i, r in enumerate(prices):
        if info[i]:
            ejaan[squash(r[1]), info[i][2]].append(i)
    urut_ejaan = sorted((k[0], k[1], k) for k in ejaan)

    def terpotong(i):
        """Nama di HSPK sering terpotong di tengah kata; lanjutannya dicari di sumber lain dan harus satu macam saja."""
        awal, u = squash(prices[i][1]), info[i][2]
        if prices[i][5] != "P33" or len(awal) < 25:
            return []
        k, ketemu = bisect.bisect_left(urut_ejaan, (awal,)), []
        while k < len(urut_ejaan) and urut_ejaan[k][0].startswith(awal):
            if urut_ejaan[k][1] == u and urut_ejaan[k][0] != awal:
                ketemu.append(urut_ejaan[k][2])
            k += 1
        return [j for x in ketemu for j in ejaan[x]] if len({norm(x[0])[1] for x in ketemu}) == 1 else []

    def jelas(i, j, v):
        """Nama satu kata ("Polos") baru dianggap sama bila kelompoknya tidak bertentangan."""
        a, b = info[i], info[j]
        if len(v) > 1 or not a[6] or not b[6]:
            return len(v) > 1 or bool(v) and not (a[6] or b[6]) or v <= (a[6] | b[6])
        return bool(a[6] & b[6]) or v <= a[6] or v <= b[6]

    stat = collections.Counter()
    for i, r in enumerate(prices):
        if not info[i]:
            r.append(None)
            continue
        w, n, u, uk, hu, ur, gw = info[i]
        asal = SUMBER.get(r[5], r[5])
        cocok = lambda j: (SUMBER.get(prices[j][5], prices[j][5]) != asal and info[j][4] == hu
                           and not terbalik(r[1], prices[j][1])
                           and not bentrok(uk, info[j][3])
                           and not (ur != info[j][5] and sorted(ur) == sorted(info[j][5]))
                           and RENTANG[0] <= prices[j][4] / r[4] <= RENTANG[1])
        kunci = squash(r[1]), u
        out = [[2, k] for k in untuk.get(kunci, []) if RENTANG[0] <= daftar[k][2] / r[4] <= RENTANG[1]]
        dipakai.add(kunci)
        # sumber -> {tingkat: [baris]}; tingkat kecil = lebih pasti barang yang sama
        calon = collections.defaultdict(lambda: collections.defaultdict(set))
        for v in kunci_nama(r[1], w, gw) - {frozenset()}:
            for j in exact[v, n, u]:
                if j != i and cocok(j) and jelas(i, j, v):
                    same = info[j][0] == w
                    t = (0 if squash(prices[j][1]) == squash(r[1]) and info[j][6] == gw else 1 if same and asli[i] == asli[j]
                         else 2)
                    calon[prices[j][5]][t].add(j)
            for x in mirip(v, n, u):
                for j in by_num[n, u][x]:
                    if jelas(i, j, v & x) and cocok(j):
                        calon[prices[j][5]][3 + round(1 - len(v & x) / len(v | x), 3)].add(j)
        for t, js in ((2, [j for x in PASANGAN.get(r[1], []) for j in ejaan[squash(x), u]]), (2.5, terpotong(i))):
            for j in js:
                if SUMBER.get(prices[j][5], prices[j][5]) != asal and RENTANG[0] <= prices[j][4] / r[4] <= RENTANG[1]:
                    calon[prices[j][5]][t].add(j)
        ada = set()
        for src in sorted(calon, key=URUT.get):
            s = SUMBER.get(src, src)
            if s not in ada:
                ada.add(s)
                t = min(calon[src])
                out.append([0 if t < 2 else 1, pilih(calon[src][t], prices)])
        r.append(out[:MAKS] or None)
        if r[5] in ("P32", "P33"):
            stat[min(3, len(out))] += 1
    return daftar, stat, [r["untuk"] for r in toko if (squash(r["untuk"]), unit(r["satuan"])) not in dipakai]


def tulis_belum(prices, data, path, banyak=150):
    """Bahan Bandung yang paling sering dipakai AHSP/HSPK TA 2027 tetapi pembandingnya kurang dari 3 dan belum ada
    harga toko, untuk dilengkapi lewat survei atau harga_toko.csv."""
    pakai = collections.Counter()
    for e in data:
        if e["src"] in ("AHSP", "HSPK") and e.get("ed", "2027") == "2027":
            pakai.update({squash(n) for r in e["rows"] if r["t"] == "item"
                          for n in (r["u"], (r.get("p") or {}).get("n") or "") if n})
    ada, rows = set(), []
    for r in prices:
        kunci, p = (squash(r[1]), unit(r[3])), r[12] or []
        if r[0] != "bahan" or r[5] not in ("P32", "P33") or kunci in ada or len(p) >= 3 or any(x[0] == 2 for x in p):
            continue
        ada.add(kunci)
        if pakai[kunci[0]]:
            rows.append((-pakai[kunci[0]], r[1], r[3], len(p)))
    with open(path, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(["nama_barang", "satuan", "alasan", "pembanding_yang_ada", "dipakai_di_berapa_analisis"])
        for n, nama_, sat, k in sorted(rows)[:banyak]:
            w.writerow([nama_, sat, "belum ada harga toko di Jawa Barat dengan ukuran dan satuan yang sama", k, -n])
