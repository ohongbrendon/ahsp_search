"""Tes pencocokan harga pembanding: python -X utf8 tests/test_pembanding.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import pembanding


def b(nama, satuan, harga, src):
    return ["bahan", nama, "", satuan, harga, src, 1, "", "", "", 0, -1]


def cek(judul, rows, harap):
    pembanding.hitung(rows, [])
    dapat = [x[1] for x in rows[0][12] or []]
    assert dapat == harap, f"{judul}: dapat {dapat}, harusnya {harap}"
    print("ok   ", judul)


cek("nama dan satuan sama, urut sumber", [b("Pasir Beton", "M3", 300, "P32"), b("Pasir Beton", "M3", 310, "KRW"), b("Pasir Beton", "M3", 290, "P326")], [2, 1])
cek("satuan berbeda tidak dipakai", [b("Pasir Beton", "M3", 300, "P32"), b("Pasir Beton", "Kg", 310, "KRW")], [])
cek("harga lebih dari 5 kali tidak dipakai", [b("Pasir Beton", "M3", 300, "P32"), b("Pasir Beton", "M3", 1600, "KRW")], [])
cek("ukuran terbalik tidak dipakai", [b("U-ditch 60 x 80", "Buah", 300, "P32"), b("U-ditch 80 x 60", "Buah", 310, "KRW")], [])
cek("minyak cat bukan cat minyak", [b("Minyak Cat", "Kg", 300, "P32"), b("Cat Minyak", "Kg", 310, "KRW")], [])
cek("pipa 1 1/4 bukan 1 inci", [b('Pipa Galvanis 1 ¼"', "Batang", 300, "P32"), b('Pipa Galvanis 1"', "Batang", 310, "KRW")], [])
rows = [b("Mortar", "Kg", 4900, "P32"), b("Mortar", "Kg", 113900, "KRW")]
pembanding.hitung(rows, [{"untuk": "Mortar", "satuan": "Kg", "toko": [["Toko A", "", 2200, "", ""]]}])
assert rows[0][12] == [[2, 0]] and rows[1][12] is None, rows
print("ok    harga toko dipakai, kecuali lebih dari 5 kali bedanya")
print("SEMUA LULUS")
