# Konfigurasi Docker — LAPOR-KU

Seluruh sistem (backend microservices + frontend Metro bundler + database + message broker)
dijalankan dengan **satu perintah** menggunakan Docker Compose.

## File Orkestrasi Utama
- `../docker-compose.yml` — mendefinisikan seluruh 7 service: postgres, activemq,
  auth-service, report-service, notification-service, api-gateway, mobile-app

## Dockerfile per Service
| Service | Lokasi Dockerfile |
|---|---|
| Auth Service | `../backend/auth-service/Dockerfile` |
| Report Service | `../backend/report-service/Dockerfile` |
| Notification Service | `../backend/notification-service/Dockerfile` |
| API Gateway | `../backend/api-gateway/Dockerfile` |
| Mobile App (Expo Metro Bundler) | `../mobile-app/Dockerfile` |

## Menjalankan Seluruh Sistem
```bash
cd ~/lapor-ku
docker compose up -d
```

## Catatan Arsitektur
- `mobile-app` menggunakan `network_mode: host` karena Docker berjalan native di WSL2
  (bukan Docker Desktop). Ini membuat container numpang langsung di jaringan WSL2,
  sehingga Metro bundler bisa diakses HP fisik lewat port forwarding Windows yang sama
  seperti sebelum containerize.
- Database menggunakan PostgreSQL 15, message broker menggunakan ActiveMQ 5.18
  dengan protokol STOMP di port 61613.
