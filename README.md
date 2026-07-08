# LAPOR-KU — Sistem Pelaporan Masalah Kampus

Sistem pelaporan masalah berbasis arsitektur microservices dengan aplikasi mobile
(React Native/Expo) sebagai antarmuka pengguna. Proyek ini dikembangkan untuk
memenuhi Tugas Akhir/UAS pada mata kuliah:

- **Microservices** — arsitektur backend, komunikasi antar-service (sinkron & asinkron)
- **Software Quality Assurance (SQA)** — unit testing, integration testing, test plan & execution report
- **Hybrid Programming** — pengembangan aplikasi mobile lintas platform dengan React Native/Expo

---

## Daftar Isi

1. [Fitur Utama](#fitur-utama)
2. [Arsitektur Sistem](#arsitektur-sistem)
3. [Tech Stack](#tech-stack)
4. [Struktur Folder](#struktur-folder)
5. [Prasyarat](#prasyarat)
6. [Instalasi & Menjalankan Sistem](#instalasi--menjalankan-sistem)
7. [Menghubungkan Aplikasi Mobile (HP Fisik)](#menghubungkan-aplikasi-mobile-hp-fisik)
8. [Akun untuk Testing](#akun-untuk-testing)
9. [Menjalankan Automated Testing](#menjalankan-automated-testing)
10. [Keputusan Desain & Keterbatasan yang Disadari](#keputusan-desain--keterbatasan-yang-disadari)

---

## Fitur Utama

**Mahasiswa:**
- Registrasi & login (JWT authentication)
- Buat laporan masalah lengkap dengan foto (kamera/galeri), lokasi GPS, dan kategori
- Edit laporan (selama masih berstatus `pending`)
- Hapus laporan
- Mode offline: laporan tersimpan lokal (SQLite) saat tanpa koneksi, auto-sync saat online kembali
- Beri rating & ulasan (feedback) untuk laporan yang sudah `resolved`
- Lihat ulasan komunitas dari pengguna lain

**Admin:**
- Dashboard statistik (grafik laporan per bulan, per kategori, per status)
- Kelola seluruh laporan lintas pengguna (ubah status: pending → in_progress → resolved)
- Export laporan ke Excel per periode (bulan/tahun)
- Lihat seluruh ulasan & rating dari pengguna

---

## Arsitektur Sistem
┌─────────────────┐
                      │   Mobile App    │
                      │  (React Native  │
                      │   / Expo Go)    │
                      └────────┬────────┘
                               │ HTTP
                      ┌────────▼────────┐
                      │   API Gateway   │  ← verifikasi JWT, routing
                      │    (:3000)      │
                      └───┬────────┬────┘
                ┌─────────┘        └─────────┐
        ┌───────▼──────┐          ┌──────────▼───────┐
        │ Auth Service │          │  Report Service   │
        │   (:3001)    │          │     (:3002)       │
        └──────┬───────┘          └─────┬──────┬──────┘
               │                         │      │
        ┌──────▼───────┐                 │      │ publish
        │  PostgreSQL   │◄────────────────┘      │ "report.created"
        └───────────────┘                        │
                                            ┌──────▼───────┐
                                            │   ActiveMQ    │
                                            │  (STOMP :61613)│
                                            └──────┬───────┘
                                                   │ subscribe
                                          ┌────────▼─────────┐
                                          │ Notification      │
                                          │ Service (:3003)   │
                                          └───────────────────┘
**Pola komunikasi:**
- **Sinkron (REST/HTTP)** — Mobile App ↔ API Gateway ↔ Auth/Report Service
- **Asinkron (Message Queue)** — Report Service mempublikasikan event ke ActiveMQ,
  Notification Service mengonsumsi secara independen (decoupled, tahan terhadap
  downtime salah satu service)

---

## Tech Stack

| Layer | Teknologi |
|---|---|
| Mobile App | React Native (Expo SDK 54), TypeScript |
| Backend | Node.js 20, Express.js, TypeScript |
| Database | PostgreSQL 15 |
| Message Broker | Apache ActiveMQ 5.18 (protokol STOMP) |
| Auth | JWT (JSON Web Token) |
| Offline Storage | SQLite (expo-sqlite) |
| Containerization | Docker & Docker Compose |
| Unit Testing | Jest, Supertest |
| Integration Testing | Robot Framework (RequestsLibrary) |
| Charting & Export | react-native-chart-kit, xlsx |

---

## Struktur Folder
lapor-ku/
├── backend/
│   ├── api-gateway/          # Reverse proxy + JWT verification
│   ├── auth-service/         # Registrasi, login, verifikasi token
│   ├── report-service/       # CRUD laporan, kategori, status, feedback
│   └── notification-service/ # Consumer ActiveMQ, notifikasi asinkron
├── mobile-app/                # React Native / Expo app
├── docker/
│   └── README.md              # Referensi konfigurasi Docker
├── docker-compose.yml          # Orkestrasi seluruh sistem (1 perintah)
├── qa/
│   └── robot-tests/            # Integration test (Robot Framework)
└── README.md                   # Dokumen ini
---

## Prasyarat

Sebelum menjalankan sistem ini, pastikan sudah terinstall:

- **Docker & Docker Compose** (`docker --version`, `docker compose version`)
- **Node.js v20+** (hanya diperlukan jika ingin menjalankan test secara lokal di luar container)
- **Expo Go** terinstall di HP (Android/iOS) — untuk mencoba aplikasi mobile
- HP dan komputer/laptop **berada di jaringan WiFi yang sama**

> **Catatan lingkungan pengembangan:** Sistem ini dikembangkan dan diuji di atas
> **WSL2 (Ubuntu) di Windows**, dengan Docker Engine native (bukan Docker Desktop).
> Jika dijalankan di lingkungan lain (macOS/Linux native/Docker Desktop Windows),
> langkah pada bagian [Menghubungkan Aplikasi Mobile](#menghubungkan-aplikasi-mobile-hp-fisik)
> mungkin perlu disesuaikan — lihat catatan di bagian tersebut.

---

## Instalasi & Menjalankan Sistem

### 1. Clone repository

```bash
git clone https://github.com/nsytaniyaa/lapor-ku-mobile-app.git
cd lapor-ku-mobile-app
```

### 2. Jalankan seluruh sistem dengan satu perintah

```bash
docker compose up -d
```

Perintah ini akan menjalankan **7 container** sekaligus:
- `postgres` — database
- `activemq` — message broker
- `auth-service`, `report-service`, `notification-service`, `api-gateway` — backend microservices
- `mobile-app` — Metro bundler (Expo)

### 3. Verifikasi semua service berjalan

```bash
docker compose ps
```

Pastikan semua service berstatus `Up` (postgres akan menunjukkan `(healthy)`).

### 4. Cek backend dapat diakses

```bash
curl http://localhost:3000/health
```

Harus mengembalikan JSON `{"status":"API Gateway berjalan", ...}`.

---

## Menghubungkan Aplikasi Mobile (HP Fisik)

Karena `mobile-app` di-container-kan dengan `network_mode: host` (agar kompatibel
dengan Docker native di WSL2), Metro bundler akan langsung menumpang jaringan
host WSL2 — bukan jaringan Windows secara langsung. Berikut langkah untuk
menjembataninya:

### Jika menjalankan di WSL2 (Windows)

**1. Cari IP WSL2 dan IP Windows:**

```bash
# Di WSL2 — cek IP WSL2
hostname -I
```

```powershell
# Di PowerShell Windows — cek IP Windows di jaringan WiFi/hotspot aktif
ipconfig | findstr "IPv4"
```

**2. Buat port forwarding dari Windows ke WSL2** (jalankan di PowerShell **Administrator**):

```powershell
netsh interface portproxy add v4tov4 listenport=3000 listenaddress=0.0.0.0 connectport=3000 connectaddress=<IP_WSL2>
netsh interface portproxy add v4tov4 listenport=3001 listenaddress=0.0.0.0 connectport=3001 connectaddress=<IP_WSL2>
netsh interface portproxy add v4tov4 listenport=3002 listenaddress=0.0.0.0 connectport=3002 connectaddress=<IP_WSL2>
netsh interface portproxy add v4tov4 listenport=8081 listenaddress=0.0.0.0 connectport=8081 connectaddress=<IP_WSL2>
```

**3. Izinkan port di Windows Firewall:**

```powershell
netsh advfirewall firewall add rule name="LaporKu Backend" dir=in action=allow protocol=TCP localport=3000,3001,3002
netsh advfirewall firewall add rule name="LaporKu Metro" dir=in action=allow protocol=TCP localport=8081
```

**4. Set environment variable Metro agar broadcast IP Windows yang benar:**

Edit `docker-compose.yml`, pada service `mobile-app`, sesuaikan:
```yaml
environment:
  REACT_NATIVE_PACKAGER_HOSTNAME: <IP_WINDOWS>
```
Lalu jalankan ulang: `docker compose up -d mobile-app`

**5. Update `mobile-app/src/config/api.ts`** agar aplikasi mengarah ke IP Windows:
```typescript
export const API_BASE_URL = 'http://<IP_WINDOWS>:3000';
```

**6. Scan QR code** yang muncul di log Metro:
```bash
docker logs lapor-ku-mobile --tail=30
```
Buka Expo Go di HP → scan QR tersebut.

> ⚠️ **Catatan penting:** IP WSL2 dan IP Windows dapat **berubah setiap restart**.
> Jika koneksi gagal setelah restart laptop, ulangi langkah 1–5 dengan IP yang baru.

### Jika menjalankan di macOS/Linux native atau Docker Desktop

Tidak perlu port forwarding — cukup pastikan HP dan komputer di jaringan yang
sama, lalu gunakan IP LAN komputer langsung di `api.ts` dan saat scan QR.
`network_mode: host` mungkin perlu diganti ke port mapping biasa (`ports:`)
tergantung dukungan platform Docker yang dipakai.

---

## Akun untuk Testing

| Role | Email | Password |
|---|---|---|
| Admin | `admin@lapor-ku.com` | `AdminLapor123` |
| Mahasiswa | *(buat baru via halaman Register di aplikasi)* | — |

---

## Menjalankan Automated Testing

### Unit Test (Jest)

```bash
cd backend/auth-service && npm install && npm test
cd backend/report-service && npm install && npm test
```

Hasil saat ini: **53 test case**, seluruhnya *passed*, coverage >90% pada
seluruh controller yang diuji.

### Integration Test (Robot Framework)

Pastikan seluruh backend sudah berjalan (`docker compose up -d`), lalu:

```bash
pip3 install robotframework robotframework-requests --break-system-packages
cd qa/robot-tests
robot --outputdir ../results lapor_ku_api.robot
```

Hasil saat ini: **26 test case**, seluruhnya *passed*. Mencakup: autentikasi,
CRUD laporan, otorisasi role admin, alur status laporan (pending → in_progress
→ resolved), dan seluruh siklus feedback/rating.

> Beberapa test case admin membutuhkan akun admin sudah ter-seed di database
> (lihat tabel [Akun untuk Testing](#akun-untuk-testing)). Jika database baru
> di-reset (volume Docker dihapus), akun admin perlu dibuat ulang secara manual
> via `psql` sebelum menjalankan ulang test suite.

---

## Keputusan Desain & Keterbatasan yang Disadari

Bagian ini mendokumentasikan trade-off yang diambil secara sadar selama
pengembangan, beserta alasannya:

- **Foto laporan disimpan sebagai Base64 di database**, bukan diunggah ke
  object storage terpisah. Ini pilihan pragmatis untuk skala proyek UAS;
  tidak direkomendasikan untuk produksi karena membebani ukuran database
  seiring bertambahnya laporan.
- **UI Automation Testing diarahkan ke level API** (Robot Framework menguji
  endpoint backend, bukan interaksi langsung pada UI mobile). Automasi UI
  murni (mis. Appium) membutuhkan Android SDK/emulator yang secara teknis
  sulit dijalankan stabil di lingkungan WSL2 tanpa akselerasi hardware
  penuh; keputusan ini diambil untuk menjaga stabilitas *test suite* dalam
  batas waktu pengerjaan.
- **`network_mode: host` pada container mobile-app** hanya didukung penuh
  di Docker native Linux (termasuk WSL2). Tidak kompatibel langsung dengan
  Docker Desktop di Windows/macOS tanpa penyesuaian konfigurasi jaringan.
- **Tabel `feedbacks`** dibuat manual (bukan melalui migrasi otomatis di kode
  `initDB()`), sehingga jika volume database di-reset dari nol, tabel ini perlu
  dibuat ulang secara manual. Hal ini menjadi catatan perbaikan (technical debt)
  yang teridentifikasi selama pengembangan.

---

## Kontributor

Nasyaa — Program Studi Informatika, Universitas Muhammadiyah Karanganyar
