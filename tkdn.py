"""
Perkiraan TKDN per analisis (AHSP dan HSPK).

- Upah tenaga kerja (bagian A, kode L.) dihitung 100%.
- Bahan (bagian B) memakai nilai tengah TKDN per jenis bahan dari tkdn.csv (lihat ambil_tkdn.py).
- Komponen yang berupa pekerjaan HSPK lain memakai TKDN hasil hitung pekerjaan itu.
- Peralatan (bagian C) dan bahan tanpa data dihitung 0, jadi hasilnya batas bawah.
- Biaya umum dan keuntungan tidak dihitung sebagai KDN: TKDN = nilai KDN (A+B+C) / D.
"""
import csv
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
PATH = os.path.join(HERE, "tkdn.csv")
UPAH = -1  # penanda sumber "upah tenaga kerja dalam negeri"
HSPK = -2  # penanda sumber "pekerjaan HSPK"


def load(path=PATH):
    if not os.path.exists(path):
        return []
    with open(path, encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f, delimiter=";"))
    try:  # pola nama terbaru dari ambil_tkdn.py, agar bisa diubah tanpa mengambil ulang data
        from ambil_tkdn import JENIS
        pola = {j[0]: j[1] for j in JENIS}
        urut = {j[0]: i for i, j in enumerate(JENIS)}
        rows.sort(key=lambda r: urut.get(r["jenis"], len(urut)))  # yang pertama cocok dipakai
    except ImportError:
        pola = {}
    out = []
    for r in rows:
        try:
            out.append({"jenis": r["jenis"], "re": re.compile(pola.get(r["jenis"], r["pola"]), re.I), "tkdn": float(r["tkdn"]),
                        "lo": float(r["terendah"]), "hi": float(r["tertinggi"]), "n": int(r["jumlah_produk"]),
                        "c": int(r["jumlah_perusahaan"]), "url": r["tautan"], "tgl": r["tanggal"]})
        except (KeyError, ValueError):
            continue
    return out


SERT = os.path.join(HERE, "tkdn_sertifikat.csv")


def sertifikat(jenis, path=SERT, maks=30):
    """Per jenis (urutan sama dengan load()): sertifikat berlaku, TKDN+BMP tertinggi dulu.
    [id, perusahaan, produk, merk, tipe, tkdn, bmp, tkdn+bmp, berlaku s.d., LVI, provinsi, tautan, tanggal cek]"""
    if not os.path.exists(path):
        return [[] for _ in jenis]
    with open(path, encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f, delimiter=";"))
    f2 = lambda v: float(v) if v not in ("", None) else None
    by = {}
    for r in rows:
        by.setdefault(r["jenis"], []).append([r["id"], r["perusahaan"], r["produk"], r["merk"], r["tipe"], f2(r["tkdn"]),
                                              f2(r["bmp"]), f2(r["tkdn_bmp"]), r["berlaku_sd"], r["lvi"], r["provinsi"],
                                              r["tautan"], r["tanggal"]])
    return [sorted(by.get(j["jenis"], []), key=lambda c: -(c[7] or 0))[:maks] for j in jenis]


def meta(jenis):
    """Ringkasan untuk halaman: [jenis, tkdn, terendah, tertinggi, jumlah produk, jumlah perusahaan, tautan, tanggal]."""
    return [[j["jenis"], j["tkdn"], j["lo"], j["hi"], j["n"], j["c"], j["url"], j["tgl"]] for j in jenis]


def for_material(name, jenis):
    for i, j in enumerate(jenis):
        if j["re"].search(name):
            return j["tkdn"], i
    return None, None


def _entry(e, jenis, hspk_tkdn):
    sec, total, kdn, known = "", 0.0, 0.0, 0.0
    for r in e["rows"]:
        if r["t"] == "head":
            sec = r["no"] if r["no"] in ("A", "B", "C") else sec
            continue
        if r["t"] != "item":
            continue
        tk, src = None, None
        name = re.sub(r"\s+", " ", r["u"]).strip()
        ref = r["kode"] if r["kode"] in hspk_tkdn else (r.get("p") or {}).get("n", "")[5:] if \
            (r.get("p") or {}).get("n", "").startswith("HSPK ") else ""
        if sec == "A" or r["kode"].startswith("L."):
            tk, src = 100.0, UPAH
        elif ref and hspk_tkdn.get(ref) is not None:
            tk, src = hspk_tkdn[ref], HSPK
        elif sec == "B" or e["src"] == "ASB" and not ref and not re.match(r"^\d", r["kode"]):
            tk, src = for_material(name, jenis)
        r["tk"], r["tks"] = tk, src
        j = r.get("j") or 0
        total += j
        if tk is not None:
            kdn += j * tk / 100
            known += j
    e["tkdn"] = round(kdn / total * 100, 2) if total else None
    e["tkdn_c"] = round(known / total * 100, 1) if total else None  # bagian nilai yang punya data TKDN


def apply(entries, jenis=None):
    """Isi r["tk"] (persen atau None), r["tks"] (indeks jenis, UPAH, HSPK) dan e["tkdn"], e["tkdn_c"]."""
    jenis = load() if jenis is None else jenis
    ed = lambda e: e.get("ed", "2027")
    hspk = [e for e in entries if e["src"] == "HSPK"]
    per = {}  # edisi -> {kode HSPK: TKDN}; HSPK edisi lama yang tidak diubah memakai edisi terbaru
    for _ in range(3):  # HSPK bisa memuat HSPK lain; tiga putaran cukup untuk kedalaman yang ada
        for e in hspk:
            _entry(e, jenis, {**per.get("2027", {}), **per.get(ed(e), {})})
        per = {}
        for e in hspk:
            per.setdefault(ed(e), {})[e["code"]] = e["tkdn"]
    for e in entries:
        if e["src"] != "HSPK":
            _entry(e, jenis, {**per.get("2027", {}), **per.get(ed(e), {})})
    return jenis
