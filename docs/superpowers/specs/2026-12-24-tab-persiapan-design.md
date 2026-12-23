# Tab Persiapan: simulasi biaya pekerjaan persiapan

Tanggal: 2026-12-24. Status: disetujui pengguna.

## Maksud

Mengisi data proyek sekali (ukuran bangunan, lahan, durasi, pekerja, nilai HPS), lalu mendapat perkiraan biaya
pekerjaan persiapan yang mengikuti aturan, dan memindahkannya ke tab RAB.

## Dasar aturan

| Aturan | Dipakai untuk |
|---|---|
| Perbup Bandung 33/2026 (HSPK) dan SE DJBK 47/2026 Lampiran VI (AHSP) | harga pagar, papan nama, kantor, rumah jaga, gudang, bouwplank |
| Perbup Bandung 32/2026 (SSH) | harga APD, rambu, personel, mobilisasi alat, dan lainnya |
| Permen PUPR 10/2021 Pasal 34 | tingkat risiko: HPS, jumlah pekerja, pesawat angkat; yang tertinggi menang |
| Permen PUPR 10/2021 Pasal 40, SE DJBK 47/2026 Lampiran III | 9 komponen SMKK dan jumlah minimumnya (Tabel III.1 dan III.2) |
| Permen PUPR 8/2023 Pasal 22, SE DJBK 47/2026 Lampiran III huruf C | SMKK pokok pekerjaan tersendiri, tanpa biaya umum dan keuntungan |
| Permen PUPR 8/2023 Lampiran A hal. 115 | isi biaya umum: listrik kantor dan dokumentasi termasuk di sini |
| Permen PUPR 8/2023 Lampiran A hal. 117-118 | mobilisasi lump sum dengan rincian, termasuk demobilisasi |
| Peraturan LKPP 3/2026 | HPS tidak boleh memuat biaya tak terduga, biaya lain-lain, dan PPh |

## Keputusan

- Pengguna: dokumentasi serta air dan listrik kerja tampil tetapi mati secara bawaan.
- Harga tanpa sumber dibiarkan kosong dan ditandai, tidak ditebak.
- Harga SSH ditulis di `persiapan.js` beserta halamannya; `tests/test_persiapan_harga.py` mencocokkannya dengan PDF.
- Setiap baris bisa dimatikan; volume dan harga bisa diganti.
- Mobilisasi masuk ke RAB sebagai satu baris lump sum; SMKK menjadi bagian tersendiri.
- Memindahkan ulang ke RAB mengganti baris hasil simulasi sebelumnya, bukan menggandakannya.

## Pendekatan yang tidak dipilih

- Template di tab RAB: lebih sederhana, tetapi volume tidak terhitung otomatis dan minimum SMKK tidak bisa diperiksa.
- SMKK sebagai persentase nilai proyek: tidak sesuai aturan, karena SMKK dihitung menurut kebutuhan dan dirinci.
