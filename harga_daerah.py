"""Standar harga daerah lain di Jawa Barat, hanya sebagai harga pembanding (lihat pembanding.py).

Tidak pernah dipakai mengisi AHSP, HSPK, atau RAB. Hasil bacaannya disimpan di sumber_harga/harga_daerah.json, jadi
PDF-nya (sekitar 94 MB) tidak ikut di repo. Untuk membaca ulang: unduh PDF dari alamat di DAERAH ke
sumber_harga/daerah/<kode>.pdf, hapus harga_daerah.json, lalu jalankan build_index.py.
"""
import bisect
import collections
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
DIR = os.path.join(HERE, "sumber_harga", "daerah")
CACHE = os.path.join(HERE, "sumber_harga", "harga_daerah.json")
# kode: nama, alamat unduhan, batas kiri tiap kolom + batas kanan, halaman pertama dan terakhir
DAERAH = {
    "B55": ("Perbup Bandung 55/2025 (SSH TA 2026)",
            "https://peraturan.bpk.go.id/Download/388143/Perbup%20Kab%20Bandung%20Nomor%2055%20-%20Tahun%202025.pdf",
            (55, 135, 218, 430, 485, 560), 1, 328),
    "JBR": ("Kepgub Jawa Barat 900/Kep.892-BPKAD/2025",
            "https://jdih.jabarprov.go.id/page/eksekusi_download/32/2025KG00320892.pdf",
            (71, 177, 404, 453, 540), 220, 560),
    "SMD": ("Perbup Sumedang 21/2025 (SSH TA 2026)",
            "https://jdih.sumedangkab.go.id/storage/dokumen/2025PB3211021.pdf",
            (82, 110, 213, 323, 371, 456, 530), 172, 314),  # hal. 275-295 barang cetakan dan ATK, dilewati
    "PWK": ("Perbup Purwakarta (SHS TA 2026)",
            "https://purwakartakab.go.id/uploads/download/1__PERBUP_SHS_2026.pdf",
            (82, 163, 278, 411, 453, 521), 1, 191),
    "SKB": ("Perbup Sukabumi 18/2025 (SHS TA 2026)",
            "https://literasihukum.com/peraturan/333758/standar-harga-satuan-pemerintah-kabupaten-sukabumi-tahun-anggaran-2026.pdf",
            (49, 114, 248, 420, 462, 517), 1, 664),
    "MJL": ("Perbup Majalengka 110/2025 (SHS TA 2026)",
            "https://jdih.majalengkakab.go.id/api/v1/files/2741?unduh=1",
            (85, 113, 248, 411, 468, 570), 117, 145),
    "CMH": ("Perwal Cimahi 33/2025 (SHS TA 2026)",
            "https://peraturan.bpk.go.id/Download/406598/Perwal%20Cimahi%20No%2033%20Tahun%202025.pdf",
            (70, 113, 239, 376, 446, 532), 51, 240),
    "GRT": ("Perbup Garut 36/2025 (SHS TA 2026)",
            "https://peraturan.bpk.go.id/Download/395908/Perbup%20Garut%20Nomor%2036%20Tahun%202025.pdf",
            (71, 144, 236, 329, 421, 463, 528), 219, 1080),
    "CRB": ("Perbup Cirebon 8/2026 (SHS TA 2027)",
            "https://peraturan.bpk.go.id/Download/415155/Perbup%20Cirebon%20Nomor%208%20Tahun%202026.pdf",
            (46, 79, 198, 316, 387, 472, 566), 235, 388),
}
# keputusan gubernur memuat harga tiap kabupaten/kota; hanya dua yang dipakai supaya satu dokumen tidak mengisi semua slot
WILAYAH = {"Kabupaten Bandung": "JKB", "Kota Bandung": "JBD"}
KODE = ("B55", "JKB", "JBD", "SMD", "PWK", "SKB", "MJL", "CMH", "GRT", "CRB")


def baris(key):
    """(halaman, [isi sel]) tiap baris tabel bergaris."""
    import pymupdf
    _, _, batas, awal, akhir = DAERAH[key]
    doc = pymupdf.open(os.path.join(DIR, key + ".pdf"))
    for pno in range(awal, akhir + 1):
        page = doc[pno - 1]
        # hanya garis tipis: kotak latar teks memotong baris yang isinya lebih dari satu baris
        ys = sorted({round(y, 1) for g in page.get_drawings() for y in (g["rect"].y0, g["rect"].y1)
                     if g["rect"].width > 20 and g["rect"].height < 2})
        rows = collections.defaultdict(lambda: [[] for _ in batas[:-1]])
        for w in page.get_text("words"):
            k = bisect.bisect(batas, w[0] + .5) - 1
            if 0 <= k < len(batas) - 1:
                rows[bisect.bisect(ys, (w[1] + w[3]) / 2)][k].append((round(w[1]), w[0], w[4]))
        for i in sorted(rows):
            yield pno, [" ".join(x[2] for x in sorted(c)) for c in rows[i]]


def rupiah(s):
    s = re.sub(r"^Rp\s*", "", s.strip())
    s = re.sub(r"[.,]00$", "", s)  # "87.600,00" dan "500,000.00"
    return int(re.sub(r"[.,]", "", s)) if re.fullmatch(r"\d{1,3}([.,]\d{3})*|\d+", s) else 0


def gabung(a, b):
    """Nama lengkap dari uraian dan spesifikasi: tidak mengulang kata yang sudah ada."""
    ka, kb = (set(re.findall(r"\w+", x.lower())) for x in (a, b))
    return a if kb <= ka else b if ka <= kb else a + " " + b


def bahan(kode):
    return kode == "bahan" or kode.startswith(("1.1.12.01.01", "1.1.12.01.03.0008", "1.1.12.02", "1.3.02.18"))


def baca():
    """{kode: [[kode barang, nama, satuan, harga, halaman, kelompok], ...]}, bentuknya sama dengan harga.load_ssh()."""
    if os.path.exists(CACHE):
        with open(CACHE, encoding="utf-8") as f:
            return json.load(f)
    out = {k: [] for k in KODE}
    for key in DAERAH:
        rows = list(baris(key))
        judul = collections.Counter(c[1] for _, c in rows)
        for pno, c in rows:
            if key == "SMD":
                # tabel barang modal punya satu kolom tambahan sebelum satuan, jadi letak harga dilihat dari "Rp"
                i = next((i for i, x in enumerate(c) if x.startswith("Rp")), 0)
                if i < 4 or 275 <= pno <= 295:
                    continue
                kode, kel, nama, sat, h = "bahan", c[1], " ".join(x for x in c[2:i - 1] if x), c[i - 1], c[i]
            elif key == "JBR":
                if c[1] not in WILAYAH:
                    continue
                kode, kel, nama, sat, h = "bahan", "", re.sub(r"^\d+ ", "", c[0]), c[2], c[3]
            elif key == "CMH":
                if not (51 <= pno <= 152 or 174 <= pno <= 183 or 187 <= pno <= 188 or 239 <= pno <= 240):
                    continue  # di antaranya barang cetakan, ATK, makanan, dan obat
                kode, kel, nama, sat, h = "bahan", "", gabung(c[1], c[2]), c[3], c[4]
            elif key == "GRT":
                # harga dibedakan per wilayah kecamatan; wilayahnya dibuang, nanti diambil harga yang tengah
                spek = re.sub(r"\s*Wilayah (Utara|Selatan|Tengah)\s*(I{1,3}|IV)?\b", "", c[3]).strip()
                kode, kel, nama, sat, h = c[0], c[1], gabung(re.sub(r"^Bahan Bangunan dan Konstruksi( Lainnya)?$", "", c[2]), spek).strip(), c[4], c[5]
            elif key == "CRB":
                if not (pno <= 276 or pno >= 385 or c[5].endswith(("001.00030", "001.00031"))):
                    continue
                kode, kel, nama, sat, h = "bahan", "", gabung(c[1], "" if c[2] == "-" else c[2]), c[3], c[4]
            elif key == "MJL":
                kode, kel, nama, sat, h = "bahan", c[1], gabung(c[1], c[2]), c[3], c[4]
                if judul[kel] > 1 and c[2]:  # uraiannya hanya nama kelompok ("Bahan Kaca")
                    nama = c[2]
            elif key == "PWK":
                kode, kel, nama, sat, h = c[0], c[1], gabung(c[1], c[2]), c[3], c[4]
            else:
                kode, kel, nama, sat, h = c[0], c[1], c[2] or c[1], c[3], c[4]
            nama = nama.replace("\u00c2\u00b0", "\u00b0").strip()
            if rupiah(h) and sat and bahan(kode) and re.match(r"[^\W_]", nama):
                out[WILAYAH[c[1]] if key == "JBR" else key].append([kode, nama, sat, rupiah(h), pno, kel])
    with open(CACHE, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    return out


def tambahkan(prices):
    """Tambahkan bahan daerah ke daftar harga, bentuk barisnya sama dengan harga.price_list() + kolom TKDN."""
    seen = set()
    for key, rows in baca().items():
        for _, nama, sat, h, pno, kel in rows:
            if (key, nama, sat, h, kel) not in seen:
                seen.add((key, nama, sat, h, kel))
                prices.append(["bahan", nama, kel, sat, h, key, pno, "", "", "", 0, None])


def buang(prices):
    """Baris daerah yang tidak jadi pembanding baris mana pun tidak ikut ditulis; indeks pembanding disesuaikan."""
    asli = [i for i, r in enumerate(prices) if r[5] not in KODE]
    rujuk = {x[1] for i in asli for x in prices[i][12] or [] if x[0] != 2}
    sisa = [i for i, r in enumerate(prices) if r[5] not in KODE or i in rujuk]
    baru = {i: k for k, i in enumerate(sisa)}
    for i in sisa:
        r = prices[i]
        r[12] = None if r[5] in KODE else r[12] and [[x[0], x[1] if x[0] == 2 else baru[x[1]]] for x in r[12]]
    return [prices[i] for i in sisa]
