# LAPOR-KU

Aplikasi pelaporan masalah kampus, dibangun pakai arsitektur microservices di backend dan React Native (Expo) di sisi mobile. Ini project buat memenuhi tiga mata kuliah sekaligus — Microservices, Penjaminan Mutu Perangkat Lunak (SQA), dan Hybrid Programming — jadi selain aplikasinya harus jalan, ada juga bagian testing otomatis dan containerization yang sengaja dikerjain serius, bukan cuma tempelan.

Singkatnya, mahasiswa bisa lapor masalah di sekitar kampus (lampu mati, fasilitas rusak, dll) lengkap sama foto dan lokasi GPS, terus admin bisa pantau dan proses laporan itu dari dashboard-nya sendiri.

## Yang bisa dilakuin aplikasi ini

Kalau login sebagai mahasiswa:
- Daftar & login (pake JWT, bukan session biasa)
- Bikin laporan — isi judul, deskripsi, pilih kategori, ambil foto dari kamera/galeri, dan ambil koordinat GPS
- Edit laporan sendiri, tapi cuma selama statusnya masih "pending" — begitu admin mulai proses, laporannya kekunci dari edit
- Hapus laporan
- Kalau lagi nggak ada internet, laporan tetep bisa dibuat dan disimpen lokal (SQLite), nanti otomatis ke-sync begitu online lagi
- Kasih rating & ulasan buat laporan yang udah "resolved"
- Liat ulasan dari mahasiswa lain juga (community reviews)

Kalau login sebagai admin:
- Dashboard yang nunjukkin statistik — grafik laporan per bulan, per kategori, per status
- Bisa liat dan kelola semua laporan dari semua mahasiswa, ubah statusnya (pending → in_progress → resolved)
- Export laporan ke Excel per periode bulan/tahun
- Liat semua ulasan & rating yang masuk


## Arsitekturnya kayak gimana

Backend-nya dipecah jadi beberapa service kecil, bukan satu aplikasi gede:

```
                  ┌─────────────────┐
                  │   Mobile App    │
                  │  (React Native  │
                  │   / Expo Go)    │
                  └────────┬────────┘
                           │ HTTP
                  ┌────────▼────────┐
                  │   API Gateway   │  <- ini yang cek JWT & atur routing
                  │    (:3000)      │
                  └───┬────────┬────┘
            ┌─────────┘        └─────────┐
    ┌───────▼──────┐          ┌──────────▼───────┐
    │ Auth Service │          │  Report Service  │
    │   (:3001)    │          │     (:3002)      │
    └──────┬───────┘          └─────┬──────┬─────┘
           │                        │      │
    ┌──────▼───────┐                │      │ publish event
    │  PostgreSQL   │◄──────────────┘      │ "report.created"
    └───────────────┘                      │
                                           └───┐
                                        ┌──────▼───────┐
                                        │   ActiveMQ   │
                                        │(STOMP :61613)│
                                        └──────┬───────┘
                                               │ subscribe
                                      ┌────────▼─────────┐
                                      │ Notification     │
                                      │ Service (:3003)  │
                                      └──────────────────┘
```

Kenapa dipisah kayak gini? Soalnya ada dua pola komunikasi yang beda kebutuhannya:

- **Yang sinkron (langsung nunggu jawaban)** — kayak login atau ambil daftar laporan, itu lewat REST API biasa: mobile app manggil API Gateway, diteruskan ke service yang bersangkutan.
- **Yang asinkron (nggak perlu nunggu)** — misalnya pas ada laporan baru masuk, Report Service nggak perlu nunggu Notification Service selesai kirim notif dulu baru lanjut. Dia cukup "lempar" pesan ke ActiveMQ, terus lanjut kerjaannya sendiri. Notification Service yang bakal ambil pesan itu kapan pun dia siap. Jadi kalau misalnya Notification Service lagi down, Report Service tetep jalan normal — nggak ikut kena imbas.



## Teknologi yang dipake

| Bagian | Teknologi |
|---|---|
| Mobile | React Native (Expo SDK 54), TypeScript |
| Backend | Node.js 20, Express, TypeScript |
| Database | PostgreSQL 15 |
| Message Broker | ActiveMQ 5.18 (protokol STOMP) |
| Auth | JWT |
| Offline storage | SQLite (expo-sqlite) |
| Container | Docker & Docker Compose |
| Unit test | Jest, Supertest |
| Integration test | Robot Framework |
| UI automation test | Appium + WebdriverIO |
| Chart & export Excel | react-native-chart-kit, xlsx |

## Struktur folder
```
lapor-ku/
├── backend/
│   ├── api-gateway/          # gerbang masuk semua request, cek JWT
│   ├── auth-service/         # register, login, verifikasi token
│   ├── report-service/       # inti logic: CRUD laporan, kategori, status, feedback
│   └── notification-service/ # dengerin ActiveMQ, kirim notifikasi
├── mobile-app/                # aplikasi Expo-nya
├── docker/
│   └── README.md              # penjelasan config docker
├── docker-compose.yml          # satu file buat jalanin semuanya sekaligus
├── qa/
│   ├── robot-tests/            # integration test (level API)
│   └── appium-tests/           # UI automation test (level tampilan HP)
└── README.md
```

## Sebelum mulai

Yang perlu ada di komputer kamu:
- Docker & Docker Compose
- Node.js v20 ke atas (opsional, cuma dibutuhin kalau mau jalanin test di luar container)
- Expo Go terinstall di HP
- HP dan laptop harus nyambung ke jaringan WiFi yang sama

Satu hal yang penting dicatat: project ini dikembangin di **WSL2 (Ubuntu) di atas Windows**, dan Docker-nya native langsung di WSL2 (bukan Docker Desktop). Kalau dijalanin di environment lain (Mac, Linux native, atau Docker Desktop di Windows), kemungkinan besar bagian networking-nya (terutama buat nyambungin HP ke Metro bundler) perlu disesuaikan lagi — udah aku jelasin di bagian bawah.

## Cara jalanin

Clone dulu:
```bash
git clone https://github.com/nsytaniyaa/lapor-ku-mobile-app.git
cd lapor-ku-mobile-app
```

Terus tinggal satu perintah buat nyalain semuanya — postgres, activemq, 4 backend service, sampai Metro bundler-nya:
```bash
docker compose up -d
```

Cek semua container udah nyala:
```bash
docker compose ps
```

Semuanya harus status `Up` (postgres bakal nunjukkin `(healthy)`).

Terakhir, tes backend-nya bisa diakses atau nggak:
```bash
curl http://localhost:3000/health
```
Kalau balikannya JSON `{"status":"API Gateway berjalan", ...}`, berarti aman.

## Nyambungin ke HP fisik

Nah ini bagian yang paling ribet, jujur aja. Karena `mobile-app` dijalanin di dalam container dengan `network_mode: host` (biar cocok sama Docker native di WSL2), Metro bundler-nya numpang jaringan WSL2 — bukan langsung jaringan Windows. Jadi ada beberapa lapis yang perlu disambungin biar HP bisa nemu Metro-nya.

Kalau kamu jalanin ini di WSL2 kayak aku:

**1. Cari IP WSL2 dan IP Windows**
```bash
# di WSL2
hostname -I
```
```powershell
# di PowerShell Windows
ipconfig | findstr "IPv4"
```

**2. Bikin port forwarding dari Windows ke WSL2** (jalanin di PowerShell yang dibuka sebagai Administrator)
```powershell
netsh interface portproxy add v4tov4 listenport=3000 listenaddress=0.0.0.0 connectport=3000 connectaddress=<IP_WSL2>
netsh interface portproxy add v4tov4 listenport=3001 listenaddress=0.0.0.0 connectport=3001 connectaddress=<IP_WSL2>
netsh interface portproxy add v4tov4 listenport=3002 listenaddress=0.0.0.0 connectport=3002 connectaddress=<IP_WSL2>
netsh interface portproxy add v4tov4 listenport=8081 listenaddress=0.0.0.0 connectport=8081 connectaddress=<IP_WSL2>
```

**3. Buka portnya di firewall Windows**
```powershell
netsh advfirewall firewall add rule name="LaporKu Backend" dir=in action=allow protocol=TCP localport=3000,3001,3002
netsh advfirewall firewall add rule name="LaporKu Metro" dir=in action=allow protocol=TCP localport=8081
```

**4. Kasih tau Metro alamat IP Windows yang bener**, biar QR code yang dia generate itu bener-bener bisa dijangkau HP. Edit `docker-compose.yml`, di bagian service `mobile-app`:
```yaml
environment:
  REACT_NATIVE_PACKAGER_HOSTNAME: <IP_WINDOWS>
```
lalu restart:
```bash
docker compose up -d mobile-app
```

**5. Update juga IP di kode mobile app** (`mobile-app/src/config/api.ts`):
```typescript
export const API_BASE_URL = 'http://<IP_WINDOWS>:3000';
```

**6. Buka Expo Go di HP, scan QR yang muncul di log:**
```bash
docker logs lapor-ku-mobile --tail=30
```

Kalau dijalanin di Mac/Linux native atau Docker Desktop, ini semua nggak perlu — tinggal pastiin HP dan laptop satu jaringan, terus pake IP LAN laptop biasa aja buat `api.ts` dan waktu scan QR. Kemungkinan `network_mode: host` juga perlu diganti jadi port mapping biasa (`ports:`), tergantung dukungan platform Docker-nya.

**Heads up:** IP WSL2 dan IP Windows itu bisa berubah tiap kali laptop restart, ganti WiFi, atau bahkan kadang tanpa sebab jelas. Kalau tiba-tiba HP nggak bisa connect padahal kemarin bisa, coba cek dulu apa IP-nya masih sama — kalau beda, ulangi langkah 1–5 dengan IP yang baru. Ini kejadian berkali-kali pas development, jadi bukan hal aneh kalau nemu masalah yang sama.

## Akun buat testing

| Role | Email | Password |
|---|---|---|
| Admin | admin@lapor-ku.com | AdminLapor123 |
| Mahasiswa | daftar sendiri lewat halaman Register di app | — |

## Cara jalanin testing

Ada tiga lapis testing di project ini, masing-masing ngecek hal yang beda.

### 1. Unit Test (Jest)

Ini yang paling "dalam" — ngetes fungsi-fungsi di controller satu-satu, langsung ke kodenya.

```bash
cd backend/auth-service && npm install && npm test
cd backend/report-service && npm install && npm test
```

Hasil terakhir: 14 test case di auth-service (semua pass, coverage 100%), 39 test case di report-service (semua pass, coverage gabungan 93.08%). Threshold minimal yang diminta 70%, jadi ini jauh di atasnya.

### 2. Integration Test (Robot Framework)

Ini ngetes alur lewat API beneran — jalan langsung ke backend yang lagi nyala, bukan mock.

Pastiin backend udah jalan dulu (`docker compose up -d`), terus:
```bash
pip3 install robotframework robotframework-requests --break-system-packages
cd qa/robot-tests
robot --outputdir ../results lapor_ku_api.robot
```

26 test case, semua pass. Nyakup autentikasi, CRUD laporan, cek hak akses admin vs mahasiswa, alur status laporan, sampe seluruh proses feedback/rating.

Beberapa test case butuh akun admin udah ada duluan di database. Kalau kebetulan volume Docker-nya baru di-reset (jadi database kosong lagi), akun admin perlu dibikin ulang manual dulu lewat `psql` sebelum Robot Framework dijalanin — kalau nggak, test yang butuh akses admin bakal gagal semua, bukan karena bug di kode.

### 3. UI Automation Test (Appium)

Ini yang paling "luar" — beneran ngetes tampilan di layar HP, bukan cuma API.

Setup-nya agak beda, dijelasin lengkap di `qa/appium-tests/README.md`. Intinya Appium ini dijalanin dari sisi Windows (bukan dari WSL2), soalnya emulator Android susah jalan stabil di WSL2. Solusinya, Appium nyambung langsung ke HP fisik lewat ADB Wireless Debugging (WiFi), sementara backend-nya tetep jalan seperti biasa di WSL2/Docker.

3 skenario yang diuji: tambah laporan, hapus laporan, dan validasi input kosong — semuanya pass.

## Beberapa keputusan & keterbatasan yang aku sadar

Nulis ini biar jelas mana yang emang keputusan sadar, mana yang jadi PR ke depannya:

- **Foto disimpen sebagai Base64 langsung di database**, bukan diupload ke storage terpisah. Ini pilihan cepat buat skala tugas kuliah — kalau buat produksi beneran, jelas nggak ideal karena database bakal makin gede seiring banyaknya laporan yang masuk.
- **`network_mode: host` di container mobile-app cuma jalan mulus di Docker native Linux** (termasuk WSL2). Kalau dijalanin di Docker Desktop Windows/Mac, kemungkinan perlu disesuaikan konfigurasi jaringannya.
- **Tabel `feedbacks` di database dibikin manual**, bukan lewat kode migrasi otomatis kayak tabel lain. Jadi kalau volume database-nya di-reset dari nol, tabel ini perlu dibuat ulang manual. Ini technical debt yang ketauan pas development, belum sempet dibenerin permanen.
- **Appium jalan dari Windows, bukan WSL2** — bukan karena males, tapi karena virtualisasi Android emulator di WSL2 itu emang dikenal susah stabil tanpa akselerasi hardware penuh. Jalur lewat ADB Wireless Debugging ke device fisik ternyata jadi solusi yang lebih works.

## Yang ngerjain

Nasyaa — Informatika, Universitas Muhammadiyah Karanganyar
