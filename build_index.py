"""
Membangun indeks pencarian AHSP / HSPK (data.js) dari dua PDF di folder induk.

    python -m pip install pymupdf
    python build_index.py              # baca PDF (belasan menit), lalu tulis data.js
    python build_index.py --cache      # pakai lagi hasil baca PDF sebelumnya

Tabel dibaca dari garis tabelnya, jadi koefisien dan harga tetap di baris yang benar.
Untuk HSPK setiap analisis diuji: koef x harga = jumlah, dan A+B+C+BUK = F.
Yang tidak cocok diberi catatan ("warn") dan ditampilkan di halaman pencarian.
AHSP dari SE DJBK tidak memuat harga; harganya diisi oleh harga.py.
"""
import argparse
import collections
import glob
import json
import os
import pickle
import re
import sys
from multiprocessing import Pool

import asb
import harga
import harga_daerah
import pembanding
import tkdn

HERE = os.path.dirname(os.path.abspath(__file__))
SOURCES = [
    # kunci, jenis, edisi (tahun anggaran harga), pola nama file, label, regex awal, regex akhir (teks seluruh baris)
    ("AHSP", "AHSP", "2027", "Lampiran-VI-SE-DJBK*.pdf", "SE DJBK 47/2026 (AHSP)", None, None),
    ("HSPK", "HSPK", "2027", "PERBUP Nomor 33*.pdf", "Perbup 33/2026 (HSPK)",
     re.compile(r"^LAMPIRAN I$"), re.compile(r"^LAMPIRAN II\b(?!.*\d$)")),
    # edisi sebelumnya: AHSP SE DJBK 182/2025 dan HSPK TA 2026 (Perbup 327/2025 hanya memuat analisis yang diubah)
    ("AHSP25", "AHSP", "2026", "Lampiran-VI-AHSP-Bidang-Cipta-Karya-2025.pdf", "SE DJBK 182/2025 (AHSP)", None, None),
    ("HSPK26", "HSPK", "2026", "PERBUP Nomor 327*.pdf", "Perbup 327/2025 (HSPK TA 2026)",
     re.compile(r"^LAMPIRAN I PERATURAN BUPATI"), re.compile(r"^LAMPIRAN II PERATURAN BUPATI")),
]
# ASB konstruksi (Lampiran II): kunci, edisi, pola file, label, halaman awal-akhir PDF, format angka Inggris
ASB = [
    ("ASB", "2027", "PERBUP Nomor 33*.pdf", "Perbup 33/2026 (ASB)", 151, 317, False),
    ("ASB26", "2026", "PERBUP Nomor 327*.pdf", "Perbup 327/2025 (ASB TA 2026)", 96, 349, True),
]
EDISI = {"2027": "TA 2027 (SE 47/2026, Perbup 33/2026)", "2026": "TA 2026 (SE 182/2025, Perbup 327/2025)"}

# 3.5.2.1 | 2.2.1.1.1.a | 11.105 | 1,1 ; bukan "2.5 meter" atau "1.000 USGPM"
CODE_RE = re.compile(
    r"^((?:\d{1,2}(?:\.\d{1,2}){2,6}(?:\.?[a-z](?=\s))?)"
    r"|(?:\d{1,2}[.,]\d{1,2}(?=\s+[A-Z(]|$))"
    r"|(?:1[1-3]\.\d{1,3}(?=\s|$))"
    r"|(?:11(?=\s+Analisa :)))\.?(?:\s+(.*))?$")
TEXT_HEADER_RE = re.compile(r"^no\.?\s+uraian\s+kode\s+satuan\s+koef", re.I)
TEXT_ITEM_RE = re.compile(
    r"^(.+?)\s+([LME]\.[\d.]+)\s+(\S+)\s+([\d.,]+)\s+(?:Rp\s*)?([\d.,]+)\s+(?:Rp\s*)?([\d.,]+)$")
FOOTER_RE = re.compile(r"^-\s*\d+\s*-$")
UNITS = (r"(m['’¹²³123]?|buah|bh|unit|set|kg|ton|titik|ttk|btg|batang|lembar|lbr|zak|ls|kali|hari|jam|pohon|"
         r"tunggul|ha|polybag|liter|paket|rumah|panel|joint|sambungan)(?![\w.])")
UNIT_RE = re.compile(r"\b(?:1|per)[\s-]*" + UNITS, re.I)
UNIT_TAIL_RE = re.compile(r"/\s*" + UNITS, re.I)
F_RE = re.compile(r"harga\s+satuan\s+pekerjaan", re.I)
NUM_RE = re.compile(r"^-?\d[\d.,]*$")


# ---------------------------------------------------------------- baca PDF
def area(b):
    return max(0, b[2] - b[0]) * max(0, b[3] - b[1])


def overlap(a, b):
    return area((max(a[0], b[0]), max(a[1], b[1]), min(a[2], b[2]), min(a[3], b[3])))


def read_pages(job):
    """Per halaman: daftar (y, x, jenis, isi); jenis 'L' = baris teks, 'R' = baris tabel."""
    import pymupdf
    path, pages = job
    doc, out = pymupdf.open(path), []
    for p in pages:
        page = doc[p]
        events, boxes = [], []
        if len(page.get_drawings()) > 5:
            found = []
            for t in page.find_tables().tables:
                cells = t.extract()
                # seluruh analisis menyatu dalam satu sel: abaikan tabelnya, baca sebagai baris teks
                if not any(re.search(r"uraian\s+kode\s+satuan", c or "", re.I) for r in cells for c in r):
                    found.append((t, cells))
            found.sort(key=lambda f: -area(f[0].bbox))
            for t, cells in found:
                if any(overlap(t.bbox, b) > 0.6 * area(t.bbox) for b in boxes):
                    continue  # tabel yang sama terdeteksi dua kali
                boxes.append(t.bbox)
                for row, cells in zip(t.rows, cells):
                    events.append(((row.bbox[1] + row.bbox[3]) / 2, t.bbox[0], "R", cells))
        rows = []
        for w in sorted(page.get_text("words"), key=lambda w: (w[1] + w[3], w[0])):
            cx, cy = (w[0] + w[2]) / 2, (w[1] + w[3]) / 2
            if any(b[0] - 2 <= cx <= b[2] + 2 and b[1] - 1 <= cy <= b[3] + 1 for b in boxes):
                continue
            if rows and abs(rows[-1][0] - cy) < 4:
                rows[-1][1].append(w)
            else:
                rows.append((cy, [w]))
        for cy, ws in rows:
            ws.sort(key=lambda w: w[0])
            text = " ".join(w[4] for w in ws)
            # kode di luar tabel harus mendahului judul yang ada di dalam tabel pada baris yang sama
            events.append((cy - 6 if CODE_RE.match(text) and len(ws) == 1 else cy, ws[0][0], "L", text))
        events.sort(key=lambda e: e[:2])
        out.append((p + 1, events))
    return out


def load(path, cache, use_cache):
    if use_cache and os.path.exists(cache):
        with open(cache, "rb") as f:
            return pickle.load(f)
    import pymupdf
    n = len(pymupdf.open(path))
    jobs = [(path, range(i, min(i + 8, n))) for i in range(0, n, 8)]
    pages = []
    with Pool(max(1, (os.cpu_count() or 2) - 1)) as pool:
        for part in pool.imap(read_pages, jobs):
            pages += part
            print(f"\r  {len(pages)}/{n} halaman", end="", flush=True)
    print()
    with open(cache, "wb") as f:
        pickle.dump(pages, f)
    return pages


# ---------------------------------------------------------------- bantu
def clean(s):
    return re.sub(r"\s+", " ", s or "").strip()


NUM_STYLE = {"us": False}  # diatur per dokumen di parse()
US_FORMAT = {"HSPK26"}


def number(s, coef=False):
    """'Rp 13.300,00' -> 13300.0 ; '0,1000' -> 0.1 ; selain angka -> None"""
    s = re.sub(r"(?i)rp\.?", "", s or "").replace(" ", "")
    if not NUM_RE.match(s):
        return None
    if NUM_STYLE["us"]:
        s = s.replace(",", "")  # format Inggris: 736,075.00 ; 26.406 (Perbup 327/2025)
    elif "," in s:
        s = s.replace(".", "").replace(",", ".")
    elif s.count(".") > 1 or re.fullmatch(r"[1-9]\d{0,2}\.\d{3}", s):
        s = s.replace(".", "")  # titik pemisah ribuan
    try:
        return float(s)
    except ValueError:
        return None


def header_columns(cells):
    """Peta kolom logis -> (awal, akhir), atau None jika bukan baris judul tabel analisis."""
    low = [clean(c).lower() for c in cells]
    pos = {}
    for i, c in enumerate(low):
        if c.startswith("uraian"):
            pos.setdefault("uraian", i)
        elif c == "kode":
            pos.setdefault("kode", i)
        elif c in ("satuan", "sat", "sat."):
            pos.setdefault("satuan", i)
        elif c.startswith(("koef", "kuantitas", "perkiraan kuantitas")):
            pos.setdefault("koef", i)
        elif c.startswith("harga"):
            pos.setdefault("harga", i)
        elif c.startswith("jumlah"):
            pos.setdefault("jumlah", i)
    if not {"uraian", "kode", "satuan", "koef"} <= set(pos):
        return None
    starts = sorted((i, k) for k, i in pos.items() if k != "uraian")
    cols = {"kiri": (0, starts[0][0])}
    for n, (i, k) in enumerate(starts):
        cols[k] = (i, starts[n + 1][0] if n + 1 < len(starts) else len(cells))
    return cols


# ---------------------------------------------------------------- susun entri
SUBHEAD_RE = re.compile(r"^(steger|media tanam|pupuk|alat bantu|.*:$)", re.I)
TEXT_COLS = {"kiri": (0, 2), "kode": (2, 3), "satuan": (3, 4), "koef": (4, 5), "harga": (5, 6), "jumlah": (6, 7)}


class Parser:
    def __init__(self, key, label, kind=None, ed="2027"):
        self.key, self.label, self.kind, self.ed = key, label, kind or key, ed
        self.entries, self.cur, self.cols = [], None, None
        self.code, self.title = "", []
        self.seen = collections.Counter()
        self.last, self.last_y = None, None
        self.note_page, self.prefix = None, ""
        self.text_mode = False
        self.parent = {}

    def line(self, s, page, y=None):
        s = clean(s)
        near = y is not None and self.last == (page, "judul") and abs(y - self.last_y) < 8
        self.last, self.last_y = (page, "judul") if y is not None else None, y
        if not s or FOOTER_RE.match(s):
            return
        if TEXT_HEADER_RE.match(s):
            self.start(TEXT_COLS, page)
            self.text_mode = True
            return
        if self.cur and self.text_mode:
            self.text_row(s, page)
            return
        m = CODE_RE.match(s)
        if m:
            # kode bisa berada di tengah judul dua baris: pertahankan baris pertamanya
            self.code, self.title = m.group(1).replace(",", "."), self.title[-1:] if near else []
            self.last = (page, "kode")
            self.parent[self.code] = clean(m.group(2))
            s = clean(m.group(2))
        elif re.match(r"^\*+\)|^catatan", s, re.I):
            if self.entries and not self.cur:
                self.entries[-1]["notes"].append(s)
                self.note_page = page if self.kind == "AHSP" else None
            self.title = []
            return
        elif self.note_page == page and not self.cur:
            self.entries[-1]["notes"].append(s)  # lanjutan catatan sampai kode berikutnya
            return
        if m:
            self.note_page = None
        if s:
            self.title.append(s)

    def text_row(self, s, page):
        """Baris analisis yang hanya terbaca sebagai teks -> bentuk sel yang sama dengan tabel."""
        m = TEXT_ITEM_RE.match(s)
        head = re.match(r"^([A-F])\s+(.*?)(?:\s+(0,\d+))?(?:\s+(?:Rp\s*)?([\d.,]+|-))?$", s)
        total = re.match(r"^(jumlah .*?)\s+(?:Rp\s*)?([\d.,]+|-)$", s, re.I)
        if m:
            self.row(["", *m.groups()], page)
        elif head:
            no, name, pct, val = head.groups()
            self.row([no, name, "", "", pct or "", "", val or ""], page)
        elif total:
            self.row(["", total.group(1), "", "", "", "", total.group(2)], page)

    def start(self, cols, page):
        self.close()
        self.text_mode, self.prefix = False, ""
        title = clean(" ".join(self.title[-6:]))
        ref = re.search(r"\(\s*Lihat Per.*$", title)
        notes = [ref.group(0)] if ref else []
        title = title[:ref.start()].strip() if ref else title
        title = re.sub(r"\s+Rp\s*[\d.,]+$", "", title)
        self.cols = cols
        self.cur = {"code": self.code, "title": title, "page": page, "rows": [], "notes": notes}
        self.title = []

    def row(self, cells, page):
        cols = header_columns(cells)
        if cols:
            self.start(cols, page)
            return
        text = clean(" ".join(c for c in cells if c))
        if not text:
            return
        if not self.cur:
            self.line(text, page)
            return
        c = self.cols

        def get(k):
            a, b = c.get(k, (0, 0))
            return clean(" ".join(x for x in cells[a:b] if x))

        left = [clean(x) for x in cells[slice(*c["kiri"])] if clean(x)]
        no = ""
        if left and re.fullmatch(r"[A-G]|\d{1,2}", left[0].rstrip(".")):
            no = left.pop(0).rstrip(".")
        name = " ".join(left)
        if all(re.fullmatch(r"\(?\d\)?", clean(x)) for x in cells if clean(x)):
            return  # baris penomoran kolom (1) (2) (3) ...
        nums = [clean(x) for x in cells if number(x) is not None]
        low = name.lower() or text.lower()
        if re.match(r"(jumlah|total)\b", low) or no in ("D", "E", "F") or low.startswith("biaya umum"):
            label = name or re.sub(r"\s*(?:Rp\s*)?(?:[\d.,]+|-)$", "", text)
            pct = re.search(r"(\d+(?:,\d+)?)\s*%(?!\s*[-)\d])", " ".join(clean(x) for x in cells[c["kiri"][1]:] if x))
            if any(x["t"] == "sum" and x["u"] == label for x in self.cur["rows"]):
                return  # baris D/E/F terdeteksi dua kali
            self.cur["rows"].append({
                "t": "sum", "no": no, "u": label,
                "pct": pct.group(1) + "%" if pct else "15%" if no == "E" and "0,15" in nums else "",
                "j": number(nums[-1]) if nums and nums[-1] not in left else None})
            if F_RE.search(label):
                self.close()
            return
        item = {"t": "item", "no": no, "u": name, "kode": get("kode"), "s": get("satuan"),
                "k": get("koef"), "h": number(get("harga")), "j": number(get("jumlah"))}
        right = [clean(x) for x in cells[c["kiri"][1]:] if clean(x)]
        if not item["k"] and item["h"] is None and item["j"] is None and len(right) >= 2 \
                and number(right[-1]) is not None:  # kolom bergeser satu sel dari judulnya
            item["k"], item["s"] = right[-1], right[-2]
            item["kode"] = right[-3] if len(right) > 2 else ""
        if no in ("A", "B", "C") and not item["k"]:
            self.cur["rows"].append({"t": "head", "no": no, "u": name})
        elif name and not (item["kode"] or item["s"] or item["k"]):
            last = self.cur["rows"][-1] if self.cur["rows"] else None
            if not no and last and last["t"] == "item" and not SUBHEAD_RE.match(name):
                last["u"] += " " + name  # sambungan uraian
            elif not no and not SUBHEAD_RE.match(name):
                self.prefix = name + " "  # uraian dua baris, angkanya di baris berikut
            else:
                self.cur["rows"].append({"t": "head", "no": no, "u": name})
        elif name or item["k"]:
            m = re.match(r"^(\S+)\s+([LME]\.[\d.]+)$", item["kode"])
            if m:  # ujung uraian masuk ke kolom kode
                item["u"], item["kode"] = f"{name} {m.group(1)}", m.group(2)
            last = self.cur["rows"][-1] if self.cur["rows"] else {}
            two = last.get("k", "").split()
            if not item["k"] and len(two) == 2:  # dua koefisien menyatu di sel atasnya
                last["k"], item["k"] = two
            item["u"], self.prefix = self.prefix + item["u"], ""
            self.cur["rows"].append(item)

    def close(self):
        e, self.cur = self.cur, None
        if not e or not any(r["t"] == "item" for r in e["rows"]):
            return
        if not e["title"]:
            e["title"] = self.parent.get(e["code"], "")
        self.seen[e["code"]] += 1
        e["id"] = f"{self.key}-{e['code']}-{self.seen[e['code']]}"
        e["src"], e["src_label"], e["ed"], e["fk"] = self.kind, self.label, self.ed, self.key
        m = UNIT_RE.search(e["title"]) or UNIT_TAIL_RE.search(e["title"])
        e["unit"] = m.group(1).replace("m2", "m²").replace("m3", "m³").replace("m1", "m¹") if m else ""
        # nama kelompok induk, agar judul singkat pun tetap bisa dicari
        parts, group = e["code"].split("."), []
        for n in range(2, len(parts)):
            g = self.parent.get(".".join(parts[:n]))
            if g and g not in group:
                group.append(g)
        e["group"] = " › ".join(group)
        e["price"] = next((r["j"] for r in reversed(e["rows"])
                           if r["t"] == "sum" and F_RE.search(r["u"])), None)
        e["warn"] = check(e)
        self.entries.append(e)


def check(e):
    warn, total = [], 0
    for r in e["rows"]:
        if r["t"] == "item":
            r["kn"] = number(r["k"], coef=True)
            if re.fullmatch(r"0\d{2,}", r["k"] or ""):  # salah ketik di PDF: "0272" maksudnya 0,272
                r["kn"] = float("0." + r["k"][1:])
                warn.append(f"Koefisien '{r['u']}' tertulis '{r['k']}' di PDF; dibaca " + str(r["kn"]).replace(".", ","))
    if not any(r["t"] == "sum" and F_RE.search(r["u"]) for r in e["rows"]):
        warn.append("Baris F (Harga Satuan Pekerjaan) tidak tercantum di tabel PDF; ditambahkan di sini.")
    for r in e["rows"]:
        if r["t"] != "item":
            continue
        k = r["kn"]
        if r["k"] and k is None:
            warn.append(f"Koefisien '{r['u']}' tidak terbaca sebagai angka: {r['k']}")
        if None not in (k, r["h"], r["j"]):
            total += r["j"]
            # toleransi: koefisien di PDF dibulatkan 4 desimal
            if abs(k * r["h"] - r["j"]) > max(1, 0.00006 * r["h"], 0.001 * r["j"]):
                warn.append(f"Koef x harga tidak sama dengan jumlah di PDF: {r['u']}")
    if e["src"] == "HSPK":
        if e["price"] is None:
            warn.append("Harga satuan pekerjaan (F) tidak terbaca.")
        else:
            e_row = next((r["j"] for r in e["rows"] if r["t"] == "sum" and r["no"] == "E"), None) or 0
            if abs(total + e_row - e["price"]) > max(2, 0.001 * e["price"]):
                warn.append("Penjumlahan di PDF tidak cocok: komponen + BUK tidak sama dengan harga F. "
                            "Cek ke dokumen asli sebelum dipakai.")
    return warn


def parse(key, label, start_re, stop_re, pages, kind=None, ed="2027"):
    NUM_STYLE["us"] = key in US_FORMAT
    p, active = Parser(key, label, kind, ed), start_re is None
    for page, events in pages:
        for y, _, kind, val in events:
            text = clean(val) if kind == "L" else clean(" ".join(c for c in val if c))
            if not active:
                active = bool(start_re.match(text))
                continue
            if stop_re and stop_re.match(text):
                p.close()
                return p.entries
            if kind == "L":
                p.line(val, page, y)
            else:
                p.row(val, page)
    p.close()
    return p.entries


def tambahan(path):
    """Analisis yang tidak ada di kedua PDF (analisis_tambahan.json); harganya diisi seperti AHSP lain."""
    if not os.path.exists(path):
        return []
    with open(path, encoding="utf-8") as f:
        src = json.load(f)
    out = []
    for i, a in enumerate(src, 1):
        rows = []
        for no, nama in (("A", "Tenaga Kerja"), ("B", "Bahan"), ("C", "Peralatan")):
            rows.append({"t": "head", "no": no, "u": nama})
            rows += [{"t": "item", "no": str(n), "u": u, "kode": kode, "s": s, "k": k, "h": None, "j": None,
                      "kn": float(k.replace(".", "").replace(",", "."))} for n, (u, kode, s, k) in enumerate(a[no], 1)]
            rows.append({"t": "sum", "no": "", "u": "Jumlah Harga " + nama, "pct": "", "j": None})
        rows += [{"t": "sum", "no": no, "u": u, "pct": "", "j": None} for no, u in (
            ("D", "Jumlah Harga Tenaga Kerja, Bahan dan Peralatan (A+B+C)"), ("E", "Biaya Umum dan Keuntungan (10% - 15%) x D"),
            ("F", "Harga Satuan Pekerjaan (D+E)"))]
        out.append({"code": a["kode"], "title": a["uraian"], "page": None, "rows": rows, "notes": a.get("catatan", []),
                    "id": f"TAMBAHAN-{a['kode']}-{i}", "src": "AHSP", "src_label": a["sumber"], "unit": a["satuan"],
                    "group": a["kelompok"], "price": None, "warn": [a["peringatan"]] if a.get("peringatan") else [], "ext": 1})
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=os.path.dirname(HERE), help="folder berisi kedua PDF")
    ap.add_argument("--out", default=os.path.join(HERE, "data.js"))
    ap.add_argument("--cache", action="store_true", help="pakai hasil baca PDF sebelumnya")
    ap.add_argument("--cache-dir", default=os.path.join(HERE, ".cache"))
    args = ap.parse_args()
    os.makedirs(args.cache_dir, exist_ok=True)

    data, files = [], {}
    for key, kind, ed, pattern, label, start_re, stop_re in SOURCES:
        found = glob.glob(os.path.join(args.root, pattern))
        if not found:
            sys.exit(f"PDF tidak ditemukan: {pattern} di {args.root}")
        print(label)
        files[key] = os.path.basename(found[0])
        pages = load(found[0], os.path.join(args.cache_dir, key + ".pkl"), args.cache)
        ents = parse(key, label, start_re, stop_re, pages, kind, ed)
        print(f"  {len(ents)} analisis, {sum(bool(e['warn']) for e in ents)} dengan catatan")
        data += ents

    for fk, ed, pattern, label, first, last, us in ASB:
        found = glob.glob(os.path.join(args.root, pattern))
        if found:
            import pymupdf
            ents = asb.entries(pymupdf.open(found[0]), first, last, label, ed, fk, us)
            print(f"{label}\n  {len(ents)} kegiatan, {sum(bool(e['warn']) for e in ents)} dengan catatan")
            files[fk] = os.path.basename(found[0])
            data += ents
    data += tambahan(os.path.join(HERE, "analisis_tambahan.json"))
    missing, stat, db = harga.apply_prices(data)
    ahsp = [e for e in data if e["src"] == "AHSP" and e.get("ed", "2027") == "2027"]
    lama = [e for e in data if e["src"] == "AHSP" and e.get("ed") == "2026"]
    if lama:
        print(f"Harga AHSP SE 182/2025: {sum(not e['lack'] for e in lama)} dari {len(lama)} analisis lengkap")
    print(f"Harga AHSP: {sum(not e['lack'] for e in ahsp)} dari {len(ahsp)} analisis lengkap, "
          f"{len(missing)} jenis komponen belum ada harganya")
    harga.write_missing(missing, os.path.join(HERE, "komponen_tanpa_harga.csv"))

    jenis = tkdn.apply(data)
    with_t = [e for e in ahsp if e["tkdn"] is not None and not e["lack"]]
    if jenis and with_t:
        print(f"TKDN: {len(jenis)} jenis bahan; data TKDN menutup rata-rata "
              f"{sum(e['tkdn_c'] for e in with_t) / len(with_t):.0f}% nilai A+B+C AHSP yang lengkap")
    else:
        print("TKDN: tkdn.csv belum ada, hanya upah yang dihitung (jalankan ambil_tkdn.py)")

    prices = harga.price_list(db)
    for r in prices:  # kolom ke-12: sumber TKDN (indeks jenis, -1 = upah) atau None
        tk = tkdn.for_material(r[1], jenis)[1] if r[0] == "bahan" else None
        if tk is None and r[0] == "bahan" and r[2]:  # nama terpotong di PDF ("Polos Diameter 6 mm"): pakai kelompoknya
            tk = tkdn.for_material(r[2], jenis)[1]
        r.append(tkdn.UPAH if r[0] == "upah" else tk)
    harga_daerah.tambahkan(prices)
    toko, stat_p, lepas = pembanding.hitung(prices, harga.read_toko_pembanding())
    if lepas:
        print("harga_toko.csv: nama di kolom 'untuk' tidak ketemu di daftar harga: " + "; ".join(lepas))
    n_bdg = sum(stat_p.values())
    print("Harga pembanding bahan Bandung TA 2027: " + ", ".join(
        f"{stat_p[k]} bahan punya {k}{' atau lebih' if k == 3 else ''}" for k in (3, 2, 1, 0)) + f" (dari {n_bdg})")
    pembanding.tulis_belum(prices, data, os.path.join(HERE, "toko_belum_ada.csv"))
    prices = harga_daerah.buang(prices)
    out_price = os.path.join(os.path.dirname(os.path.abspath(args.out)), "harga.js")
    with open(out_price, "w", encoding="utf-8") as f:
        f.write("// Dibuat otomatis oleh build_index.py. Jangan diedit manual.\n")
        f.write("window.HARGA_DATA = " + json.dumps(prices, ensure_ascii=False, separators=(",", ":")) + ";\n")
        f.write("window.HARGA_TOKO = " + json.dumps(toko, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print(f"Ditulis: {out_price} ({len(prices)} harga)")

    with open(args.out, "w", encoding="utf-8") as f:
        f.write("// Dibuat otomatis oleh build_index.py. Jangan diedit manual.\n")
        f.write("window.AHSP_SUMBER = " + json.dumps(harga.SRC, ensure_ascii=False) + ";\n")
        f.write("window.AHSP_FILES = " + json.dumps(files, ensure_ascii=False) + ";\n")
        f.write("window.AHSP_TKDN = " + json.dumps(tkdn.meta(jenis), ensure_ascii=False) + ";\n")
        f.write("window.AHSP_TKDN_SERT = " + json.dumps(tkdn.sertifikat(jenis), ensure_ascii=False) + ";\n")
        f.write("window.AHSP_DATA = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print(f"Ditulis: {args.out} ({len(data)} analisis, {os.path.getsize(args.out) / 1e6:.1f} MB)")


if __name__ == "__main__":
    main()
