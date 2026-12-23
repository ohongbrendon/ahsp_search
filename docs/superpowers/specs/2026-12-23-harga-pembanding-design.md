# Harga bahan dengan 3 harga pembanding

Tanggal: 2026-12-23. Status: menunggu persetujuan.

## Maksud

Di tab **Harga bahan, alat & upah**, setiap bahan menampilkan **3 harga pembanding** di samping harga utamanya,
supaya bisa dipakai sebagai survei harga pasar untuk dasar HPS/RAB (yang lazimnya meminta minimal 3 sumber).
Hasilnya bisa diunduh ke Excel dan PDF sebagai lampiran survei harga.

Masalah yang mendasari: data sekarang hampir tidak pernah memberi 3 pembanding. Dari 4.537 bahan Bandung TA 2027
(sumber P32/P33), dengan pencocokan nama + satuan, 41% tidak punya pembanding sama sekali dan hanya 2-4% punya 3
(pembanding: Bandung TA 2026, Karawang, Salatiga, NTB, Banyumas, toko online). Karena itu pembanding datang dari
tiga jalur:

1. **Otomatis dari data yang sudah ada** (Perbup/Perwal/SHS daerah lain, harga toko online).
2. **Harga toko online yang dicarikan** untuk bahan yang paling sering dipakai, masing-masing 3 toko.
3. **Isian survei sendiri**: pengguna mengisi harga dari pemasok/toko yang dihubunginya.

## Sasaran

- Kolom **Pembanding 1-3**, **Rata-rata**, dan **Selisih %** (rata-rata terhadap harga utama) pada baris bahan di
  tab Harga. Selisih lebih dari 30% (naik atau turun) diberi latar kuning.
- Di bawah setiap angka pembanding, sumbernya ditulis kecil (mis. "Karawang, Perbup 28/2025, hal. 12",
  "Toko X, Tokopedia, dicek 2026-12-23", "Survei: CV Y, 0812..., 2026-12-20"), dengan tautan bila ada.
- Tombol **+ Pembanding** di setiap baris bahan untuk isian survei sendiri: nama toko/pemasok, harga, tanggal,
  tautan atau no. telepon/alamat, catatan. Bisa diubah dan dihapus.
- Isian survei tersimpan di browser (localStorage) dan bisa **Simpan file** / **Buka file** (.json), meniru cara RAB
  (`rab.js`).
- [harga_toko.csv](../../../harga_toko.csv) bisa memuat 3 toko per barang (nama toko, harga, tautan) selain nilai
  tengahnya.
- Harga toko online dicarikan untuk **150 bahan** yang paling sering dipakai di analisis AHSP/HSPK TA 2027 dan
  pembandingnya kurang dari 3, masing-masing 3 toko, barang yang sama spesifikasi dan satuannya.
- **Unduh Excel** dan **Unduh PDF** di tab Harga untuk baris yang dicentang (atau semua hasil pencarian bila tidak
  ada yang dicentang): tabel survei harga dengan harga utama, 3 pembanding beserta sumbernya, rata-rata, selisih.
  Di Excel, rata-rata dan selisih berupa rumus hidup dan sel harga pembanding boleh diubah (kuning), seperti ekspor
  analisis yang sudah ada.

## Bukan sasaran

- Harga pembanding **tidak** mengubah harga AHSP/HSPK maupun RAB (sama seperti harga toko online sekarang).
- Tidak ada pembanding untuk upah, alat, dan "barang lain"; hanya kategori **bahan**.
- Tidak ada pengambilan harga toko otomatis dari halaman (halaman tetap offline). Harga toko dicari saat
  pengembangan dan disimpan di CSV.
- Isian survei tidak dibagikan antar komputer kecuali lewat file .json.

## Anti-sasaran (gagal walau "jalan")

- Membandingkan barang yang ukuran, mutu, atau satuannya berbeda (mis. besi 10 mm dengan 12 mm, semen 40 kg
  dengan 50 kg). Lebih baik kosong ("–") daripada pembanding yang salah.
- Mengisi slot kosong dengan tebakan atau harga hasil interpolasi.
- Halaman menjadi lambat saat mengetik di tab Harga.

## Batasan

- Halaman berjalan offline dari `file://`, tanpa server; data dibuat oleh `build_index.py` ke `harga.js`.
- Gaya kode mengikuti yang ada: JavaScript ES5 tanpa framework, ExcelJS dan jsPDF di `lib/`.
- Penyeragaman nama memakai `norm()`, `unit()`, dan `LOOSE` di `harga.py`; jangan buat aturan pencocokan baru yang
  lebih longgar dari pencocokan "padanan" yang sudah dipakai `Prices.find`.

## Pendekatan yang dipertimbangkan

1. **Pembanding otomatis saja** dari data yang ada. Cepat, tapi 41% bahan tanpa pembanding dan hanya 2-4% punya 3;
   tidak memenuhi tujuan survei harga.
2. **Otomatis + isian survei sendiri.** Sesuai praktik survei HPS (menghubungi pemasok); kekurangan dilengkapi
   pengguna.
3. **Otomatis + harga toko online yang dicarikan** untuk bahan terbanyak dipakai. Terisi tanpa kerja manual tapi
   hanya untuk sebagian barang, cepat basi, dan situs toko sering memblokir pencarian otomatis.

**Dipilih: gabungan 2 dan 3** (keputusan pengguna).

## Keputusan rinci

Keputusan pengguna:
- Pembanding ditampilkan sebagai kolom di tab Harga, dengan sumber di bawah angkanya; rata-rata dan selisih %,
  kuning di atas 30%; ikut ke Excel/PDF; harga_toko.csv memuat 3 toko per barang.
- Pembanding otomatis hanya bila nama dan satuan cocok (aturan penyeragaman yang ada); kurang dari 3 diberi "–".
- Isian survei sendiri dan harga toko online yang dicarikan, keduanya dibuat.
- **Harga toko online hanya dari penjual di Jawa Barat.** Bila tidak ada penjual Jawa Barat dengan barang yang sama,
  barang itu dilewati (masuk `toko_belum_ada.csv`). Kota penjual ditulis di keterangan.
- **Produk bermerek boleh** menjadi pembanding barang yang di Perbup ditulis umum, asal spesifikasi dan satuannya
  sama (mis. Semen Tiga Roda 50 kg untuk "Semen Portland 50 kg"). Merek ditulis di keterangan; 3 toko boleh berbeda
  merek.

Keputusan saya (boleh dikoreksi):
- **Urutan pengisian slot** bila pembanding lebih dari 3: survei sendiri → toko online (per toko) → Bandung TA 2026 →
  Karawang → Salatiga → NTB → Banyumas. Survei sendiri didahulukan karena itu yang paling sah untuk HPS; Perbup
  daerah lain dan tahun lain paling jauh dari harga pasar Kab. Bandung saat ini.
- Satu sumber Perbup boleh mengisi lebih dari satu slot hanya bila barisnya memang berbeda (mis. NTB punya dua harga
  aspal). Satu toko online hanya mengisi satu slot.
- Pencocokan otomatis memakai tingkat "persis" (`norm` sama + `unit` sama) dan tingkat "padanan" (angka sama,
  beda kata hanya kata di `LOOSE`, kemiripan >= 0,5), sama seperti `Prices.find`. Pembanding padanan ditandai
  "nama mirip" di keterangannya.
- Pembanding dihitung saat build (Python) dan disimpan di `harga.js` per baris bahan (daftar indeks baris harga
  lain), bukan dicari di browser, supaya pengetikan tetap cepat. Isian survei digabung di browser.
- Isian survei dikunci dengan nama barang dinormalkan + satuan (bukan indeks baris), supaya tetap menempel setelah
  `build_index.py` dijalankan ulang.
- Baris bahan yang harganya sendiri bukan dari Bandung (barang "tambahan" dari daerah lain atau toko) tetap mendapat
  pembanding dari sumber selain sumbernya sendiri.
- 150 bahan teratas diurutkan menurut jumlah analisis AHSP/HSPK TA 2027 yang memakainya. Format CSV: tetap satu
  baris per barang, ditambah kolom `toko1;harga1;tautan1;toko2;harga2;tautan2;toko3;harga3;tautan3`. Kolom `harga`
  tetap nilai tengah. Barang yang sudah ada di Perbup Bandung boleh masuk CSV ini; baris CSV untuk barang itu
  dipakai hanya sebagai pembanding dan tidak ditampilkan sebagai baris harga tersendiri bila namanya sama dengan
  baris Bandung (perlu kolom penanda, mis. `untuk` = nama barang Bandung yang dibandingkan).
- Bila toko tidak bisa ditemukan untuk suatu barang (tidak ada yang sama spesifikasinya), barang itu dilewati dan
  dicatat, bukan diisi dengan barang yang mirip.
- Selisih % = (rata-rata pembanding − harga utama) / harga utama. Rata-rata dari pembanding yang ada (1-3).
- README diperbarui (bagian "Mencari harga bahan, alat, dan upah").
- **Tingkat "padanan" hanya pencocokan `norm`/`LOOSE`** dengan satuan sama, tanpa tabel PADANAN, PADANAN_CEK, SERI,
  TETAP, maupun pemetaan hasil `learn()`: tabel-tabel itu memakai faktor konversi atau interpolasi, yang melanggar
  anti-sasaran. Berbeda dari `Harga.find`, pembanding boleh dari sumber mana saja (bukan hanya LOKAL).
- **Pembanding otomatis bisa disembunyikan** per barang (tombol kecil "sembunyikan" di bawah angkanya), supaya
  pencocokan yang salah tidak ikut ke lampiran. Daftar yang disembunyikan disimpan bersama isian survei (localStorage
  dan file .json) dan ikut dihormati saat ekspor; slotnya diisi pembanding berikutnya.
- **Baris lama harga_toko.csv** (nilai tengah N penawaran tanpa nama toko) dihitung satu slot, berlabel "Toko online,
  nilai tengah N penawaran", hanya bila barisnya tidak punya kolom toko1-3. Baris dengan toko1-3 mengisi satu slot per
  toko. Kaitan baris CSV ke barang Bandung: lewat kolom `untuk` bila diisi (diperiksa tangan, tanpa pencocokan
  nama), selain itu lewat pencocokan `norm`/`unit` biasa.
- **Pencarian 150 harga toko dikerjakan Claude** dengan pencarian web saat pengembangan. Yang tidak bisa ditemukan
  atau terblokir dilewati dan dicatat di `toko_belum_ada.csv` (nama barang, satuan, alasan) untuk dilengkapi pengguna
  lewat isian survei.

## Diserahkan ke pembangun

- Tata letak persis kolom dan formulir isian di layar sempit.
- Bentuk persis data pembanding di `harga.js` dan nama kunci localStorage.
- Cara mencari harga toko (situs, kata kunci), selama setiap harga punya nama toko, tautan, dan tanggal cek.
- Tata letak lembar Excel/PDF survei harga, mengikuti gaya ekspor yang ada di `export.js`.
