# Pencarian AHSP & HSPK (offline)

Mencari analisis harga satuan, lalu mengekspornya ke Excel atau PDF.

- AHSP: Lampiran VI SE DJBK No. 47/2026. Dokumen ini hanya memuat koefisien; harganya diisi dari sumber di bawah.
- HSPK: Lampiran I Perbup Bandung No. 33/2026 (koefisien dan harga).

Edisi sebelumnya (pilih **Edisi: TA 2026** atau **Semua edisi** di halaman; bawaannya TA 2027):

- AHSP: Lampiran VI SE DJBK No. 182/SE/Dk/2025 (`Lampiran-VI-AHSP-Bidang-Cipta-Karya-2025.pdf` di folder induk).
  Harganya diambil dulu dari HSPK dan SSH TA 2026, lalu dari sumber TA 2027 bila tidak ada (tertulis di tiap baris).
- HSPK: Lampiran I Perbup Bandung No. 327/2025 (perubahan HSPK TA 2026). Perbup ini hanya memuat analisis yang
  diubah mengikuti SE 182/2025; HSPK TA 2026 lengkap ada di Perbup 56/2025 yang belum dimasukkan.
- SSH: Perbup Bandung No. 326/2025 (perubahan SSH TA 2026), tampil di tab Harga bila kotak "TA 2026 dan daerah
  lain" dicentang. Perbup 55/2025 (SSH TA 2026 lengkap) belum dimasukkan.
- Kode yang sama di dua edisi bisa berarti pekerjaan yang berbeda (misalnya 2.2.1.3.9), jadi bandingkan judulnya.
- Salah ketik di PDF SE 182/2025 (koefisien "0272" pada 9.1.1.8) dibaca 0,272 dan diberi catatan.

## ASB (Analisis Standar Belanja)

Tombol **ASB** di tab Pekerjaan menampilkan ASB konstruksi dari Lampiran II Perbup 33/2026 (147 kegiatan, termasuk
rehab ringan/sedang/berat) dan, pada edisi TA 2026, Perbup 327/2025 (164 kegiatan). Rinciannya (pekerjaan HSPK x volume),
rekap, PPN, dan harga dibulatkan disalin dari PDF; harga ASB per satuan diambil dari baris terakhir rekap
(dibulatkan, per m2/m bila rekap membaginya dengan luas atau panjang). Varian rehab hanya berupa harga, karena
rinciannya tidak dicantumkan di Perbup. Kegiatan yang rinciannya tidak sama dengan rekap PDF diberi catatan.
ASB non-konstruksi (pelatihan, rapat, dsb.) belum dimasukkan. Pembacanya ada di `asb.py`.

## Cara pakai

1. Klik dua kali `index.html`. Tidak perlu internet atau server.
2. Ketik kata kunci (`plafon gypsum`) atau kode (`3.5.2`).
3. Klik satu hasil, lalu **Unduh Excel** atau **Unduh PDF**.
4. Untuk beberapa pekerjaan sekaligus, centang kotaknya, lalu pakai tombol di bilah bawah.

Salah ketik dikoreksi otomatis di kedua tab, misalnya `plapon gipsun` menjadi `plafon gipsum`.

Beton **site mix** = AHSP/HSPK 2.2.1.5.x (dicampur di lokasi dengan molen, "semi mekanis"). Bisa dicari dengan
`sitemix` atau mutu K (`sitemix k225`); padanannya `MUTU_K` di `index.html` (f'c = 0,083 x K, kelas terdekat).

Pekerjaan yang tidak ada di kedua PDF (misalnya perancah bambu) ada di `analisis_tambahan.json`: isi koefisiennya, lalu
jalankan `python build_index.py --cache`. Harganya terisi sendiri dan sumbernya ditandai di halaman, Excel, dan PDF.

Rumus di Excel hidup; sel kuning boleh diubah. Sumber harga tiap baris ada di kolom H.

## TKDN

Setiap analisis menampilkan perkiraan TKDN (di daftar hasil, di kolom TKDN tabel rincian, dan di Excel/PDF).

- Upah tenaga kerja dihitung 100%.
- Bahan memakai nilai tengah TKDN produk bersertifikat yang masih berlaku di daftar inventarisasi P3DN Kemenperin
  (tkdn.kemenperin.go.id), per jenis bahan. Rentang dan jumlah produknya terlihat bila kursor diarahkan ke angkanya.
- Komponen yang berupa pekerjaan HSPK lain memakai TKDN pekerjaan itu.
- Peralatan dan bahan tanpa data dihitung 0, jadi hasilnya batas bawah. Biaya umum dan keuntungan tidak dihitung.
- TKDN = nilai KDN (A+B+C) / D. Di Excel, sel TKDN tiap baris boleh diganti dengan nilai sertifikat produk yang
  dipakai (oranye = belum ada data); nilai KDN dan TKDN pekerjaan ikut berubah.

Ini perkiraan untuk estimasi. Untuk dokumen pengadaan pakai TKDN dari sertifikat produk yang benar-benar dipakai.

Memperbarui data TKDN (perlu internet, sekitar 10 menit):

    python ambil_tkdn.py          # semua jenis bahan
    python ambil_tkdn.py semen    # hanya jenis yang namanya mengandung "semen"
    python build_index.py --cache

Sertifikat TKDN yang masih berlaku per jenis bahan (perusahaan, produk/merek/tipe, TKDN, BMP, TKDN+BMP, masa berlaku,
LVI, ID basis data Kemenperin) tampil di kotak TKDN tiap analisis ("Sertifikat TKDN …", bisa dibuka) dan di sheet
"Sertifikat TKDN" pada Excel. Nomor sertifikat tidak tersedia di data publik situs Kemenperin; tautan perusahaan
membuka pencarian sertifikatnya di sana. Memperbarui daftar sertifikat saja:

    python ambil_tkdn.py --sertifikat
    python build_index.py --cache

Ringkasan per jenis ada di `tkdn.csv`, daftar produk yang dipakai di `tkdn_produk.csv`, sertifikat di `tkdn_sertifikat.csv`. Jenis bahan dan pola namanya
diatur di `JENIS` (`ambil_tkdn.py`).

## Mencari harga bahan, alat, dan upah

Buka tab **Harga bahan, alat & upah**, lalu ketik misalnya `semen`, `excavator`, atau `tukang`.

- Kategori: Bahan, Alat (dibedakan sewa dan beli), Upah pekerja, Barang lain (AC, elektronik, mebel, dan sejenisnya).
- Bawaannya harga Kab. Bandung TA 2027, ditambah barang yang tidak ada di sana (Alderon, plafon PVC, ACP, Hilti, Sika, dan
  sejenisnya). Tombol **Tambahan di luar Perbup** hanya menampilkan tambahan itu.
- Centang kotak di kanan untuk menampilkan juga harga Bandung TA 2026. Kalau barang tidak ada di harga TA 2027, harga TA 2026
  muncul sendiri.
- **Toko online** adalah nilai tengah penawaran Tokopedia atau harga distributor, bukan harga resmi. Pakai sebagai
  pembanding, lalu minta penawaran pemasok untuk RAB/HPS. Harga ini tidak dipakai di AHSP.
  Ubah atau tambah di `harga_toko.csv`, lalu jalankan `python build_index.py --cache`.
- **Dipakai di pekerjaan apa**: di atas tabel ada kotak berisi komponen AHSP/HSPK yang namanya cocok dengan kata kunci
  beserta kode pekerjaannya (mis. `gypsum` -> AHSP/HSPK 3.5.2.1, 3.5.2.6, 3.6.6.1). Baris harga yang dipakai langsung
  di suatu analisis juga diberi daftar "Dipakai di N pekerjaan". Klik kodenya untuk membuka rincian di tab Pekerjaan.
  Bawaannya hanya edisi TA 2027; centang kotak di kanan untuk ikut menampilkan TA 2026.
- Baris kuning: harga Perbup Bandung tampak janggal (lebih dari 5 kali beda dari daerah lain; daftarnya `JANGGAL` di `harga_padanan.py`).
- Kolom **Gambar** (hanya bahan) berisi foto contoh **jenis** barangnya; klik untuk memperbesar. Merek, ukuran, dan warnanya
  bisa berbeda dari barang di baris itu. Bahan yang jenisnya belum punya foto diberi tautan **Cari foto** (Google Gambar,
  perlu internet).
- Obat, makanan, honor kegiatan, dan perjalanan dinas tidak dimasukkan. Pembagian kategori ada di `KATEGORI` (`harga.py`).

### Tiga harga pembanding

Tiap bahan punya kolom **Pembanding 1-3**, **Rata-rata**, dan **Selisih** = (rata-rata - harga utama) / harga utama. Selisih
lebih dari 30% diberi warna kuning. Pembanding hanya untuk melihat; harga AHSP, HSPK, dan RAB tidak berubah.

- Urutannya: survei sendiri, toko di Jawa Barat, Kepgub Jawa Barat (harga Kab. dan Kota Bandung), Cimahi, Bandung TA 2026.
  Satuan dan ukurannya harus sama, dan satu sumber hanya mengisi satu kolom (bila harganya ada beberapa, diambil yang tengah).
  Pembanding bertanda "Nama mirip" berasal dari nama yang tidak persis sama, jadi periksa barangnya.
- **+ Pembanding** membuka formulir survei: toko, harga, tanggal, tautan/telepon/alamat, catatan. Mengubah atau menghapusnya lewat **Atur**
  atau **+ Pembanding** di baris yang sama.
- **sembunyikan** membuang pembanding yang tidak cocok; pembanding berikutnya naik. Tampilkan lagi lewat formulir yang sama.
- **Unduh Excel** / **Unduh PDF** memuat bahan yang dicentang, atau semua bahan hasil pencarian bila tidak ada yang dicentang. Di Excel,
  sel kuning boleh diubah; rata-rata dan selisihnya ikut berubah.
- Survei tersimpan di browser ini saja. **Simpan survei** membuat file .json untuk cadangan; **Buka survei** menambahkan isinya.

Dari 4.537 bahan Bandung TA 2027: 471 punya 3 pembanding atau lebih, 1.042 punya 2, 2.846 punya 1, dan 178 belum punya.
Perhatikan: 2.830 bahan hanya punya pembanding dari **Bandung TA 2026**. Penerbitnya sama dengan harga utama dan hampir semua harganya
tidak berubah (2.799 persis sama), jadi untuk bahan itu tetap perlu survei. Yang belum punya kebanyakan reagen laboratorium, bahan kimia
laundry, benih, dan hasil pekerjaan HSPK yang bukan barang.

Harga toko (1.484 bahan) dari empat belas toko dan pabrik Jawa Barat yang alamat dan harganya terbuka: Metrosteel dan Dunia Material (Bandung), Depo Bangunan gerai Bandung, Mitra
Hi Steel dan Optima Glass (Bekasi), serta PipaPedia (Kab. Bogor) untuk pipa dan sambungan PVC, PPR, dan HDPE (termasuk PPN, kecuali pipa HDPE). Beton pracetak dari
NIU Precast (Padalarang), Indoprecast, dan Pusat Precast (Kab. Bogor), harga pabrik belum termasuk ongkos kirim;
tanggal Pusat Precast adalah tanggal halamannya terakhir diperbarui (sebagian 2025). Hotmix dari Metrosteel, harga di pabrik belum angkut dan hampar.
Isi ulang APAR dari CV Indoraya Sembilan (Bekasi) dan parket jati dari Bermutu Indonesia (Cileunyi, Kab. Bandung).
Harga Depo Bangunan adalah harga normal (bukan promo) gerai Bandung; halaman produknya terbuka dengan gerai Tangerang Selatan,
jadi pilih dulu gerai Bandung sebelum mencocokkan harga atau stok.
Beton siap pakai dari Signal Readymix dan Pertha Mix (kantor di Kab. Bogor, harga untuk wilayah Bandung dan Cimahi). Bambu, dolken, dan
plywood dari Hojaya Kayu (Bandung). Harga Depo Bangunan adalah harga normal, bukan
harga promo. Harga Dunia Material memakai pesanan minimal (tertulis di keterangannya) dan belum tentu termasuk
ongkos kirim. Harga per kg semen, perekat, besi, pelat, dan wiremesh dihitung dari harga per zak, batang, atau lembar;
pasir dan kerikil per kg dari harga per m3 (1.400 dan 1.350 kg/m3). Harga BBM dan LPG adalah harga resmi Pertamina untuk Jawa Barat.
Harga pipa adalah pipa saja, tanpa sambungan; pipa PVC yang kelasnya tidak disebut memakai kelas AW, pipa HDPE memakai PN 10 (1/2 dan 3/4 inci: PN 16). Bahan yang paling sering dipakai tetapi
belum lengkap ada di `toko_belum_ada.csv` (dibuat ulang setiap build).

Menambah harga toko untuk semua pengguna: tambah baris di `harga_toko.csv`. Isi `untuk` dengan nama bahan persis seperti di tabel (beberapa
nama dipisah `|`), `satuan` yang sama, lalu `toko1`, `ket1` (merek/ukuran), `harga1`, `tautan1`, `tanggal1`, sampai toko ke-3. Lalu
jalankan `python build_index.py --cache`; nama yang tidak ketemu ditulis di layar. Harga yang bedanya lebih dari 5 kali dari harga utama tidak dipakai.

Standar harga yang hanya dipakai sebagai pembanding (tidak pernah mengisi AHSP, HSPK, atau RAB, dan tidak muncul di hasil pencarian):

- [Perbup Bandung 55/2025 (SSH TA 2026)](https://peraturan.bpk.go.id/Download/388143/Perbup%20Kab%20Bandung%20Nomor%2055%20-%20Tahun%202025.pdf)
- [Kepgub Jawa Barat 900/Kep.892-BPKAD/2025](https://jdih.jabarprov.go.id/page/eksekusi_download/32/2025KG00320892.pdf)
- [Perwal Cimahi 33/2025 (SHS TA 2026)](https://peraturan.bpk.go.id/Download/406598/Perwal%20Cimahi%20No%2033%20Tahun%202025.pdf)

Isinya sudah dibaca ke `sumber_harga/harga_daerah.json`; PDF-nya (sekitar 37 MB) tidak ikut di repo. Cara membaca ulang ada di awal
`harga_daerah.py`. Barang sama yang namanya jauh berbeda dipasangkan manual di `PASANGAN` (`pembanding.py`).

### Foto bahan

Foto di `gambar/` berasal dari Wikimedia Commons dan sudah diperkecil. Lisensinya CC0, domain publik, CC BY, atau CC BY-SA.
Pencipta, lisensi, dan halaman asal tiap foto ada di `gambar/sumber.js` dan tampil di bawah foto yang diperbesar;
keterangan itu harus ikut bila foto dibagikan.

Mengganti atau menambah foto: simpan `gambar/<id>.jpg` (sisi terpanjang sekitar 400 px), isi sumbernya di
`gambar/sumber.js`, dan untuk jenis baru tambah satu baris di `JENIS` (`gambar.js`). Lalu buka `tests/gambar.html`.

## Menyusun RAB (tab RAB / Estimasi biaya)

1. Buka tab **RAB / Estimasi biaya**, klik **+ Proyek baru**, beri nama (mis. *Pembangunan Kantor*).
2. Tambah pekerjaan: ketik kode atau nama di kotak "Tambah pekerjaan" lalu klik hasilnya, atau klik **+ RAB** di
   tab Pekerjaan (juga **Masukkan ke RAB** untuk semua yang dicentang). Pekerjaan masuk ke bagian yang bertanda
   "pekerjaan baru masuk ke sini"; buat bagian lain dengan **+ Bagian baru** (Pekerjaan Tanah, Struktur, Lantai 2, ...).
3. Isi volume. Boleh hitungan: `4*3,5*2`, `12 x 0,15`, `(3+4)*2`. Koma = desimal. Enter pindah ke volume berikutnya.
4. Jumlah, PPN (bawaan 11%, bisa diubah), total, dibulatkan ke bawah per Rp 1.000, terbilang, dan perkiraan TKDN
   gabungan dihitung langsung.
5. **Unduh Excel**: sheet RAB dengan rumus (volume x harga satuan) yang merujuk ke sheet analisa masing-masing,
   jadi mengubah harga bahan di sheet analisa ikut mengubah RAB. **Unduh PDF**: RAB dan rekapitulasinya.

RAB tersimpan otomatis di browser ini saja. Pakai **Simpan file** (.json) untuk cadangan atau pindah komputer, lalu
**Buka file** di komputer lain.

## Simulasi biaya persiapan (tab Persiapan & SMKK)

1. Isi data proyek di atas: ukuran bangunan dan lahan, lama pekerjaan, jumlah pekerja, dan nilai HPS.
2. Volume pagar, bouwplank, dan kebutuhan SMKK terhitung sendiri. Tingkat risiko (kecil, sedang, besar) mengikuti
   Permen PUPR 10/2021 Pasal 34 dan bisa dinaikkan, tidak bisa diturunkan.
3. Setiap baris bisa dimatikan; volume dan harga bisa diganti. Kosongkan kotaknya untuk kembali ke angka otomatis.
4. Kotak "Perlu diperiksa" memberi tahu bila SMKK di bawah minimum SE DJBK 47/2026 Lampiran III, bila ada baris yang
   dilarang di HPS (biaya tak terduga, lain-lain, PPh), atau bila biaya bisa terhitung dua kali.
5. **Masukkan ke RAB** mengisi bagian Pekerjaan Persiapan dan Penerapan SMKK. Bila diulang, hasil sebelumnya diganti.
   **Unduh Excel** dan **Unduh PDF** memuat sumber harga dan dasar aturan.

- Baris oranye belum punya harga di Perbup Bandung; isi dari survei. Jumlahnya masih kurang selama ada baris oranye.
- Dokumentasi, air kerja, dan listrik kerja mati secara bawaan. Dokumentasi dan listrik sudah termasuk biaya umum
  (Permen PUPR 8/2023 Lampiran A hal. 115).
- Luas kantor 12 m2, rumah jaga 4 m2, dan gudang 9 m2 adalah asumsi.
- Harga dan jumlah minimum tertulis di `persiapan.js`; ubah di sana bila aturan berganti.

## Sumber harga AHSP

Berurutan, yang pertama ketemu dipakai (PDF-nya ada di `sumber_harga/`):

1. `harga_manual.csv`, isian Anda sendiri
2. Perbup Bandung 33/2026 (HSPK TA 2027)
3. Perbup Bandung 32/2026 (Standar Harga Satuan TA 2027)

Perbup hanya dari Kabupaten Bandung. Komponen yang tidak ada di sana dibiarkan kosong.

Baris berlatar kuning di halaman perlu diperiksa: harga padanan (nama mirip), harga Perbup yang tampak janggal,
atau belum ada harganya. Biaya umum dan keuntungan 15%.

## Melengkapi harga yang kosong

Komponen berukuran yang ukurannya tidak ada di Perbup diberi harga dari seri barang yang sama (`SERI` di
`harga_padanan.py`): ukuran yang sama dipakai langsung, ukuran di antara dua ukuran diinterpolasi linier, di luar
rentang tidak ditebak. Tarif alat dari tabel di uraian SE 47/2026 ada di `TETAP`.

Padanan yang sudah diperiksa manual ada di `harga_padanan.py` (`PADANAN_CEK` dipakai paling akhir, hanya untuk
komponen yang tidak ketemu dengan cara lain). Yang sengaja tidak diisi: tanaman (ukuran di Perbup per tinggi/diameter,
di AHSP per volume polybag), AC, genset, trafo, dan pompa dengan kapasitas yang tidak ada di sumber mana pun.

1. Buka `komponen_tanpa_harga.csv` di Excel, isi kolom `harga` dan `sumber`.
2. Simpan sebagai `harga_manual.csv` di folder yang sama.
3. Jalankan `python build_index.py --cache`, lalu muat ulang halaman.

## Membangun ulang

    python -m pip install pymupdf
    python build_index.py --cache    # cepat, memakai hasil baca PDF di .cache
    python build_index.py            # baca ulang PDF, hanya jika PDF AHSP/Perbup 33 berganti

## Berkas

- `index.html`, `export.js`, `lib/`: halaman pencarian dan ekspor
- `koreksi.js`: koreksi salah ketik
- `rab.js`, `persiapan.js`: tab RAB dan tab Persiapan
- `pembanding.js`, `pembanding.py`: tiga harga pembanding (tampilan dan survei; pencocokan saat build)
- `gambar.js`, `gambar/`: foto contoh per jenis bahan dan sumbernya
- `tests/`: buka `tests/persiapan.html` (hitungan) `tests/pembanding.html` (harga pembanding), dan `tests/gambar.html` (foto bahan) di browser, jalankan `python tests/test_persiapan_harga.py` (harga)
- `data.js`, `harga.js`: data hasil build (analisis; daftar harga)
- `build_index.py`: membaca tabel PDF
- `harga_daerah.py`: pembaca standar harga Perbup Bandung 55/2025, Kepgub Jawa Barat, dan Perwal Cimahi untuk harga pembanding
- `harga_toko.csv`: harga barang bermerek dan harga pembanding dari toko, dengan tautan dan tanggal cek
- `toko_belum_ada.csv`: bahan yang paling sering dipakai tetapi pembandingnya belum lengkap
- `harga.py`, `harga_padanan.py`: pengisian harga dan daftar padanan nama yang diperiksa manual
- `tkdn.py`, `ambil_tkdn.py`, `tkdn.csv`, `tkdn_produk.csv`: perkiraan TKDN dan datanya

## Batasan

- HSPK 11.105 (tangki septik): di Perbup, Jumlah Harga Bahan hanya memuat baris pertama, sehingga harga F
  lebih rendah dari penjumlahan komponennya.
- Komponen berupa pekerjaan jadi (misalnya lantai kerja) memakai harga HSPK yang sudah termasuk biaya umum dan
  keuntungan, seperti cara Perbup 33/2026.
- Lampiran II Perbup 33/2026 (ASB) belum dimasukkan.
