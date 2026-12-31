"""Tes pencocokan harga pembanding: python -X utf8 tests/test_pembanding.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import pembanding


def b(nama, satuan, harga, src, kel=""):
    return ["bahan", nama, kel, satuan, harga, src, 1, "", "", "", 0, -1]


def cek(judul, rows, harap):
    pembanding.hitung(rows, [])
    dapat = [x[1] for x in rows[0][12] or []]
    assert dapat == harap, f"{judul}: dapat {dapat}, harusnya {harap}"
    print("ok   ", judul)


cek("nama dan satuan sama, urut sumber", [b("Pasir Beton", "M3", 300, "P32"), b("Pasir Beton", "M3", 310, "CMH"), b("Pasir Beton", "M3", 290, "P326")], [1, 2])
cek("satu sumber satu slot, harga yang tengah", [b("Pasir Beton", "M3", 300, "P32")] + [b("Pasir Beton", "M3", h, "JBD") for h in (250, 400, 310)], [3])
cek("Perbup 55 dan 326 dihitung satu sumber", [b("Pasir Beton", "M3", 300, "P32"), b("Pasir Beton", "M3", 290, "B55"), b("Pasir Beton", "M3", 295, "P326")], [2])
cek("nama potongan dilengkapi kelompoknya", [b("Polos Diameter 10 mm", "Batang", 90, "P32", "Besi Beton"), b("Besi Beton Polos Uk. \u00d810 mm", "Batang", 95, "CMH")], [1])
cek("nama satu kata, kelompok lain tidak dipakai", [b("Polos", "Buah", 90, "P32", "Kaca"), b("Polos", "Buah", 95, "CMH", "Besi Beton")], [])
cek("0.7 m\u00b3 sama dengan 0,7 m3", [b("Tangki Toren Kapasitas 0.7 m\u00b3", "Unit", 90, "P33"), b("Tangki Toren kap. 0,7 m3", "Unit", 95, "JKB")], [1])
cek("pasir bukan pasir urug", [b("Pasir", "M3", 300, "P32"), b("Pasir Urug", "M3", 285, "CMH")], [])
cek("satuan berbeda tidak dipakai", [b("Pasir Beton", "M3", 300, "P32"), b("Pasir Beton", "Kg", 310, "CMH")], [])
cek("harga lebih dari 5 kali tidak dipakai", [b("Pasir Beton", "M3", 300, "P32"), b("Pasir Beton", "M3", 1600, "CMH")], [])
cek("ukuran terbalik tidak dipakai", [b("U-ditch 60 x 80", "Buah", 300, "P32"), b("U-ditch 80 x 60", "Buah", 310, "CMH")], [])
cek("minyak cat bukan cat minyak", [b("Minyak Cat", "Kg", 300, "P32"), b("Cat Minyak", "Kg", 310, "CMH")], [])
cek("pipa 1 1/4 bukan 1 inci", [b('Pipa Galvanis 1 ¼"', "Batang", 300, "P32"), b('Pipa Galvanis 1"', "Batang", 310, "CMH")], [])
rows = [b("Mortar", "Kg", 4900, "P32"), b("Mortar", "Kg", 113900, "CMH")]
pembanding.hitung(rows, [{"untuk": "Mortar", "satuan": "Kg", "toko": [["Toko A", "", 2200, "", ""]]}])
assert rows[0][12] == [[2, 0]] and rows[1][12] is None, rows
print("ok    harga toko dipakai, kecuali lebih dari 5 kali bedanya")
print("SEMUA LULUS")
