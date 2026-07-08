import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.routes';
import { initDB } from './database';

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json()); // agar bisa baca body JSON dari request

// Routes
app.use('/auth', authRoutes);

// Health check endpoint — dipanggil Docker untuk cek service hidup
app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'Auth Service berjalan' });
});

// Jalankan server
const startServer = async () => {
  try {
    await initDB(); // buat tabel kalau belum ada
    app.listen(PORT, () => {
      console.log(`🚀 Auth Service berjalan di port ${PORT}`);
    });
  } catch (error) {
    console.error('❌ Gagal menjalankan Auth Service:', error);
    process.exit(1);
  }
};

startServer();
