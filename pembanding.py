"""Harga pembanding untuk tiap baris bahan di daftar harga (tab Harga). Dipakai build_index.py.

Hanya barang yang sama ukuran dan satuannya. Tidak ada faktor konversi dan tidak ada interpolasi: lebih baik kosong
daripada pembanding yang salah. Harga pembanding tidak dipakai mengisi AHSP, HSPK, atau RAB.
"""
import collections
import csv
import re

from harga import LOOSE, norm, squash, unit

# urutan pengisian slot; toko didahulukan karena paling dekat dengan harga pasar
URUT = {"TOKO": 0, "TKO": 0, "P32": 1, "P33": 1, "P326": 2, "KRW": 3, "SLT": 4, "NTB": 5, "BMS": 6}
SUMBER = {"P33": "P32"}  # Perbup 32 dan 33 (TA 2027) sama-sama harga Bandung, dihitung satu sumber
# kata di LOOSE yang di sini membedakan barang (AHSP memakainya karena padanannya diperiksa per komponen)
KERAS = set("aw besi atap dinding main mesin gelombang dari alat peralatan kabel panel plafon semi hexagonal cover crop feeder".split())
LONGGAR = LOOSE - KERAS
MAKS = 8           # simpan lebih dari 3 supaya ada pengganti bila satu disembunyikan
RENTANG = (0.2, 5)  # di luar ini hampir pasti satuan atau barangnya berbeda

UKUR = re.compile(r"(\d+(?:[.,]\d+)?(?:/\d+)?)\s*(mm2|mm|cm|m2|m3|m|inch|inci|in|\"|\u201d|\u2033|'')(?![a-z])", re.I)
SAMA = {"inci": "inch", "in": "inch", '"': "inch", "\u201d": "inch", "\u2033": "inch", "''": "inch"}


def nama(s):
    return re.sub(r"\s*\u00bc", " 1/4", s)  # norm() belum mengenal pecahan ini


def terbalik(a, b):
    """'Minyak Cat' bukan 'Cat Minyak': dua kata yang sama dengan urutan terbalik."""
    a, b = (re.findall(r"[a-z]+", x.lower()) for x in (a, b))
    return len(a) == 2 and a == b[::-1] and a != b


def ukuran(name):
    """{angka: {satuan}}: pembeda 'Paku 3 cm' dengan 'Paku 3 inch', yang di norm() terlihat sama."""
    d = collections.defaultdict(set)
    for n, u in UKUR.findall(name):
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


def hitung(prices, toko):
    """Mengembalikan (daftar toko, statistik, nama yang tidak ketemu). Isi kolom terakhir tiap baris bahan: daftar [jenis, indeks]; jenis 0 = nama sama, 1 = nama mirip (indeks ke
    prices), 2 = toko (indeks ke daftar toko yang dikembalikan). Kosong = None."""
    daftar, untuk, dipakai = [], collections.defaultdict(list), set()
    for r in toko:
        for t in r["toko"]:
            untuk[squash(r["untuk"]), unit(r["satuan"])].append(len(daftar))
            daftar.append(t)

    info, exact, by_num = [], collections.defaultdict(list), collections.defaultdict(list)
    for i, r in enumerate(prices):
        if r[0] != "bahan":
            info.append(None)
            continue
        w, n = norm(nama(r[1]))
        info.append((w, n, unit(r[3]), ukuran(r[1]), huruf(r[1]), urutan(r[1])))
        if w:
            exact[w, n, unit(r[3])].append(i)
            by_num[n, unit(r[3])].append(i)

    stat = collections.Counter()
    for i, r in enumerate(prices):
        if not info[i]:
            r.append(None)
            continue
        w, n, u, uk, hu, ur = info[i]
        asal = SUMBER.get(r[5], r[5])
        cocok = lambda j: (SUMBER.get(prices[j][5], prices[j][5]) != asal and info[j][4] == hu
                           and not terbalik(r[1], prices[j][1])
                           and not bentrok(uk, info[j][3])
                           and not (ur != info[j][5] and sorted(ur) == sorted(info[j][5]))
                           and RENTANG[0] <= prices[j][4] / r[4] <= RENTANG[1])
        kunci = squash(r[1]), u
        hasil = [(0, 0, 0, 2, k) for k in untuk.get(kunci, [])
                 if RENTANG[0] <= daftar[k][2] / r[4] <= RENTANG[1]]
        dipakai.add(kunci)
        if w:
            sama = [j for j in exact[w, n, u] if j != i and cocok(j)]
            hasil += [(URUT[prices[j][5]], 0, 0, 0, j) for j in sama]
            for j in by_num[n, u]:
                v = info[j][0]
                if v != w and (v ^ w) <= LONGGAR and len(v & w) / len(v | w) >= 0.5 and cocok(j):
                    hasil.append((URUT[prices[j][5]], 1, -len(v & w) / len(v | w), 1, j))
        hasil.sort()
        out, ada, persis = [], set(), {SUMBER.get(prices[h[4]][5], prices[h[4]][5]) for h in hasil if h[3] == 0}
        for h in hasil:
            if h[3] == 2:
                out.append([2, h[4]])
                continue
            p = prices[h[4]]
            s = SUMBER.get(p[5], p[5])
            if (s, p[4]) in ada or h[3] == 1 and s in persis:  # baris kembar; nama mirip hanya bila yang sama tidak ada
                continue
            ada.add((s, p[4]))
            out.append([h[3], h[4]])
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
