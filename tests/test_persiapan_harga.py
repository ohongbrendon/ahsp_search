"""Cocokkan harga di persiapan.js dengan PDF Perbup 32/2026. Jalankan: python tests/test_persiapan_harga.py"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
import harga  # noqa: E402


def main():
    with open(os.path.join(ROOT, "persiapan.js"), encoding="utf-8") as f:
        refs = re.findall(r'ssh\("([^"]+)", (\d+), (\d+)', f.read())
    have = {(re.sub(r"\s+", " ", n).strip(), int(h), int(p)) for _, n, _, p, h, _ in harga.read_ssh("P32")}
    # kolom satuan "Orang / Bulan" terpotong di PDF, jadi "Orang" menempel di nama barang
    bad = [r for r in refs if not {(r[0], int(r[1]), int(r[2])), (r[0] + " Orang", int(r[1]), int(r[2]))} & have]
    for r in bad:
        print("TIDAK COCOK:", r)
    print(f"{len(refs) - len(bad)} dari {len(refs)} harga cocok dengan PDF")
    return 1 if bad or not refs else 0


if __name__ == "__main__":
    sys.exit(main())
