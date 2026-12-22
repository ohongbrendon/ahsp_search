"""
Mengambil nilai TKDN per jenis bahan dari daftar inventarisasi P3DN Kemenperin (tkdn.kemenperin.go.id),
lalu menulis ringkasannya ke tkdn.csv. Jalankan sekali setahun atau bila perlu data baru:

    python ambil_tkdn.py            # ambil ulang semua jenis
    python ambil_tkdn.py semen pvc  # hanya jenis yang namanya mengandung kata ini

Untuk tiap jenis diambil sampai 100 produk bersertifikat yang masih berlaku (terbit terbaru dulu), disaring
dengan pola nama produknya, lalu dicatat nilai tengah, terendah, dan tertinggi. Ini perkiraan untuk estimasi;
TKDN yang mengikat adalah sertifikat produk yang benar-benar dipakai.
"""
import csv
import datetime
import html
import json
import os
import re
import statistics
import sys
import time
import urllib.parse
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "tkdn.csv")
PRODUK = os.path.join(HERE, "tkdn_produk.csv")
SERT = os.path.join(HERE, "tkdn_sertifikat.csv")
URL_SERT = "https://tkdn.kemenperin.go.id/sertifikat"
SERT_KOLOM = ["jenis", "id", "perusahaan", "produk", "merk", "tipe", "spesifikasi", "kbli", "hs", "tkdn", "bmp",
              "tkdn_bmp", "lvi", "terbit", "berlaku_sd", "provinsi", "tautan", "tanggal"]
URL = "https://tkdn.kemenperin.go.id/inventarisasi"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
BB = "Bahan Bangunan/Konstruksi"
LG = "Logam dan Barang Logam"
KL = "Peralatan Kelistrikan"

# (jenis, pola nama komponen AHSP, kata cari di situs, kelompok barang di situs atau "", pola nama produk di situs)
JENIS = [
    ("Semen", r"^(semen|portland)\b(?!.*(warna|putih|grout|instan|base))|semen portland|semen ?/ ?pc|semen \((pc|sp)\)|^pc$", "semen", BB, r"semen|cement|pcc|opc"),
    ("Semen putih", r"semen putih", "semen putih", "", r"^(?=.*(semen|cement))(?=.*((?<!merah )putih|white))"),
    ("Mortar instan", r"mortar|semen instan|perekat bata|acian|plester instan", "mortar", BB, r"mortar|perekat|acian|plester"),
    ("Beton siap pakai", r"ready ?mix|beton (siap pakai|k ?\d|f'?c|mutu)", "beton siap pakai", BB, r"beton|ready|concrete"),
    ("Besi beton", r"besi beton|baja tulangan|tulangan|\bbjt[ps]\b|besi polos|besi ulir|dowel|tie bar|pembesian", "baja tulangan beton", "", r"tulangan|bjt|reinforc"),
    ("Kawat beton (bendrat)", r"kawat (tali )?beton|bendrat|kawat ikat|kawat bindrat", "kawat beton", "", r"kawat (beton|bendrat|ikat|bindrat|baja lunak|bwg)|bendrat|tie wire|annealed wire"),
    ("Wiremesh", r"wire ?mesh", "wiremesh", "", r"^(?!.*pagar)(?=.*mesh)"),
    ("Baja profil", r"\bwf\b|baja (profil|siku|kanal|h)\b|besi (siku|kanal|unp|cnp)|profil (c|l|h)\b|\bunp\b|\bcnp\b", "baja profil", "", r"^(?!.*ringan)(?=.*(profil|siku|kanal|wf|h-beam|unp|cnp|canai panas|section))"),
    ("Baja ringan", r"baja ringan|kanal c ?75|reng (baja|metal)|truss|hollow", "baja ringan", "", r"baja ringan|truss"),
    ("Atap baja lapis (spandek, seng)", r"seng (pelat|plat|gelombang)|atap seng|spandek|zincalume|galvalum|bjls|atap metal|genteng metal|metal roof|talang (seng|datar)|^zink", "baja lapis", "", r"^(?!.*(pagar|kawat|wire|pc wire|pratekan))(?=.*(atap|roof|spandek|genteng|lapis aluminium seng|lapis seng|zinc|galval|bjls|deck))"),
    ("Paku dan baut", r"\bpaku\b|\bbaut\b|\bmur\b|sekrup|skrup|dynabolt|dinabolt|angkur|angker", "baut", "", r"^(?!.*tiang)(?=.*(baut|mur|paku|sekrup|bolt|nut|screw|anchor|fastener))"),
    ("Cat tembok", r"^cat\b.*(tembok|dinding|plafon|plafond|interior|eksterior|exterior|emulsi)|plamir|plamuur|alkali", "cat tembok", "", r"cat|paint|emulsi|tembok"),
    ("Cat besi/kayu, meni", r"^cat\b|finish cat|\bmeni\b|menie|politur|pelitur|vernis|plitur", "cat besi", "", r"cat|paint|enamel|meni|primer|epoxy|lacquer|vernis|coat"),
    ("Keramik", r"keramik|porselen|ubin keramik", "keramik", BB, r"^(?!.*(mortar|perekat|adhesive|bata tempel))(?=.*(keramik|ceramic|tile|ubin|porselen|porcelain))"),
    ("Granit/homogeneous tile", r"(?<!batu )granit|homogeneous|homogenous", "granit", BB, r"^(?!.*(mortar|perekat|adhesive))(?=.*(granit|granite|homogen|porcelain|porselen))"),
    ("Genteng", r"genteng|genting|\bnok\b|bubungan", "genteng", BB, r"genteng|genting|roof tile|\bnok\b"),
    ("Bata ringan, batako, beton pracetak", r"^(?!(penuangan|pemasangan|pengecoran))(.*(bata ringan|hebel|celcon|\bbatako\b|paving|conblock|kanstin|kansteen|buis beton|u-?ditch|box culvert|panel beton|beton pracetak))", "beton pracetak", BB, r"bata|beton|paving|block|blok|aac|batako|precast|pracetak|u-?ditch|culvert|kanstin|buis"),
    ("Papan gipsum", r"gyps|gips|gipsum", "gypsum", BB, r"^(?=.*(gyps|gips))(?=.*(papan|board))"),
    ("Papan semen (GRC, kalsiboard)", r"\bgrc\b|kalsi|calsi|fiber ?semen|fibre ?cement|fiber cement|papan semen|serat semen|conwood|shera|plank", "papan semen", BB, r"papan|board|plank|\bgrc\b|kalsi|calsi"),
    ("Kayu lapis/multipleks", r"multiplek|multipleks|multiplex|triplek|tripleks|plywood|kayu lapis|blockboard", "kayu lapis", "", r"^(?!.*pintu)(?=.*(lapis|plywood|multiplek|block ?board))"),
    ("Pintu dan jendela", r"^(?!.*(kunci|engsel|handle|spring|grendel|hak angin|slot))(.*(daun pintu|\bpintu\b|jendela|rolling door|teakwood))", "pintu", BB, r"^(?!.*(lemari|enclosure|phb|karoseri|irigasi|alat kontrol))(?=.*(pintu|door|jendela|window))"),
    ("Kaca", r"\bkaca\b|\bglass\b(?! ?wool)", "kaca", BB, r"^(?!.*(pintu|kendaraan|bermotor))(?=.*(kaca|glass))"),
    ("Profil aluminium (kusen)", r"^(?!.*(kunci|engsel|handle|grendel))(.*(alumunium|aluminium|aluminum|allumunium)(?! ?foil))", "aluminium", "", r"^(?=.*alumin)(?=.*(profil|profile|ekstru|extru|kusen|jendela|pintu|frame))"),
    ("Pipa PVC dan sambungannya", r"(?<!plafon )(?<!plafond )\bpvc\b|paralon|\bupvc\b|^(socket |flexible )?conduit\b", "pipa pvc", "", r"pvc"),
    ("Pipa baja/galvanis dan sambungannya", r"^(?!cat\b)(.*(pipa .*galvanis|galvanis.*pipa|\bgip\b|pipa (baja|besi|steel|black|hitam)|med class|grounding rod))", "pipa baja", LG, r"^(?!.*(casing|octg|pup joint|tubing|coated|sawh|migas))(?=.*(pipa|pipe))"),
    ("Pipa HDPE/PPR/PE", r"\bhdpe\b|\bppr\b|\bpe ?100\b|polyethylene", "pipa hdpe", "", r"^(?!.*(serat optik|kabel|subduct))(?=.*(hdpe|ppr|\bpe\b|poly))"),
    ("Kabel listrik", r"kabel(?! ?(tray|ladder|ties|tie|duct|schoen|skun))|\bnym\b|\bnyy\b|\bnya\b|nyaf|nymhy|nyfgby|n2xsy|\bbcc\b", "kabel listrik", KL, r"^(?!.*(high voltage|tegangan tinggi|transmisi|serat optik|fiber|optic))(?=.*(kabel|cable))"),
    ("Lampu", r"^(?!.*(tiang|pelindung))(.*(lampu|downlight|\bpju\b|floodlight|sorot|\btl ?\d|led (panel|strip|bulb)))", "lampu", "", r"^(?!.*(kendaraan|bermotor|motor|winker))(?=.*(\blampu\b|luminer|\blamp\b))"),
    ("Saklar, stop kontak, MCB, panel", r"saklar|stop ?kontak|steker|fitting lampu|\bmcb\b|\bmccb\b|panel (listrik|pembagi|distribusi)|kwh", "saklar", KL, r"^(?!.*(tegangan menengah|medium voltage|kubikel|sf6))(?=.*(saklar|switch|stop ?kontak|kotak kontak|socket|mcb|panel|perangkat hubung))"),
    ("Kloset, wastafel, urinoir", r"kloset|closet|wastafel|washtafel|urinoir|urinal|lavatory|bak (mandi|cuci)|kitchen sink", "kloset", "", r"kloset|closet|wastafel|urin|lavat|sink|toilet"),
    ("Kran dan katup", r"\bkran\b|\bkeran\b|shower|floor drain|katup|valve", "kran", "", r"^(?!.*(radiator|sock))(?=.*(\bkran\b|\bkeran\b|valve|katup|faucet))"),
    ("Aspal", r"aspal|asphalt|bitumen|emulsi", "aspal", "", r"aspal|asphalt|bitumen|emulsi"),
    ("Waterproofing", r"waterproof|water proof|membran|kedap air", "waterproofing", "", r"waterproof|membran|membrane|kedap"),
    ("Kayu olahan", r"^(?!(lem|plamur|plamir|dempul|cat|meni|politur|pelitur))(.*(\bkayu\b(?! ?lapis)|balok|papan (kayu|meranti|kamper)|kaso|reng(?! baja)|usuk|\blist kayu\b|kusen kayu|dolken))", "kayu", BB, r"^(?!.*(pintu|lapis|plywood))(?=.*(kayu|timber|wood|balok|papan))"),
    ("Insulasi (glasswool, rockwool)", r"glasswool|glass wool|rockwool|rock wool|insulasi|aluminium foil|alumunium foil|peredam", "insulasi", "", r"^(?!.*(konektor|kabel|panel listrik|tegangan|isolator))(?=.*(glass ?wool|rock ?wool|peredam|insulasi (panas|termal|thermal)|thermal insulation|panel insulasi|foil))"),
    ("Geotekstil/geomembran", r"geotekstil|geotextile|geomembran|geogrid|geocell", "geotekstil", "", r"geo"),
    ("Pompa air", r"^(?!panel)(.*\bpompa\b)", "pompa", "", r"pompa|pump"),
    ("Tangki/tandon air", r"tandon|toren|tangki air|water tank|tangki panel", "tangki air", "", r"^(?!.*(karoseri|reaktor|limbah|bbm|lpg|gas|truk))(?=.*(tangki|tandon|toren|tank))"),
    ("Pelat baja", r"pelat (baja|besi|strip)|plat (baja|besi|strip)|\bplat\b|\bpelat\b", "pelat baja", LG, r"^(?!.*timah)(?=.*(pelat|plat|plate))"),
]

ROW = re.compile(r"<tr[^>]*>(.*?)</tr>", re.S)
CELL = re.compile(r"<td[^>]*>(.*?)</td>", re.S)


def text(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s))).strip()


def fetch(query, group, page):
    q = {"q": query, "kategori": "barang", "status": "valid", "sort": "date_desc", "page": page}
    if group:
        q["kelompok"] = group
    url = URL + "?" + urllib.parse.urlencode(q)
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "id"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return url, r.read().decode("utf-8", "replace")


def rows(page_html):
    out = []
    for tr in ROW.findall(page_html):
        cells = [text(c) for c in CELL.findall(tr)]
        if len(cells) < 7 or not re.search(r"\d+,\d+%", cells[5]):
            continue
        out.append({"produk": cells[1], "perusahaan": cells[2], "kelompok": cells[3],
                    "tkdn": float(re.search(r"(\d+(?:,\d+)?)%", cells[5]).group(1).replace(",", "."))})
    return out


# jenis yang nama produknya umum ("SEMEN", "Ubin Keramik ..."), jadi tipe ikut dicocokkan
PAKAI_TIPE = {"semen putih": None, "granit": r"^(?!.*(mortar|perekat|fix\b))(?=.*(granit|granite|homogen|porselen|porcelain|tidak berglasir|b\.?i\.?a\b|b1a))"}


def sertifikat(query, want, pages=3):
    """Sertifikat TKDN yang masih berlaku (data di halaman pencarian sertifikat, 10 per halaman)."""
    out, seen = [], set()
    for page in range(1, pages + 1):
        q = {"q": query, "status": "valid", "page": page}
        req = urllib.request.Request(URL_SERT + "?" + urllib.parse.urlencode(q),
                                     headers={"User-Agent": UA, "Accept-Language": "id"})
        for attempt in range(5):  # situsnya kadang memutus koneksi: coba lagi dengan jeda makin panjang
            try:
                with urllib.request.urlopen(req, timeout=60) as r:
                    body = r.read().decode("utf-8", "replace")
                break
            except OSError:
                if attempt == 4:
                    raise
                time.sleep(15 * (attempt + 1))
        got = 0
        for lit in re.findall(r'__RESOLVED_RESOURCES\[\d+\] = ("(?:[^"\\]|\\.)*")', body):
            try:
                data = json.loads(json.loads(lit))
            except ValueError:
                continue
            ok = data.get("Ok") if isinstance(data, dict) else None
            rows = ok.get("rows") if isinstance(ok, dict) else {}
            for row in rows.get("Mixed", []) if isinstance(rows, dict) else []:
                c = row.get("Tkdn") if isinstance(row, dict) else None
                if not c or c.get("cert_status") != "valid" or c.get("id") in seen:
                    continue
                got += 1
                text = str(c.get("product_name") or "")  # nama produk saja: spesifikasi/merk/tipe sering menyebut bahan lain
                if query in PAKAI_TIPE:
                    text += " " + str(c.get("tipe") or "")
                    want_ = PAKAI_TIPE[query] or want
                else:
                    want_ = want
                if not re.search(want_, text, re.I):
                    continue
                seen.add(c.get("id"))
                tk, bmp = c.get("tkdn_value") or 0, c.get("bmp_value") or 0
                out.append({"id": c.get("id"), "perusahaan": c.get("company_name", ""), "produk": c.get("product_name", ""),
                            "merk": c.get("merk", ""), "tipe": c.get("tipe", ""), "spesifikasi": c.get("specification", ""),
                            "kbli": c.get("kbli", ""), "hs": c.get("kd_hs", ""), "tkdn": tk, "bmp": bmp or "",
                            "tkdn_bmp": round(tk + bmp, 2), "lvi": c.get("lvi_name", ""), "terbit": c.get("issue_date", ""),
                            "berlaku_sd": c.get("tgl_expire", ""), "provinsi": c.get("province", ""),
                            "tautan": URL_SERT + "?" + urllib.parse.urlencode({"q": c.get("company_name", ""), "status": "valid"})})
        if got < 10:
            break
        time.sleep(4)
    return out


def ambil(jenis, query, group, want, pages=4):
    seen, vals, comp, first, used = set(), [], set(), None, []
    for page in range(1, pages + 1):
        url, body = fetch(query, group, page)
        first = first or url
        got = rows(body)
        for r in got:
            key = (r["perusahaan"].lower(), r["produk"].lower())
            if key in seen or not re.search(want, r["produk"], re.I):
                continue
            seen.add(key)
            vals.append(r["tkdn"])
            comp.add(r["perusahaan"].lower())
            used.append(r)
        if len(got) < 25:
            break
        time.sleep(1.5)
    if not vals:
        return None
    return {"tkdn": round(statistics.median(vals), 2), "terendah": min(vals), "tertinggi": max(vals),
            "jumlah": len(vals), "perusahaan": len(comp), "tautan": first.replace("&page=1", ""), "produk": used}


def main(filt):
    old = {}
    if os.path.exists(OUT):
        with open(OUT, encoding="utf-8-sig", newline="") as f:
            old = {r["jenis"]: r for r in csv.DictReader(f, delimiter=";")}
    today = datetime.date.today().isoformat()
    out, produk = [], []
    if os.path.exists(PRODUK):
        with open(PRODUK, encoding="utf-8-sig", newline="") as f:
            produk = list(csv.DictReader(f, delimiter=";"))
    sert = []
    if os.path.exists(SERT):
        with open(SERT, encoding="utf-8-sig", newline="") as f:
            sert = list(csv.DictReader(f, delimiter=";"))
    for jenis, pola, query, group, want in JENIS:
        if filt and not any(w.lower() in jenis.lower() for w in filt):
            if jenis in old:
                out.append(old[jenis])
            continue
        print("ambil:", jenis, flush=True)
        try:
            r = ambil(jenis, query, group, want)
        except Exception as err:  # jaringan putus: pakai data lama bila ada
            print("  gagal:", err)
            if jenis in old:
                out.append(old[jenis])
            continue
        if not r:
            print("  tidak ada produk yang cocok")
            continue
        produk = [p for p in produk if p["jenis"] != jenis] + [
            {"jenis": jenis, "produk": p["produk"], "perusahaan": p["perusahaan"], "kelompok": p["kelompok"],
             "tkdn": p["tkdn"]} for p in r["produk"]]
        try:
            certs = sertifikat(query, want)
        except Exception as err:
            print("  sertifikat gagal:", err)
            certs = [c for c in sert if c["jenis"] == jenis]
        sert = [c for c in sert if c["jenis"] != jenis] + [dict(c, jenis=jenis, tanggal=today) for c in certs
                                                          if "jenis" not in c] + [c for c in certs if "jenis" in c]
        print(f"  {len(certs)} sertifikat berlaku")
        print(f"  {r['jumlah']} produk, {r['perusahaan']} perusahaan, nilai tengah {r['tkdn']}%")
        out.append({"jenis": jenis, "pola": pola, "tkdn": r["tkdn"], "terendah": r["terendah"],
                    "tertinggi": r["tertinggi"], "jumlah_produk": r["jumlah"], "jumlah_perusahaan": r["perusahaan"],
                    "tautan": r["tautan"], "tanggal": today})
        time.sleep(1.5)
    with open(OUT, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, delimiter=";", fieldnames=["jenis", "pola", "tkdn", "terendah", "tertinggi",
                                                         "jumlah_produk", "jumlah_perusahaan", "tautan", "tanggal"])
        w.writeheader()
        w.writerows(out)
    with open(PRODUK, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, delimiter=";", fieldnames=["jenis", "produk", "perusahaan", "kelompok", "tkdn"])
        w.writeheader()
        w.writerows(produk)
    with open(SERT, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, delimiter=";", fieldnames=SERT_KOLOM, extrasaction="ignore")
        w.writeheader()
        w.writerows(sert)
    print("Ditulis:", OUT, len(out), "jenis;", PRODUK, len(produk), "produk;", SERT, len(sert), "sertifikat")


def hanya_sertifikat(filt):
    """python ambil_tkdn.py --sertifikat [kata]: perbarui tkdn_sertifikat.csv saja."""
    today = datetime.date.today().isoformat()
    sert = []
    if os.path.exists(SERT):
        with open(SERT, encoding="utf-8-sig", newline="") as f:
            sert = list(csv.DictReader(f, delimiter=";"))
    for jenis, pola, query, group, want in JENIS:
        if filt and not any(w.lower() in jenis.lower() for w in filt):
            continue
        try:
            certs = sertifikat(query, want)
        except Exception as err:
            print(jenis, "gagal:", err)
            continue
        sert = [c for c in sert if c["jenis"] != jenis] + [dict(c, jenis=jenis, tanggal=today) for c in certs]
        print(f"{jenis}: {len(certs)} sertifikat berlaku", flush=True)
        time.sleep(4)
    with open(SERT, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, delimiter=";", fieldnames=SERT_KOLOM, extrasaction="ignore")
        w.writeheader()
        w.writerows(sert)
    print("Ditulis:", SERT, len(sert), "sertifikat")


if __name__ == "__main__":
    if "--sertifikat" in sys.argv:
        hanya_sertifikat([a for a in sys.argv[1:] if a != "--sertifikat"])
    else:
        main(sys.argv[1:])
