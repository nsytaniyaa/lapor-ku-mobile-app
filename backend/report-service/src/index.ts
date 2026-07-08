import express from 'express';
import cors from 'cors';
import reportRoutes from './routes/report.routes';
import feedbackRoutes from './routes/feedback.routes';
import { initDB } from './database';

const app = express();
const PORT = process.env.PORT || 3002;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.use('/reports', reportRoutes);
app.use('/feedbacks', feedbackRoutes);

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'Report Service berjalan' });
});

const startServer = async () => {
  try {
    await initDB();
    app.listen(PORT, () => {
      console.log(`🚀 Report Service berjalan di port ${PORT}`);
    });
  } catch (error) {
    console.error('❌ Gagal menjalankan Report Service:', error);
    process.exit(1);
  }
};

startServer();
