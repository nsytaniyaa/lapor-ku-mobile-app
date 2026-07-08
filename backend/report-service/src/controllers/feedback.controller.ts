import { Response } from 'express';
import pool from '../database';
import { AuthRequest } from '../middleware/jwt.middleware';

// ── SUBMIT FEEDBACK ───────────────────────────────────
export const submitFeedback = async (req: AuthRequest, res: Response): Promise<void> => {
  const { report_id, rating, comment } = req.body;
  const userId = req.user?.userId;
  const userName = req.user?.email;

  if (!report_id || !rating) {
    res.status(400).json({ message: 'report_id dan rating wajib diisi' });
    return;
  }
  if (rating < 1 || rating > 5) {
    res.status(400).json({ message: 'Rating harus antara 1 sampai 5' });
    return;
  }

  try {
    // Pastikan laporan milik user ini dan statusnya resolved
    const reportCheck = await pool.query(
      'SELECT status, user_id FROM reports WHERE id = $1',
      [report_id]
    );
    if (reportCheck.rows.length === 0) {
      res.status(404).json({ message: 'Laporan tidak ditemukan' });
      return;
    }
    if (reportCheck.rows[0].status !== 'resolved') {
      res.status(403).json({ message: 'Feedback hanya bisa diberikan untuk laporan yang sudah resolved' });
      return;
    }
    if (reportCheck.rows[0].user_id !== userId) {
      res.status(403).json({ message: 'Kamu hanya bisa memberi feedback untuk laporanmu sendiri' });
      return;
    }

    // Insert atau update kalau sudah pernah beri feedback
    const result = await pool.query(
      `INSERT INTO feedbacks (report_id, user_id, user_name, rating, comment)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (report_id, user_id)
       DO UPDATE SET rating = $4, comment = $5, created_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [report_id, userId, userName, rating, comment || null]
    );

    res.status(201).json({
      message: 'Feedback berhasil disimpan',
      data: result.rows[0],
    });
  } catch (error) {
    console.error('Error submitFeedback:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// ── GET FEEDBACK BY REPORT ────────────────────────────
export const getFeedbackByReport = async (req: AuthRequest, res: Response): Promise<void> => {
  const { report_id } = req.params;
  try {
    const result = await pool.query(
      'SELECT * FROM feedbacks WHERE report_id = $1 ORDER BY created_at DESC',
      [report_id]
    );
    res.status(200).json({ data: result.rows });
  } catch (error) {
    console.error('Error getFeedbackByReport:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// ── GET ALL FEEDBACKS (komunitas) ─────────────────────
export const getAllFeedbacks = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await pool.query(`
      SELECT
        f.*,
        r.title AS report_title,
        r.category AS report_category
      FROM feedbacks f
      JOIN reports r ON f.report_id = r.id
      ORDER BY f.created_at DESC
      LIMIT 50
    `);

    // Hitung rata-rata rating
    const avgResult = await pool.query(
      'SELECT ROUND(AVG(rating)::numeric, 1) AS average, COUNT(*) AS total FROM feedbacks'
    );

    res.status(200).json({
      data: result.rows,
      stats: avgResult.rows[0],
    });
  } catch (error) {
    console.error('Error getAllFeedbacks:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// ── CEK APAKAH USER SUDAH BERI FEEDBACK ──────────────
export const checkFeedback = async (req: AuthRequest, res: Response): Promise<void> => {
  const { report_id } = req.params;
  const userId = req.user?.userId;
  try {
    const result = await pool.query(
      'SELECT * FROM feedbacks WHERE report_id = $1 AND user_id = $2',
      [report_id, userId]
    );
    res.status(200).json({
      hasFeedback: result.rows.length > 0,
      data: result.rows[0] || null,
    });
  } catch (error) {
    console.error('Error checkFeedback:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};
