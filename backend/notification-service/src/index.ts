import express from 'express';
import cors from 'cors';
import startConsumer from './messaging/consumer';

const app = express();
const PORT = process.env.PORT || 3003;

app.use(cors());
app.use(express.json());

// Health check endpoint
app.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'Notification Service berjalan',
    info: 'Consumer ActiveMQ aktif standby',
  });
});

// Jalankan server Express (untuk health check Docker)
app.listen(PORT, () => {
  console.log(`🚀 Notification Service berjalan di port ${PORT}`);
});

// Jalankan Consumer ActiveMQ — ini yang standby mendengarkan antrian
// Dipanggil SETELAH server Express jalan
setTimeout(() => {
  startConsumer();
}, 3000); // tunggu 3 detik biar ActiveMQ sudah benar-benar siap
