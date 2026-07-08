import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

// Tambah properti 'user' ke dalam tipe Request bawaan Express
export interface AuthRequest extends Request {
  user?: {
    userId: number;
    email: string;
    role: string;
  };
}

const JWT_SECRET = process.env.JWT_SECRET || 'rahasia_jwt_lapor_ku_2024';

export const verifyJWT = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // "Bearer <token>"

  if (!token) {
    res.status(401).json({
      message: 'Akses ditolak: harap login terlebih dahulu',
    });
    return;
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as AuthRequest['user'];
    req.user = decoded;
    next(); // token valid, lanjutkan ke proxy
  } catch {
    res.status(401).json({
      message: 'Token tidak valid atau sudah kadaluarsa, silakan login ulang',
    });
  }
};
