import { Response } from 'express';
import pool from '../database';
import { sendMessage } from '../messaging/producer';
import { AuthRequest } from '../middleware/jwt.middleware';

const VALID_STATUSES = ['pending', 'in_progress', 'resolved'];

// ── GET ALL (admin: semua laporan) ────────────────────
export const getAllReportsAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { month, year, category, status } = req.query;
    let query = 'SELECT * FROM reports WHERE 1=1';
    const params: any[] = [];
    let idx = 1;

    if (month) {
      query += ` AND EXTRACT(MONTH FROM created_at) = $${idx++}`;
      params.push(parseInt(month as string));
    }
    if (year) {
      query += ` AND EXTRACT(YEAR FROM created_at) = $${idx++}`;
      params.push(parseInt(year as string));
    }
    if (category) {
      query += ` AND category = $${idx++}`;
      params.push(category);
    }
    if (status) {
      query += ` AND status = $${idx++}`;
      params.push(status);
    }

    query += ' ORDER BY created_at DESC';
    const result = await pool.query(query, params);
    res.status(200).json({ message: 'OK', data: result.rows });
  } catch (error) {
    console.error('Error getAllReportsAdmin:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// ── GET ALL (user: hanya milik sendiri) ───────────────
export const getAllReports = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await pool.query(
      'SELECT * FROM reports WHERE user_id = $1 ORDER BY created_at DESC',
      [req.user?.userId]
    );
    res.status(200).json({ message: 'OK', data: result.rows });
  } catch (error) {
    console.error('Error getAllReports:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// ── GET BY ID ─────────────────────────────────────────
export const getReportById = async (req: AuthRequest, res: Response): Promise<void> => {
  const { id } = req.params;
  try {
    const result = await pool.query('SELECT * FROM reports WHERE id = $1', [id]);
    if (result.rows.length === 0) {
      res.status(404).json({ message: 'Laporan tidak ditemukan' });
      return;
    }
    res.status(200).json({ data: result.rows[0] });
  } catch (error) {
    console.error('Error getReportById:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// ── CREATE ────────────────────────────────────────────
export const createReport = async (req: AuthRequest, res: Response): Promise<void> => {
  const { title, description, photo_uri, latitude, longitude, category } = req.body;
  const userId = req.user?.userId;
  const userName = req.user?.email;

  if (!title) {
    res.status(400).json({ message: 'Judul laporan wajib diisi' });
    return;
  }
  if (!userId) {
    res.status(401).json({ message: 'User tidak teridentifikasi' });
    return;
  }

  try {
    const result = await pool.query(
      `INSERT INTO reports
        (title, description, photo_uri, latitude, longitude, user_id, user_name, category)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [title, description, photo_uri, latitude, longitude, userId, userName,
       category || 'Lainnya']
    );
    const newReport = result.rows[0];

    sendMessage('report.created', {
      reportId: newReport.id,
      title: newReport.title,
      category: newReport.category,
      userId: newReport.user_id,
      createdAt: newReport.created_at,
    });

    res.status(201).json({ message: 'Laporan berhasil dibuat', data: newReport });
  } catch (error) {
    console.error('Error createReport:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// ── UPDATE STATUS (admin only) ────────────────────────
export const updateStatus = async (req: AuthRequest, res: Response): Promise<void> => {
  const { id } = req.params;
  const { status } = req.body;

  if (!status || !VALID_STATUSES.includes(status)) {
    res.status(400).json({
      message: `Status tidak valid. Pilihan: ${VALID_STATUSES.join(', ')}`,
    });
    return;
  }

  try {
    const result = await pool.query(
      `UPDATE reports SET status = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2 RETURNING *`,
      [status, id]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ message: 'Laporan tidak ditemukan' });
      return;
    }
    res.status(200).json({ message: 'Status berhasil diupdate', data: result.rows[0] });
  } catch (error) {
    console.error('Error updateStatus:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// ── UPDATE REPORT (user, hanya jika status pending) ───
export const updateReport = async (req: AuthRequest, res: Response): Promise<void> => {
  const { id } = req.params;
  const { title, description, category, photo_uri } = req.body;
  const userId = req.user?.userId;

  try {
    const check = await pool.query(
      'SELECT * FROM reports WHERE id = $1 AND user_id = $2',
      [id, userId]
    );
    if (check.rows.length === 0) {
      res.status(404).json({ message: 'Laporan tidak ditemukan atau bukan milik kamu' });
      return;
    }
    if (check.rows[0].status !== 'pending') {
      res.status(403).json({ message: 'Laporan tidak dapat diedit karena sudah diproses admin' });
      return;
    }

    const result = await pool.query(
      `UPDATE reports SET title=$1, description=$2, category=$3, photo_uri=$4,
       updated_at=CURRENT_TIMESTAMP WHERE id=$5 AND user_id=$6 RETURNING *`,
      [title, description, category, photo_uri, id, userId]
    );
    res.status(200).json({ message: 'Laporan berhasil diperbarui', data: result.rows[0] });
  } catch (error) {
    console.error('Error updateReport:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// ── DELETE ────────────────────────────────────────────
export const deleteReport = async (req: AuthRequest, res: Response): Promise<void> => {
  const { id } = req.params;
  const userId = req.user?.userId;
  const role = req.user?.role;

  try {
    // Admin bisa hapus laporan siapapun, user hanya milik sendiri
    let result;
    if (role === 'admin') {
      result = await pool.query(
        'DELETE FROM reports WHERE id = $1 RETURNING id', [id]
      );
    } else {
      result = await pool.query(
        'DELETE FROM reports WHERE id = $1 AND user_id = $2 RETURNING id',
        [id, userId]
      );
    }

    if (result.rows.length === 0) {
      res.status(404).json({ message: 'Laporan tidak ditemukan atau bukan milik kamu' });
      return;
    }
    res.status(200).json({ message: 'Laporan berhasil dihapus' });
  } catch (error) {
    console.error('Error deleteReport:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// ── STATS (untuk chart admin) ─────────────────────────
export const getStats = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    // Laporan per bulan (12 bulan terakhir)
    const byMonth = await pool.query(`
      SELECT
        TO_CHAR(created_at, 'YYYY-MM') AS month,
        COUNT(*) AS total
      FROM reports
      WHERE created_at >= NOW() - INTERVAL '12 months'
      GROUP BY month
      ORDER BY month ASC
    `);

    // Breakdown per kategori
    const byCategory = await pool.query(`
      SELECT category, COUNT(*) AS total
      FROM reports
      GROUP BY category
      ORDER BY total DESC
    `);

    // Breakdown per status
    const byStatus = await pool.query(`
      SELECT status, COUNT(*) AS total
      FROM reports
      GROUP BY status
    `);

    res.status(200).json({
      byMonth: byMonth.rows,
      byCategory: byCategory.rows,
      byStatus: byStatus.rows,
    });
  } catch (error) {
    console.error('Error getStats:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};
