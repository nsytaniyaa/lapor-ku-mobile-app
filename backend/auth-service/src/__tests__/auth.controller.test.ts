import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

jest.mock('../database', () => ({
  query: jest.fn(),
  default: { query: jest.fn() },
}));

import pool from '../database';
import { register, login, verifyToken } from '../controllers/auth.controller';

const mockRequest = (body = {}, headers = {}): Partial<Request> => ({ body, headers });

const mockResponse = (): Partial<Response> => {
  const res: Partial<Response> = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};

// ═══════════════════════════════════════
// REGISTER
// ═══════════════════════════════════════
describe('register()', () => {
  beforeEach(() => jest.clearAllMocks());

  test('TC-AUTH-001: tolak jika field kosong', async () => {
    const req = mockRequest({ email: 'test@test.com', password: '123' });
    const res = mockResponse();
    await register(req as Request, res as Response);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('wajib') })
    );
  });

  test('TC-AUTH-002: tolak jika email sudah terdaftar', async () => {
    const req = mockRequest({ name: 'Nasyaa', email: 'ada@test.com', password: '123456' });
    const res = mockResponse();
    (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [{ id: 1 }] });
    await register(req as Request, res as Response);
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('terdaftar') })
    );
  });

  test('TC-AUTH-003: berhasil register user baru', async () => {
    const req = mockRequest({ name: 'Nasyaa', email: 'baru@test.com', password: 'Test1234' });
    const res = mockResponse();
    (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [] });
    (pool.query as jest.Mock).mockResolvedValueOnce({
      rows: [{ id: 1, name: 'Nasyaa', email: 'baru@test.com', role: 'mahasiswa' }]
    });
    await register(req as Request, res as Response);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('berhasil') })
    );
  });

  test('TC-AUTH-004: password harus di-hash sebelum disimpan', async () => {
    const req = mockRequest({ name: 'Nasyaa', email: 'hash@test.com', password: 'RahasiaKu123' });
    const res = mockResponse();
    (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [] });
    (pool.query as jest.Mock).mockResolvedValueOnce({
      rows: [{ id: 2, name: 'Nasyaa', email: 'hash@test.com', role: 'mahasiswa' }]
    });
    const bcryptSpy = jest.spyOn(bcrypt, 'hash');
    await register(req as Request, res as Response);
    expect(bcryptSpy).toHaveBeenCalledWith('RahasiaKu123', 10);
  });

  test('TC-AUTH-005: handle error database saat register', async () => {
    const req = mockRequest({ name: 'Nasyaa', email: 'err@test.com', password: 'Test1234' });
    const res = mockResponse();
    (pool.query as jest.Mock).mockRejectedValueOnce(new Error('DB down'));
    await register(req as Request, res as Response);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});

// ═══════════════════════════════════════
// LOGIN
// ═══════════════════════════════════════
describe('login()', () => {
  beforeEach(() => jest.clearAllMocks());

  test('TC-AUTH-006: tolak jika email atau password kosong', async () => {
    const req = mockRequest({ email: 'test@test.com' });
    const res = mockResponse();
    await login(req as Request, res as Response);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('TC-AUTH-007: tolak jika email tidak ditemukan', async () => {
    const req = mockRequest({ email: 'tidakada@test.com', password: '123456' });
    const res = mockResponse();
    (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [] });
    await login(req as Request, res as Response);
    expect(res.status).toHaveBeenCalledWith(401);
  });

  test('TC-AUTH-008: tolak jika password salah', async () => {
    const req = mockRequest({ email: 'ada@test.com', password: 'passwordSalah' });
    const res = mockResponse();
    const hashedPassword = await bcrypt.hash('passwordBenar', 10);
    (pool.query as jest.Mock).mockResolvedValueOnce({
      rows: [{ id: 1, email: 'ada@test.com', password: hashedPassword, role: 'mahasiswa' }]
    });
    await login(req as Request, res as Response);
    expect(res.status).toHaveBeenCalledWith(401);
  });

  test('TC-AUTH-009: kembalikan JWT token jika login berhasil', async () => {
    const req = mockRequest({ email: 'ada@test.com', password: 'passwordBenar' });
    const res = mockResponse();
    const hashedPassword = await bcrypt.hash('passwordBenar', 10);
    (pool.query as jest.Mock).mockResolvedValueOnce({
      rows: [{ id: 1, name: 'Nasyaa', email: 'ada@test.com', password: hashedPassword, role: 'mahasiswa' }]
    });
    await login(req as Request, res as Response);
    expect(res.status).toHaveBeenCalledWith(200);
    const jsonCall = (res.json as jest.Mock).mock.calls[0][0];
    expect(jsonCall).toHaveProperty('token');
    expect(typeof jsonCall.token).toBe('string');
  });

  test('TC-AUTH-010: JWT token harus mengandung userId dan email', async () => {
    const req = mockRequest({ email: 'ada@test.com', password: 'passwordBenar' });
    const res = mockResponse();
    const hashedPassword = await bcrypt.hash('passwordBenar', 10);
    (pool.query as jest.Mock).mockResolvedValueOnce({
      rows: [{ id: 99, name: 'Nasyaa', email: 'ada@test.com', password: hashedPassword, role: 'mahasiswa' }]
    });
    await login(req as Request, res as Response);
    const jsonCall = (res.json as jest.Mock).mock.calls[0][0];
    const decoded = jwt.decode(jsonCall.token) as any;
    expect(decoded.userId).toBe(99);
    expect(decoded.email).toBe('ada@test.com');
  });

  test('TC-AUTH-011: handle error database saat login', async () => {
    const req = mockRequest({ email: 'err@test.com', password: 'Test1234' });
    const res = mockResponse();
    (pool.query as jest.Mock).mockRejectedValueOnce(new Error('DB down'));
    await login(req as Request, res as Response);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});

// ═══════════════════════════════════════
// VERIFY TOKEN
// ═══════════════════════════════════════
describe('verifyToken()', () => {
  test('TC-AUTH-012: tolak jika tidak ada token di header', async () => {
    const req = mockRequest({}, {});
    const res = mockResponse();
    await verifyToken(req as Request, res as Response);
    expect(res.status).toHaveBeenCalledWith(401);
  });

  test('TC-AUTH-013: tolak token yang tidak valid', async () => {
    const req = mockRequest({}, { authorization: 'Bearer tokenpalsu123' });
    const res = mockResponse();
    await verifyToken(req as Request, res as Response);
    expect(res.status).toHaveBeenCalledWith(401);
    const jsonCall = (res.json as jest.Mock).mock.calls[0][0];
    expect(jsonCall.valid).toBe(false);
  });

  test('TC-AUTH-014: terima token yang valid', async () => {
    const token = jwt.sign(
      { userId: 1, email: 'test@test.com', role: 'mahasiswa' },
      'rahasia_jwt_lapor_ku_2024',
      { expiresIn: '1h' }
    );
    const req = mockRequest({}, { authorization: `Bearer ${token}` });
    const res = mockResponse();
    await verifyToken(req as Request, res as Response);
    expect(res.status).toHaveBeenCalledWith(200);
    const jsonCall = (res.json as jest.Mock).mock.calls[0][0];
    expect(jsonCall.valid).toBe(true);
  });
});
