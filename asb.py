"""
Analisis Standar Belanja (ASB) konstruksi dari Lampiran II Perbup HSPK & ASB Kab. Bandung.

Tiap kegiatan: kepala (kelompok, sub kelompok, kegiatan, deskripsi, satuan), lalu bagian pekerjaan (I, II, ...)
berisi pekerjaan HSPK x volume, lalu rekap: jumlah, PPN, total, dibulatkan.
Tabel dibaca per baris dari garis tabelnya; kolom ditentukan dari posisi x judul kolomnya.
"""
import bisect
import re

FIELDS = {"KELOMPOK": "kelompok", "SUB KELOMPOK": "sub", "SUB- SUB KELOMPOK": "subsub", "ZONA WILAYAH": "zona",
          "KEGIATAN": "kegiatan", "DESKRIPSI KEGIATAN": "deskripsi", "SATUAN KEGIATAN": "satuan"}
CODE = re.compile(r"^(\d{1,2}(\.\d{1,4}){1,6}[a-z]?|M\.\d+|[LE]\.\d+(\.\d+)?)$")
ROMAN = re.compile(r"^(I|II|III|IV|V|VI|VII|VIII|IX|X|XI|XII|XIII|XIV|XV|[A-H]\d?|[a-h])$")
NUM = re.compile(r"^-?[\d.]+(,\d+)?$")
NUM_US = re.compile(r"^-?[\d,]+(\.\d+)?$")
STYLE = {"us": False}  # Perbup 327/2025 memakai format Inggris: 1,234,567.89


def num(s):
    s = s.strip()
    if STYLE["us"]:
        return float(s.replace(",", "")) if NUM_US.match(s) and re.search(r"\d", s) else None
    if not NUM.match(s):
        return None
    return float(s.replace(".", "").replace(",", "."))


def bands(page):
    ys = sorted({round(y, 1) for g in page.get_drawings() for y in (g["rect"].y0, g["rect"].y1)
                 if g["rect"].width > 30 and g["rect"].height < 2})
    rows = {}
    for w in page.get_text("words"):
        cy = (w[1] + w[3]) / 2
        if cy < 45:  # nomor halaman
            continue
        rows.setdefault(bisect.bisect(ys, cy), []).append(w)
    out = []
    for k in sorted(rows):
        ws = sorted(rows[k], key=lambda w: (round(w[1] / 3), w[0]))
        out.append(ws)
    return out


def cols(ws, xs):
    """Kelompokkan kata ke kolom: xs = batas kiri kolom ke-1.. (kolom ke-0 mulai dari 0)."""
    c = [[] for _ in range(len(xs) + 1)]
    for w in ws:
        c[bisect.bisect(xs, w[0] + 1)].append(w)
    return [" ".join(w[4] for w in sorted(x, key=lambda w: (round(w[1] / 3), w[0]))) for x in c]


def read(doc, first, last, label, page_offset=0, us=False):
    """Halaman first..last (1-based). Mengembalikan daftar kegiatan ASB."""
    STYLE["us"] = us
    out, cur, sec, rekap, title = [], None, None, False, ""
    # batas kolom tabel komponen (x): no | kode | uraian | satuan | volume | harga | jumlah
    xs = [82, 195, 355, 395, 440, 500]
    for pno in range(first, last + 1):
        page = doc[pno - 1]
        text = page.get_text()
        if re.search(r"KELOMPOK\s*\n?\s*:\s*\n?\s*Non Konstruksi", text):
            break
        for ws in bands(page):
            left = " ".join(w[4] for w in ws if w[0] < 195)
            right = " ".join(w[4] for w in ws if w[0] >= 195)
            flat = re.sub(r"^\d+\s+", "", left).strip()
            if flat in FIELDS and not cur_has_items(cur, flat):
                if flat == "KELOMPOK":
                    cur = {"no": len(out) + 1, "rows": [], "page": pno + page_offset, "src_label": label,
                           "judul": title, "rekap": []}
                    out.append(cur)
                    sec, rekap, title = None, False, ""
                cur[FIELDS[flat]] = right
                continue
            full = " ".join(w[4] for w in ws)
            if "ANALISIS STANDAR BELANJA" in full and "REKAPITULASI" not in full:
                rekap, title = False, re.sub(r"^.*?\(ASB\)\s*", "", full).strip()
                continue
            if cur is None:
                continue
            c = cols(ws, xs)
            no, code, uraian, sat, vol, harga, jml = (x.strip() for x in c)
            full = " ".join(w[4] for w in ws)
            if "ANALISIS STANDAR BELANJA" in full:
                if "REKAPITULASI" in full:
                    rekap = True
                else:  # judul kegiatan berikutnya
                    rekap, title = False, re.sub(r"^.*?\(ASB\)\s*", "", full).strip()
                continue
            lab = " ".join(w[4] for w in ws if w[0] < 300)
            if not rekap and re.match(r"^(No\b.*JUMLAH|JUMLAH \(Rp\)|JUMLAH TOTAL|PPN\b)", lab if "JUMLAH" in lab or "PPN" in lab else full):
                rekap = not lab.startswith("No") or True
                if lab.startswith("No"):
                    continue
            if rekap:
                # (label, angka terakhir di baris): I/II/..., JUMLAH (Rp), PPN 11,00%, JUMLAH TOTAL, volume, DIBULATKAN
                vals = [num(w[4]) for w in ws if w[0] > 300 and num(w[4]) is not None]
                pct = re.search(r"(\d+,\d+)%", full)
                if vals:
                    cur["rekap"].append([lab, vals[-1]] + ([num(pct.group(1))] if pct else []))
                continue
            if re.match(r"^NO\b", no) or "URAIAN PEKERJAAN" in uraian or "KOMPONEN/RINCIAN" in left:
                continue
            # angka di kanan dibaca berurutan (volume, harga, jumlah): posisi kolomnya beda-beda antar tabel
            right_ws = sorted((w for w in ws if w[0] >= 355), key=lambda w: w[0])
            nums = [num(w[4]) for w in right_ws if num(w[4]) is not None]
            if any(w[4] == "Jumlah" for w in ws) and nums:
                cur["rows"].append({"t": "sum", "u": "Jumlah", "j": nums[-1]})
                continue
            m = CODE.match(code.split()[-1]) if code else None
            if len(nums) >= 3 and not ROMAN.match(no or "-") or (m and len(nums) >= 2):
                sat_ = " ".join(w[4] for w in right_ws if num(w[4]) is None)
                vol_ = next((w[4] for w in right_ws if num(w[4]) is not None), "")
                label_sub = " ".join(code.split()[:-1]) if m else code
                if label_sub:
                    cur["rows"].append({"t": "sub", "u": label_sub})
                k, h, j = ([None] + nums)[-3:]
                cur["rows"].append({"t": "item", "no": no, "kode": m.group(1) if m else "", "u": uraian, "s": sat_,
                                    "k": vol_, "kn": k, "h": h, "j": j})
                continue
            head = (no + " " + code + " " + uraian).strip()
            if ROMAN.match(no) and not sat and num(jml) is None:
                cur["rows"].append({"t": "head", "no": no, "u": (code + " " + uraian).strip()})
                continue
            if head and num(jml) is None and not sat:
                cur["rows"].append({"t": "sub", "u": head})
    for a in out:
        a["harga"], a["turunan"] = harga_asb(a["rekap"]), []
        a["per"] = satuan_harga(a["rekap"]) or a.get("satuan", "")
        for lab, v, *rest in a["rekap"]:
            if re.match(r"^REHAB (RINGAN|SEDANG|BERAT)\b", lab, re.I):
                a["turunan"].append({"judul": lab, "harga": v})
    return out


def satuan_harga(rekap):
    """Harga akhir ASB kadang per m2 / m (dibagi luas atau panjang): ambil satuannya dari label rekap."""
    per = None
    for lab, v, *rest in rekap:
        m = re.search(r"(?:/|-)\s*(m[23¹²³]?|m')\b(?!\w)|\b(LUAS|PANJANG)\b", lab, re.I)
        if m:
            per = (m.group(1) or {"LUAS": "m2", "PANJANG": "m"}[m.group(2).upper()]).lower()
    return per


def harga_asb(rekap):
    """Harga ASB per satuan: baris terakhir yang dibulatkan / termasuk PPN / harga per satuan."""
    got = None
    for lab, v, *rest in rekap:
        if re.search(r"DIBULATKAN|INCLUDE PPN|TERMASUK PPN|HARGA PER", lab, re.I):
            got = v
    return got


KEEP = {"MCK", "TPT", "TPU", "TPS3R", "SPAL", "IPAL", "IPLT", "PJU", "LED", "APP", "BPUJL", "ETLE", "KK", "SR", "TC",
        "PVC", "HDPE", "GRC", "RTH", "AC-WC", "SMKK", "POKASIH", "PAUD", "SD", "SMP", "TK", "U-DITCH", "BOX"}


def judul(s):
    """'PEMBANGUNAN TIANG HIGHMAST H=15 M' -> 'Pembangunan Tiang Highmast H=15 M' (singkatan tetap kapital)."""
    if s != s.upper():
        return s
    out = []
    for w in s.split():
        bare = w.strip("(),.:;")
        out.append(w if bare in KEEP or re.search(r"\d", w) or len(bare) <= 1 else w.capitalize())
    return " ".join(out)


def entries(doc, first, last, label, ed, fk, us=False):
    """Kegiatan ASB dalam bentuk entri halaman pencarian (src 'ASB')."""
    out = []
    for a in read(doc, first, last, label, us=us):
        rows, items = [], 0.0
        for r in a["rows"]:
            if r["t"] == "head":
                rows.append({"t": "head", "no": r["no"], "u": r["u"]})
            elif r["t"] == "sub":
                rows.append({"t": "head", "no": "", "u": r["u"]})
            elif r["t"] == "item":
                items += r["j"] or 0
                rows.append({"t": "item", "no": r["no"], "u": r["u"], "kode": r["kode"], "s": r["s"], "k": r["k"],
                             "kn": r["kn"], "h": r["h"], "j": r["j"]})
            else:
                rows.append({"t": "sum", "no": "", "u": "Jumlah", "pct": "", "j": r["j"]})
        rows.append({"t": "head", "no": "", "u": "REKAPITULASI"})
        for lab, v, *rest in a["rekap"]:
            if re.match(r"^REHAB (RINGAN|SEDANG|BERAT)", lab, re.I):
                continue
            rows.append({"t": "sum", "no": "", "u": lab, "pct": f"{rest[0]:g}%".replace(".", ",") if rest else "", "j": v})
        warn = []
        d = next((v for lab, v, *_ in a["rekap"] if re.match(r"^JUMLAH \(Rp", lab, re.I)), None)
        if d and items and abs(d - items) > max(5, 0.0005 * d):
            warn.append("Jumlah rincian yang terbaca (Rp {:,.0f}) tidak sama dengan rekap di PDF (Rp {:,.0f}); "
                        "harga ASB diambil dari rekap. Cek dokumen asli.".format(items, d).replace(",", "."))
        name = judul(a["judul"] or a.get("kegiatan", ""))
        base = {"src": "ASB", "src_label": label, "ed": ed, "fk": fk, "page": a["page"], "notes": [],
                "group": " \u203a ".join(x for x in (a.get("sub"), a.get("subsub")) if x), "lack": 0}
        e = dict(base, code=f"{a['no']}", title=name, rows=rows, unit=a["per"], price=a["harga"], warn=warn,
                 id=f"{fk}-{a['no']}", desc=a.get("deskripsi", ""))
        if a.get("deskripsi"):
            e["notes"] = ["Deskripsi: " + a["deskripsi"] + (" Satuan kegiatan: " + a["satuan"] + "." if a.get("satuan") else "")]
        out.append(e)
        for i, t in enumerate(a["turunan"], 1):
            out.append(dict(base, code=f"{a['no']}-R{i}", title=judul(t["judul"]), unit=a["per"], price=t["harga"],
                            id=f"{fk}-{a['no']}-R{i}", warn=[], desc="",
                            notes=[f"Harga dari rekap ASB {a['no']} ({name}); rinciannya tidak dicantumkan di Perbup."],
                            rows=[{"t": "sum", "no": "", "u": "Harga ASB (dibulatkan)", "pct": "", "j": t["harga"]}]))
    return out


def cur_has_items(cur, flat):
    # "KEGIATAN" dsb. juga muncul sebagai teks biasa; anggap kolom kepala hanya sebelum ada baris pekerjaan
    return cur is not None and flat != "KELOMPOK" and any(r["t"] == "item" for r in cur["rows"])
