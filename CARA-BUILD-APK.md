# Cara Bikin File `.apk` BargeDraft Survey lewat GitHub (Pemula Friendly)

Semua konfigurasi **Capacitor + GitHub Actions** sudah siap di folder ini.
Kamu **tidak perlu install Android Studio** di laptop — server GitHub yang akan membuat file `.apk` otomatis.

---

## Langkah 1: Buat Repository Baru di GitHub
1. Buka **https://github.com/new** (login dengan akun GitHub kamu).
2. Di kolom **Repository name**, isi misalnya: `bargedraft-survey`.
3. Pilih **Public** atau **Private** (bebas, keduanya gratis).
4. **Jangan** centang *Add a README file* / *.gitignore*.
5. Klik tombol hijau **Create repository**.
6. Salin alamat repository yang muncul (contoh: `https://github.com/NAMA_KAMU/bargedraft-survey.git`).

---

## Langkah 2: Kirim Project ke GitHub (Dari Laptop Ini)
Kamu tinggal kirim **link repository GitHub** tadi ke chat, nanti saya bantu jalankan perintah `git` untuk meng-upload semua file!
*(Saat pertama kali push, Windows akan memunculkan pop-up login GitHub — tinggal klik **Sign in with your browser**.)*

Atau jika mau jalankan sendiri di PowerShell dalam folder `barge-draft-app`:
```powershell
git init -b main
git add .
git commit -m "Initial commit BargeDraft Survey"
git remote add origin https://github.com/NAMA_KAMU/bargedraft-survey.git
git push -u origin main
```

---

## Langkah 3: Download File `.apk` & Install di HP Android
1. Buka halaman repository kamu di GitHub.
2. Klik tab **Actions** di bagian atas.
3. Klik workflow paling atas (**Build BargeDraft Android APK**), tunggu sampai ikonnya berubah jadi **centang hijau** (sekitar 2–4 menit).
4. Scroll ke bawah ke bagian **Artifacts**, klik **`BargeDraft-Survey-APK`** → file `.zip` akan ter-download.
5. Extract `.zip` tersebut untuk mendapatkan **`BargeDraft-Survey.apk`**.
6. Kirim ke HP Android (lewat WhatsApp / kabel data), tap untuk **Install** (izinkan *Install from unknown sources* jika diminta).

Selesai! Aplikasi langsung jalan **100% offline** di HP Android kamu.
