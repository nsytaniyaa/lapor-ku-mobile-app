# Appium Test — UI Automation LAPOR-KU

Ini script buat ngetes 3 alur utama aplikasi langsung dari layar HP (bukan lewat API kayak Robot Framework), pake Appium + WebdriverIO.

Kenapa dijalanin dari Windows, bukan dari WSL2? Karena Appium butuh Android SDK buat ngobrol sama device Android, dan virtualisasi Android di WSL2 itu ribet banget (nggak stabil buat emulator). Jadi solusinya: Appium jalan di Windows, nyambung ke HP fisik lewat ADB Wireless Debugging (WiFi, tanpa kabel USB). Backend-nya sendiri tetep jalan normal di WSL2/Docker kayak biasa.

## Yang perlu disiapin dulu

- Node.js udah keinstall di Windows
- Android Platform Tools (`adb`) — biasanya udah ada kalau pernah install Android Studio
- Appium server + driver UiAutomator2:
npm install -g appium
appium driver install uiautomator2
- HP dan laptop harus di WiFi yang sama, dan Wireless Debugging di HP harus nyala (Settings → Opsi Pengembang → Debug Nirkabel)

## Cara pairing HP (sekali doang per sesi, ulang kalau HP/laptop restart atau ganti WiFi)
adb pair <IP_HP>:<PORT_PAIRING>
adb connect <IP_HP>:<PORT_KONEKSI>
adb devices
IP dan port-nya keliatan di layar Debug Nirkabel HP kamu, beda tiap device.

## Sebelum jalanin test

1. Nyalain Appium server dulu di jendela terpisah, biarin nyala terus:
appium
2. Update `capabilities.js` — ganti `appium:udid` sesuai device kamu (hasil dari `adb devices`)
3. Update IP di `helpers.js` (`DEEP_LINK` dan `DEVICE`) sesuai jaringan yang lagi kepake
4. Pastiin HP lagi di halaman Login aplikasi (logout dulu manual kalau kepencet ke Home)

## Jalanin
node test-add-report.js
node test-delete-report.js
node test-validate-input.js
## Catatan penting

Pertama kali Appium install helper APK (`uiautomator2 server`) ke HP, kemungkinan besar bakal muncul peringatan keamanan dari HP (khususnya kalau pake ColorOS/MIUI, soalnya APK ini emang di-install di luar Play Store). Itu wajar — pilih "Tambahkan ke daftar izin", bukan "Hapus". APK-nya open source resmi dari project Appium, aman.
