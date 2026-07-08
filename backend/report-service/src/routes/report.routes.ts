import { Router } from 'express';
import {
  getAllReports,
  getAllReportsAdmin,
  getReportById,
  createReport,
  updateReport,
  deleteReport,
  updateStatus,
  getStats,
} from '../controllers/report.controller';
import { authenticateToken, requireAdmin } from '../middleware/jwt.middleware';

const router = Router();

// ── ADMIN ROUTES (harus di atas /:id) ────────────────
router.get('/admin/all', authenticateToken, requireAdmin, getAllReportsAdmin);
router.get('/admin/stats', authenticateToken, requireAdmin, getStats);
router.patch('/admin/:id/status', authenticateToken, requireAdmin, updateStatus);

// ── USER ROUTES ───────────────────────────────────────
router.get('/', authenticateToken, getAllReports);
router.post('/', authenticateToken, createReport);
router.patch('/:id', authenticateToken, updateReport);
router.get('/:id', authenticateToken, getReportById);
router.delete('/:id', authenticateToken, deleteReport);

export default router;
