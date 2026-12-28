# Donut Kita

Fork pribadi dari [Donut Browser](https://github.com/donutbrowser/donutbrowser)
(AGPL-3.0) untuk mengelola akun. Mesin browser Wayfern tidak diubah.

## Bedanya dari Donut asli

- Nama aplikasi **Donut Kita**, identifier dan folder data terpisah
  (`DonutKita`), jadi bisa berdampingan dengan Donut asli — tidak perlu
  uninstall apa pun.
- **Update otomatis dimatikan** di fork ini, supaya rilis resmi tidak
  menimpa build ini.
- Daftar profil model **kartu** (tabel lama tetap bisa dipilih):
  avatar/foto profil yang bisa diganti dari file, nama besar, status akun
  manual, grup, terakhir dibuka, proxy/tanpa proxy, Launch/Stop.
- **Dashboard ringkasan**: total profil, sedang berjalan,
  checkpoint/bermasalah, jumlah grup.
- **Catatan per profil** (mis. nama-nama Page FB yang dikelola akun itu):
  tampil ringkas sebaris, klik untuk membuka, mode ringkas/lengkap,
  ikut tercari lewat pencarian dan Ctrl+K.
- **Bahasa Indonesia** sebagai bahasa bawaan untuk UI utama.
- Profil baru: halaman awal Google terisi otomatis.
- **Backup otomatis harian** metadata profil + pengaturan ke
  `<data>/backups/` (simpan 14 terakhir; folder browser tidak disalin,
  jadi aman saat profil berjalan) plus tombol "Backup sekarang".

## Cara mencoba dengan aman

1. Unduh ZIP portable dari artefak GitHub Actions
   "Donut Kita Windows", ekstrak ke folder baru (mis. `DonutKita-Portable`).
2. Jalankan `DonutKita.exe`. Datanya tersimpan di folder `data` di sebelah
   exe (mode portable), terpisah dari Donut asli.
3. Tes dulu dengan **profil dummy**. Donut asli dan profil aslinya tidak
   disentuh dan tidak perlu di-uninstall.

## Fase 2 (belum dikerjakan)

- Halaman utama + mesin pencari Google di dalam profil (saat ini baru
  halaman awal Google) dan grup ekstensi bawaan otomatis untuk profil baru.
- Backup folder browser penuh (saat ini metadata + pengaturan saja).
- Terjemahan Indonesia untuk seluruh dialog lanjutan (UI utama sudah).
