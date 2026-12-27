"""
Mengisi harga satuan komponen AHSP (SE DJBK hanya memuat koefisien).

Urutan sumber:
  1. harga_manual.csv                       isian Anda sendiri
  2. Perbup Bandung 33/2026 (HSPK)          harga dasar di dalam analisis HSPK
  3. Perbup Bandung 32/2026 (SSH TA 2027)   standar harga satuan
  4. Perbup Karawang 28/2025 (SSH TA 2026)  hanya jika tidak ada di Bandung
  5. Perwal Salatiga 18/2025 (TA 2026) dan standar harga di LPSE Prov. NTB (TA 2025)
  6. Perbup Banyumas 20/2024 (SSH TA 2024)  hanya sambungan pipa besi
harga_toko.csv (harga merek dari toko online) hanya tampil di pencarian harga, tidak dipakai mengisi AHSP.

Tingkat kecocokan (q): 1 = nama, ukuran, satuan sama; 2 = padanan; 3 = dari luar Kab. Bandung.
Angka ukuran harus sama persis, kecuali padanan yang diperiksa manual di harga_padanan.py.
Yang tidak ketemu dibiarkan kosong, tidak ditebak.
"""
import bisect
import collections
import csv
import glob
import html
import json
import os
import re

from harga_padanan import PADANAN, PADANAN_CEK, SERI, TETAP

HERE = os.path.dirname(os.path.abspath(__file__))
DIR = os.path.join(HERE, "sumber_harga")
BUK = 0.15
SRC = {
    "M": "Isian manual",
    "P33": "Perbup Bandung 33/2026 (HSPK TA 2027)",
    "P32": "Perbup Bandung 32/2026 (SSH TA 2027)",
    "KRW": "Perbup Karawang 28/2025 (SSH TA 2026)",
    "SLT": "Perwal Salatiga 18/2025 (SHS TA 2026)",
    "NTB": "LPSE Prov. NTB (SHS TA 2025)",
    "BMS": "Perbup Banyumas 20/2024 (SSH TA 2024)",
    "H26": "Perbup Bandung 327/2025 (HSPK TA 2026)",
    "P326": "Perbup Bandung 326/2025 (SSH TA 2026, perubahan)",
    "SE47": "SE DJBK 47/2026, uraian lampiran (tabel contoh biaya alat)",
}
ORDER = ["P33", "P32", "KRW", "SLT", "NTB", "BMS"]
# edisi TA 2026 (AHSP SE 182/2025): harga TA 2026 dulu, lalu TA 2027, lalu daerah lain
ORDER_2026 = ["H26", "P326"] + ORDER
LOKAL = {"P33", "P32", "H26", "P326", "SE47"}  # harga Kab. Bandung
# berkas, batas kolom: nama barang | spesifikasi | satuan | harga
SSH = {
    "P32": ("Perbup-Bandung-32*.pdf", (120, 208, 440, 505)),
    "KRW": ("Perbup-Karawang-28*.pdf", (138, 238, 416, 476)),
    "BMS": ("Perbup-Banyumas-20*.pdf", (138, 139, 427, 486)),
    "P326": ("Perbup-Bandung-326*.pdf", (110, 200, 450, 505)),
}


# ------------------------------------------------------------ baca standar harga (PDF)
def read_ssh(key):
    import pymupdf
    path = glob.glob(os.path.join(DIR, SSH[key][0]))[0]
    b, out = SSH[key][1], []
    for pno, page in enumerate(pymupdf.open(path), 1):
        words = page.get_text("words")
        codes = [w for w in words if w[0] < b[0] and re.match(r"\d\.\d\.\d\d\.\d\d\.\d\d\.\d{4}$", w[4])]
        if not codes:
            continue
        ys = sorted({round(y, 1) for g in page.get_drawings()
                     for y in (g["rect"].y0, g["rect"].y1) if g["rect"].width > 20})
        rows = {bisect.bisect(ys, (w[1] + w[3]) / 2): [w[4], [], [], [], []] for w in codes}
        for w in words:
            r = rows.get(bisect.bisect(ys, (w[1] + w[3]) / 2))
            if r and w[0] >= b[0]:
                r[1 + sum(w[0] >= x for x in b[1:])].append((round(w[1]), w[0], w[4]))
        for r in rows.values():
            name, spec, unit_, price = (" ".join(x[2] for x in sorted(c)) for c in r[1:])
            price = price.replace(".", "").replace(",", "")
            if price.isdigit() and int(price) and unit_:
                out.append([r[0], spec or name, unit_, int(price), pno, name if spec else ""])
    return out


def read_tables(pattern, first, last):
    """Baris tabel bergaris, sel sudah dirapikan: (halaman, [sel, ...])."""
    import pymupdf
    doc = pymupdf.open(glob.glob(os.path.join(DIR, pattern))[0])
    for pno in range(first, last + 1):
        for t in doc[pno - 1].find_tables().tables:
            for r in t.extract():
                yield pno, [re.sub(r"\s+", " ", x or "").strip() for x in r]


def read_slt():
    """Salatiga: No | Uraian | Spesifikasi | Satuan | Harga; judul kelompok berupa satu sel."""
    out, group = [], ""
    for pno, c in read_tables("Perwal-Salatiga-18*.pdf", 7, 46):
        price = c[-1].replace(".", "")
        if len(c) == 5 and price.isdigit() and c[3]:
            same = squash(c[1]) in squash(c[2])
            cat = "lain" if re.match(r"SISTEM (TATA|CCTV|DATA|MATV|TELEPON)|ALAT CADANGAN", group) else "bahan"
            out.append([cat, c[2] if same else (c[1] + " " + c[2]).strip(), c[3], int(price), pno, group.capitalize()])
        elif c[0] != "NO" and re.fullmatch(r"(0 )?[A-Z][A-Z /(),]+", " ".join(x for x in c if x)):
            group = " ".join(x for x in c if x).removeprefix("0 ")
            if group == "ALAT TULIS KANTOR":
                break
    return out


def read_ntb():
    """LPSE NTB: Kelompok | Nama barang | Satuan | Harga, bagian BAHAN BANGUNAN."""
    out, on = [], False
    for pno, c in read_tables("LPSE-Prov-NTB*.pdf", 146, 172):
        head, price = " ".join(c), c[-2].replace(".", "")
        on = "BAHAN BANGUNAN" in head or on and "ALAT MUSIK" not in head
        if on and len(c) == 6 and price.isdigit() and c[2] != "3":
            out.append(["bahan", c[2], c[3], int(price), pno, c[1]])
    return out


def read_toko():
    """Harga merek dari toko online; berkasnya boleh diubah atau ditambah di Excel."""
    path = os.path.join(HERE, "harga_toko.csv")
    if not os.path.exists(path):
        return []
    with open(path, encoding="utf-8-sig", newline="") as f:
        lines = f.read().splitlines()
    return [r for r in csv.DictReader(lines, delimiter=";" if ";" in lines[0] else ",")
            if re.sub(r"\D", "", r["harga"]) and not r.get("untuk")]


def read_toko_pembanding():
    """Baris harga_toko.csv yang kolom 'untuk'-nya terisi: harga per toko untuk barang yang sudah ada di daftar harga
    (beberapa nama dipisah '|'). Hanya jadi pembanding, tidak tampil sebagai baris sendiri."""
    path = os.path.join(HERE, "harga_toko.csv")
    if not os.path.exists(path):
        return []
    with open(path, encoding="utf-8-sig", newline="") as f:
        lines = f.read().splitlines()
    out = []
    for r in csv.DictReader(lines, delimiter=";" if ";" in lines[0] else ","):
        toko = []
        for i in "123":
            harga = re.sub(r"\D", "", r.get("harga" + i) or "")
            if r.get("toko" + i) and harga:
                link = r.get("tautan" + i) or ""
                toko.append([r["toko" + i].strip(), r.get("ket" + i) or "", int(harga),
                             link if link.startswith("https://") else "", r.get("tanggal" + i) or ""])
        out += [{"untuk": u.strip(), "satuan": r["satuan"], "toko": toko}
                for u in (r.get("untuk") or "").split("|") if u.strip() and toko]
    return out


def load_ssh():
    cache, data = os.path.join(DIR, "harga_ssh.json"), {}
    if os.path.exists(cache):
        with open(cache, encoding="utf-8") as f:
            data = json.load(f)
    readers = {**{k: (lambda k=k: read_ssh(k)) for k in SSH}, "SLT": read_slt, "NTB": read_ntb}
    if all(k in data for k in readers):
        return data
    data.update({k: f() for k, f in readers.items() if k not in data})
    with open(cache, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False)
    return data


# ------------------------------------------------------------ penyeragaman nama
STOP = set("dan aksesoris accessories aksesories akesoris material bantu uk ukuran dia diameter d dn tebal t tbl bahan "
           "sewa termasuk lengkap dengan untuk atau setara per jenis tipe type x cm mm m inch in pemasangan kap kapasitas "
           "sd s meter bersih".split())
SYN = {"plafond": "plafon", "gipsum": "gypsum", "gypsumboard": "gypsum", "aluminium": "alumunium",
       "allumunium": "alumunium", "alluminium": "alumunium", "keran": "kran", "lastdop": "lasdop",
       "galvanized": "galvanis", "urug": "uruk", "ampelas": "amplas", "truk": "truck", "fibreglass": "fiberglass",
       "fibbreglass": "fiberglass", "cassete": "cassette", "ltr": "liter", "klas": "kelas", "menie": "meni",
       "homogenous": "homogeneous", "polish": "polished", "unpolish": "unpolished", "geotekstil": "geotextile",
       "geotextil": "geotextile", "tripod": "tripot", "leader": "ladder", "vibrator": "vibratory", "nako": "naco",
       "smoot": "smooth", "trus": "truss", "cooper": "copper", "lampis": "lapis", "angkur": "angker",
       "dinabolt": "dynabolt", "fondasi": "pondasi", "pelitur": "politur", "kloset": "closet", "sealent": "sealant",
       "bjtp": "polos", "bjts": "sirip", "aggregat": "agregat", "agg": "agregat", "skrup": "sekrup",
       "ceilling": "ceiling"}
# kata yang boleh berbeda pada tingkat "padanan"
LOOSE = set("kabel plafon panel trc tru uruk portland pc sp automatic ihb ohb screw natu natural gelombang semi "
            "addressable alat servis dust proof lcc biji crop cover dilengkapi feeder hexagonal dari l aw siap instan "
            "caustic soda atap dinding balk main mesin peralatan besi".split())
UNITS = {"bh": "buah", "pcs": "buah", "unit": "buah", "set": "buah", "polybag": "buah", "pohon": "buah",
         "lbr": "lembar", "btg": "batang", "m'": "m", "m1": "m", "m’": "m", "meter": "m", "m¹": "m", "m²": "m2",
         "m³": "m3", "ltr": "liter", "lot": "ls", "gulung": "roll", "rol": "roll", "pasang": "ps",
         "unit hari": "hari", "unit/hari": "hari", "unit / hari": "hari", "hari / unit": "hari",
         "unit / jam": "jam", "buah hari": "hari", "orang / hari": "oh", "orang / jam": "oj"}


def unit(u):
    u = u.lower().strip()
    return UNITS.get(u, u)


def norm(s):
    s = re.sub(r"^[a-c][.)]? (?=\w{3})", "", s.strip(), flags=re.I).lower()
    for a, b in (("½", "1/2"), ("¾", "3/4"), ("⅝", "5/8"), ("²", "2"), ("³", "3"), ("¹", "1")):
        s = s.replace(a, b)
    s = re.sub(r"(\d)\s*-\s*(\d)/(\d)", r"\1+\2/\3", s)
    s = re.sub(r"(\d)\s+(\d)/(\d)", r"\1+\2/\3", s)
    s = re.sub(r"(\d)\.(\d{3})(?!\d)", r"\1\2", s)
    s = re.sub(r"(\d),(\d)", r"\1.\2", s)
    s = re.sub(r"[ø∅φ]", " dia ", s)
    s = re.sub(r"\*+\)?", "", s)
    s = re.sub(r"(?<=\d)\s*(mm2|mm3|m2|m3|mm|cm|kg|watt|w|kva|va|kw|hp|btuh|btu/h|btu|ton|liter|inch|t|m|l|a|pk|p|v)\b",
               r" \1 ", s)
    plain = re.sub(r"\b(mm2|mm3|m2|m3|co2)\b", "", s)
    nums = [str(float(n)) if re.fullmatch(r"[\d.]+", n) else n
            for n in re.findall(r"\d+(?:\.\d+)?(?:\+\d/\d|/\d+)?", plain)]
    words = (SYN.get(x, x) for x in re.findall(r"[a-z]+", re.sub(r"\b(mm2|mm3|m2|m3)\b", "", s)))
    return frozenset(w for w in words if w not in STOP), tuple(sorted(nums))


def squash(s):
    return re.sub(r"\s+", "", s.lower())


# harga Perbup yang jelas bukan untuk satuan yang tertulis: lebih baik kosong
TOLAK = re.compile(r"bjls \d+|utp cat 6 \+", re.I)
SKIP = ("1.1.12.01.03.0001", "1.1.12.01.04", "1.1.12.01.07", "1.3.02.07")


def hspk_src(e):
    return "H26" if e.get("ed") == "2026" else "P33"


class Harga:
    def __init__(self, hspk, order=ORDER):
        """hspk: analisis HSPK, yang edisinya didahulukan lebih dulu dalam daftar; order: urutan sumber harga."""
        self.order = order
        self.exact = collections.defaultdict(list)
        self.by_num = collections.defaultdict(list)
        self.raw = collections.defaultdict(list)
        self.hspk = {}
        for e in hspk:
            self.hspk.setdefault(e["code"], e)
        self.labor = {}
        for e in hspk:
            src = hspk_src(e)
            for r in e["rows"]:
                if r["t"] == "item" and r["h"]:
                    if r["kode"].startswith("L."):
                        u = "oj" if unit(r["s"]) in ("jam", "oj") else unit(r["s"])
                        self.labor.setdefault((r["kode"][:4], u), (r["h"], e["page"], src))
                    self.add(r["u"], r["s"], r["h"], src, e["page"])
        for key, rows in load_ssh().items():
            if key not in order:
                continue
            for code, name, u, price, page, _ in rows:
                if code.startswith(("bahan", "lain", "1.1.12.01", "1.1.12.02", "1.3.02", "8.1.02.02")) and not code.startswith(SKIP):
                    self.add(name, u, price, key, page)
        self.manual = self.read_manual(os.path.join(HERE, "harga_manual.csv"))

    @staticmethod
    def read_manual(path):
        if not os.path.exists(path):
            return {}
        with open(path, encoding="utf-8-sig", newline="") as f:
            lines = f.read().splitlines()
        out = {}
        for r in csv.DictReader(lines, delimiter=";" if ";" in lines[0] else ","):
            price = re.sub(r"[^\d,]", "", r.get("harga") or "").replace(",", ".")
            if price:
                out[r["uraian"].strip().lower(), unit(r["satuan"])] = (float(price), r.get("sumber") or "")
        return out

    def learn(self, entries):
        """Pekerjaan berkode sama ada di SE dan Perbup 33: barang dengan koefisien dan satuan sama adalah barang
        yang sama, jadi harga pilihan Perbup yang dipakai. Angka ukurannya tidak boleh bertentangan, dan hanya
        nama yang cukup mirip yang diberlakukan ke AHSP lain."""
        def alike(a, b):
            (wa, na), (wb, nb) = norm(a), norm(b)
            return 0 if na and nb and na != nb else len(wa & wb) / max(1, len(wa | wb))
        self.local = {}
        seen = collections.defaultdict(list)
        for e in entries:
            h = self.hspk.get(e["code"])
            if e["src"] != "AHSP" or not h:
                continue
            for r in e["rows"]:
                if r["t"] != "item" or r["kode"].startswith("L."):
                    continue
                same = [x for x in h["rows"] if x["t"] == "item" and x["h"] and x["kn"] == r["kn"]
                        and unit(x["s"]) == unit(r["s"]) and alike(x["u"], r["u"])]
                if len(same) == 1:
                    got = (same[0]["h"], same[0]["u"], h["page"], hspk_src(h))
                    self.local[e["code"], squash(r["u"])] = got
                    if alike(got[1], r["u"]) >= 0.5:
                        seen[squash(r["u"]), unit(r["s"])].append(got)
        self.learned = {k: v[0] for k, v in seen.items() if len({x[0] for x in v}) == 1}

    def add(self, name, u, price, src, page):
        w, n = norm(name)
        it = {"n": name, "u": u, "h": price, "src": src, "page": page, "w": w}
        self.exact[w, n, unit(u)].append(it)
        self.by_num[n, unit(u)].append(it)
        self.raw[squash(name), unit(u)].append(it)

    def pick(self, items):
        return min(items, key=lambda i: (self.order.index(i["src"]), i["h"])) if items else None

    def suspicious(self, it):
        """Bandingkan dengan Karawang; beda lebih dari 5 kali lipat patut dicurigai."""
        if it["src"] not in ("P32", "P33"):  # pembanding Karawang hanya untuk harga TA 2027
            return ""
        w, n = norm(it["n"])
        other = [x["h"] for x in self.exact.get((w, n, unit(it["u"])), []) if x["src"] == "KRW"]
        if other and all(not 0.2 <= it["h"] / o <= 5 for o in other):
            return f"harga Bandung jauh berbeda dari Karawang (Rp {other[0]:,})".replace(",", ".")
        return ""

    def result(self, it, q, factor=1, note=""):
        sus = self.suspicious(it) if factor == 1 else ""
        return {"h": round(it["h"] * factor, 2), "q": q if it["src"] in LOKAL else 3, "src": it["src"],
                "page": it["page"], "n": it["n"], "note": "; ".join(x for x in (note, sus) if x), "sus": bool(sus)}

    def padanan(self, name, u, table=None):
        """Padanan yang diperiksa manual (harga_padanan.py). Nama sumber boleh diawali kode sumber ("KRW:")
        agar hanya diambil dari sumber itu, atau "~" bila cukup awal namanya yang sama (nama terpotong di PDF)."""
        for pat, pu, target, tu, factor, note in (PADANAN if table is None else table):
            m = re.search(pat, name, re.I)
            if not m or (pu and unit(pu) != u):
                continue
            if target[0] == "#":
                e = self.hspk[target[1:]]
                return {"h": e["price"], "q": 2, "src": hspk_src(e), "page": e["page"], "n": "HSPK " + e["code"],
                        "note": note, "sus": False}
            target = m.expand(target) if "\\" in target else target
            only = target.split(":", 1)[0] if re.match(r"^[A-Z0-9]{2,3}:", target) else ""
            target = target[len(only) + 1:] if only else target
            if target[0] == "~":
                key = squash(target[1:])
                items = [i for (n, uu), v in self.raw.items() if uu == unit(tu) and n.startswith(key) for i in v]
            else:
                items = self.raw.get((squash(target), unit(tu)), [])
            it = self.pick([i for i in items if not only or i["src"] == only])
            if it:
                return self.result(it, 2, factor, note)
        return None

    def seri(self, name, u):
        """Harga dari seri ukuran (SERI) atau tabel resmi (TETAP); lihat harga_padanan.py."""
        for pat, pu, price, src, page, note in TETAP:
            if re.search(pat, name, re.I) and unit(pu) == u:
                return {"h": price, "q": 2, "src": src, "page": page, "n": name, "note": note, "sus": False}
        size = lambda s: float(s.replace(".", "") if re.fullmatch(r"\d{1,3}(\.\d{3})+", s) else s.replace(",", "."))
        for pat, pu, src, spat, su in SERI:
            m = re.search(pat, name, re.I)
            if not m or unit(pu) != u:
                continue
            x = size(m.group(1))
            pts = {}
            for code, sname, s_u, price, page, _ in load_ssh().get(src, []):
                mm = re.search(spat, sname, re.I)
                if mm and unit(s_u) == unit(su):
                    pts.setdefault(size(mm.group(1)), (price, page, sname))
            if x in pts:
                p, page, sname = pts[x]
                return {"h": p, "q": 2, "src": src, "page": page, "n": sname, "note": "ukuran sama", "sus": False}
            lo = max((k for k in pts if k < x), default=None)
            hi = min((k for k in pts if k > x), default=None)
            if lo is None or hi is None:
                return None  # di luar rentang seri: tidak ditebak
            (p0, pg0, n0), (p1, pg1, n1) = pts[lo], pts[hi]
            h = round(p0 + (p1 - p0) * (x - lo) / (hi - lo), -2)
            fmt = lambda v: f"{v:g}".replace(".", ",")
            rp = lambda v: f"Rp {v:,.0f}".replace(",", ".")
            return {"h": h, "q": 2, "src": src, "page": pg0, "n": f"interpolasi {n0} / {n1}",
                    "note": f"interpolasi linier antara ukuran {fmt(lo)} ({rp(p0)}) dan {fmt(hi)} ({rp(p1)})",
                    "sus": False}
        return None

    def find(self, row, sec, code=""):
        name, u = re.sub(r"\s+", " ", row["u"].strip()), unit(row["s"])
        got = self.manual.get((name.lower(), u))
        if got:
            return {"h": got[0], "q": 1, "src": "M", "page": None, "n": name, "note": got[1], "sus": False}

        if sec == "A" and u in ("oh", "oj"):
            low = name.lower()
            lcode = ("L.04" if low.startswith("mandor") else "L.03" if re.match(r"kepala ?tukang", low) else
                     "L.01" if low == "pekerja" else "L.02" if low.startswith("tukang") else "")
            if (lcode, u) not in self.labor:
                return self.padanan(name, u, PADANAN_CEK) or self.seri(name, u)
            price, page, lsrc = self.labor[lcode, u]
            # SE: upah tenaga tanam = 125% tenaga biasa (lihat Catatan di bawah tabelnya)
            factor = 1.25 if "tanam" in low and lcode in ("L.02", "L.03") else 1
            return {"h": round(price * factor, 2), "q": 1, "src": lsrc, "page": page, "n": f"upah {lcode}",
                    "note": "125% upah biasa, sesuai catatan SE DJBK" if factor > 1 else "", "sus": False}

        got = self.local.get((code, squash(name))) or self.learned.get((squash(name), u))
        if got:
            price, label, page, gsrc = got
            return {"h": price, "q": 1 if norm(label) == norm(name) else 2, "src": gsrc, "page": page, "n": label,
                    "note": "", "sus": False}
        if TOLAK.search(name):
            return self.padanan(name, u, PADANAN_CEK) or self.seri(name, u)
        got = self.padanan(name, u)
        if got:
            return got

        w, n = norm(name)
        it = self.pick(self.exact.get((w, n, u)))
        if it and it["src"] in LOKAL:
            return self.result(it, 1)
        near = [(len(w & i["w"]) / len(w | i["w"]), i) for i in self.by_num.get((n, u), [])
                if i["src"] in LOKAL and w and i["w"] and (w ^ i["w"]) <= LOOSE]
        near = [x for x in near if x[0] >= 0.5]
        if near:
            top = max(x[0] for x in near)
            return self.result(self.pick([i for s, i in near if s == top]), 2)
        if it and it["src"] in ("KRW", "SLT", "NTB"):
            return self.result(it, 3)
        return self.padanan(name, u, PADANAN_CEK) or self.seri(name, u)


def apply_prices(entries):
    """Isi harga, jumlah, dan total semua analisis AHSP. Mengembalikan komponen yang belum ada harganya."""
    h27 = [e for e in entries if e["src"] == "HSPK" and e.get("ed", "2027") == "2027"]
    h26 = [e for e in entries if e["src"] == "HSPK" and e.get("ed") == "2026"]
    db = Harga(h27)
    db.learn([e for e in entries if e.get("ed", "2027") == "2027"])
    db26 = Harga(h26 + h27, ORDER_2026)
    db26.learn([e for e in entries if e.get("ed") == "2026"])
    missing, stat = collections.Counter(), collections.Counter()
    for e in entries:
        if e["src"] != "AHSP":
            continue
        sec, part, total, lack = "", 0, 0, 0
        for r in e["rows"]:
            if r["t"] == "head":
                sec = r["no"] if r["no"] in ("A", "B", "C") else sec
            elif r["t"] == "item":
                got = (db26 if e.get("ed") == "2026" else db).find(r, sec, e["code"])
                if not got:
                    lack += 1
                    if e.get("ed", "2027") == "2027":  # daftar komponen kosong hanya untuk edisi terbaru
                        missing[r["u"], r["s"]] += 1
                    stat["kosong"] += 1
                    continue
                r["h"], r["q"] = got["h"], got["q"]
                r["p"] = {"s": got["src"], "hal": got["page"], "n": got["n"], "c": got["note"], "x": int(got["sus"])}
                r["j"] = round((r["kn"] or 0) * r["h"], 2)
                part += r["j"]
                stat[f"{got['src']}/{got['q']}"] += 1
            else:
                low = r["u"].lower()
                if re.search(r"harga\s+satuan\s+pekerjaan", low):
                    r["j"] = None if lack else round(total * (1 + BUK))
                elif "biaya umum" in low:
                    r["pct"], r["j"] = "15%", round(total * BUK, 2)
                elif re.search(r"\(a\s*\+\s*b", low):
                    r["j"] = round(total, 2)
                else:
                    r["j"], part, total = round(part, 2), 0, total + part
        e["price"] = None if lack or not total else round(total * (1 + BUK))
        if not any(re.search(r"harga\s+satuan\s+pekerjaan", r["u"], re.I) for r in e["rows"] if r["t"] == "sum"):
            e["rows"].append({"t": "sum", "no": "F", "u": "Harga Satuan Pekerjaan (D+E)", "pct": "", "j": e["price"]})
        e["lack"] = lack
        if lack:
            e["warn"].append(f"{lack} komponen belum ada harganya. Jumlah di bawah belum lengkap dan harga satuan (F) "
                             "tidak dihitung.")
        if any(r.get("p", {}).get("x") for r in e["rows"]):
            e["warn"].append("Ada harga Perbup yang nilainya janggal; lihat keterangan sumber pada barisnya.")
    return missing, stat, db


# bahan dari sumber luar yang jenisnya tidak ada di Perbup Bandung, jadi langsung ditampilkan
TAMBAHAN = re.compile(r"alderon|twinwall|plafond? u?pvc|shund|\bacp\b|conwood|\bwpc\b|polycarb|epoxy coating|"
                      r"^pintu upvc|rangka jendela upvc|spandek pasir|ondul|onduvil", re.I)


# ------------------------------------------------------------ daftar harga untuk pencarian
# awalan kode barang -> kategori; yang paling panjang menang, "" = tidak ikut (obat, makanan, honor kegiatan, dsb.)
KATEGORI = {
    "1.1.12.01.01": "bahan", "1.1.12.01.01.0011": "", "1.1.12.01.01.0012": "", "1.1.12.01.03.0008": "bahan",
    "1.1.12.02": "bahan", "1.3.02.18": "bahan",
    "1.3.02.01": "beli", "1.3.02.03": "beli", "1.3.02.04": "beli", "1.3.02.15": "beli",
    "1.1.12.01.02": "lain", "1.1.12.01.02.0003": "", "1.1.12.01.03": "lain", "1.3.02.02": "lain", "1.3.02.05": "lain",
    "1.3.02.06": "lain", "1.3.02.10": "lain",
    "8.1.02.02.04.00": "sewa", "8.1.02.02.04.0035": "", "8.1.02.02.04.0036": "", "8.1.02.02.04.0102": "sewa",
    "8.1.02.02.04.0103": "sewa", "8.1.02.02.04.0104": "sewa", "8.1.02.02.04.0354": "sewa",
    "8.1.02.02.01.0016": "upah", "8.1.02.02.01.0029": "upah", "8.1.02.02.01.0033": "upah", "8.1.02.02.01.0035": "upah",
}


def kategori(code, name):
    if code in ("bahan", "lain"):
        return code
    if code == "8.1.02.02.01.0016" and name.startswith("Driver Hammer"):
        return "sewa"  # alat pancang, di Perbup tercatat di kelompok tenaga
    return next((KATEGORI[code[:n]] for n in range(len(code), 0, -1) if code[:n] in KATEGORI), "")


def price_list(db):
    """[kategori, nama, kelompok, satuan, harga, sumber, halaman, catatan, keterangan, tautan, tambahan]; tanpa baris
    kembar. tambahan = 1: jenis bahan yang tidak ada di Perbup Bandung."""
    out, seen = [], set()

    def put(cat, name, group, u, price, src, page):
        name, u = re.sub(r"\s+", " ", re.sub(r"^\s*\*+\)", "", html.unescape(name))).strip(), re.sub(r"\s+", " ", u).strip()
        if u.startswith("/") and name.endswith(" Orang"):  # kolom satuan terpotong di PDF: "Orang / Bulan"
            name, u = name[:-6], "Orang " + u
        # satuan HSPK ditulis lain ("OH" = "Orang / Hari"), jadi kembarannya dikenali dari nama dan harga
        same = squash(name).replace(",", ".")
        keys = {(same, price, "Bandung")} if src == "P33" else {(same, price, src, unit(u))}
        if keys & seen:
            return
        seen.update(keys | ({(same, price, "Bandung")} if src == "P32" else set()))
        it = {"n": name, "u": u, "h": price, "src": src}
        out.append([cat, name, group, u, price, src, page, db.suspicious(it), "", "",
                    int(src in ("SLT", "NTB", "KRW", "BMS") and bool(TAMBAHAN.search(name)))])

    ssh = load_ssh()
    for key in ("P32", "P326", "KRW", "SLT", "NTB", "BMS"):
        for code, name, u, price, page, group in ssh[key]:
            cat = kategori(code, name)
            if cat:
                put(cat, name, group, u, price, key, page)
    for e in db.hspk.values():
        sec = ""
        for r in e["rows"]:
            if r["t"] == "head":
                sec = r["u"].lower()
            elif r["t"] == "item" and r["h"] and r["s"] and r["s"] != "%":
                tool = "sewa" if unit(r["s"]) in ("jam", "hari") else "beli"
                cat = "upah" if r["kode"].startswith("L.") else tool if "peralatan" in sec else "bahan"
                put(cat, r["u"], "", r["s"], r["h"], "P33", e["page"])
    rp = lambda x: "Rp " + f"{int(re.sub(chr(92) + 'D', '', x)):,}".replace(",", ".")
    for r in read_toko():
        info = r["sumber"] + (", nilai tengah " + r["jumlah_penawaran"] + " penawaran" if r["jumlah_penawaran"] else "")
        if r["terendah"] and r["tertinggi"] and r["terendah"] != r["tertinggi"]:
            info += f" ({rp(r['terendah'])} \u2013 {rp(r['tertinggi'])})"
        out.append(["bahan", r["nama"], r["kelompok"], r["satuan"], int(re.sub(r"\D", "", r["harga"])), "TKO", None, "",
                    info + (", dicek " + r["tanggal"] if r["tanggal"] else ""), r["tautan"], 1])
    return out


def write_missing(missing, path):
    with open(path, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(["uraian", "satuan", "harga", "sumber", "dipakai_di_berapa_analisis"])
        for (u, s), n in sorted(missing.items(), key=lambda x: (-x[1], x[0])):
            w.writerow([u, s, "", "", n])
