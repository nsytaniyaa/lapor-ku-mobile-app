import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../database';

const JWT_SECRET = process.env.JWT_SECRET || 'rahasia_jwt_lapor_ku_2024';

// ── REGISTER ──────────────────────────────────────────
export const register = async (req: Request, res: Response): Promise<void> => {
  const { name, email, password } = req.body;

  // Validasi input tidak boleh kosong
  if (!name || !email || !password) {
    res.status(400).json({ message: 'Nama, email, dan password wajib diisi' });
    return;
  }

  try {
    // Cek apakah email sudah terdaftar
    const existing = await pool.query(
      'SELECT id FROM users WHERE email = $1',
      [email]
    );
    if (existing.rows.length > 0) {
      res.status(409).json({ message: 'Email sudah terdaftar' });
      return;
    }

    // Enkripsi password sebelum disimpan
    // Angka 10 = "salt rounds" → semakin tinggi semakin aman tapi lebih lambat
    const hashedPassword = await bcrypt.hash(password, 10);

    // Simpan user baru ke database
    const result = await pool.query(
      'INSERT INTO users (name, email, password) VALUES ($1, $2, $3) RETURNING id, name, email, role',
      [name, email, hashedPassword]
    );

    res.status(201).json({
      message: 'Registrasi berhasil',
      user: result.rows[0],
    });
  } catch (error) {
    console.error('Error register:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// ── LOGIN ─────────────────────────────────────────────
export const login = async (req: Request, res: Response): Promise<void> => {
  const { email, password } = req.body;

  if (!email || !password) {
    res.status(400).json({ message: 'Email dan password wajib diisi' });
    return;
  }

  try {
    // Cari user berdasarkan email
    const result = await pool.query(
      'SELECT * FROM users WHERE email = $1',
      [email]
    );

    if (result.rows.length === 0) {
      res.status(401).json({ message: 'Email atau password salah' });
      return;
    }

    const user = result.rows[0];

    // Bandingkan password yang diinput dengan hash di database
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      res.status(401).json({ message: 'Email atau password salah' });
      return;
    }

    // Buat JWT token
    const token = jwt.sign(
      { userId: user.id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: '24h' }  // token expired dalam 24 jam
    );

    res.status(200).json({
      message: 'Login berhasil',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error('Error login:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// ── VERIFY TOKEN (dipanggil oleh API Gateway) ─────────
export const verifyToken = async (req: Request, res: Response): Promise<void> => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // format: "Bearer <token>"

  if (!token) {
    res.status(401).json({ message: 'Token tidak ditemukan' });
    return;
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    res.status(200).json({ valid: true, user: decoded });
  } catch {
    res.status(401).json({ valid: false, message: 'Token tidak valid atau expired' });
  }
};
