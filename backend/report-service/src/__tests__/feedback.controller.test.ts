import { Response } from 'express';
import { AuthRequest } from '../middleware/jwt.middleware';

jest.mock('../database', () => ({
  query: jest.fn(),
  default: { query: jest.fn() },
}));

import pool from '../database';
import {
  submitFeedback,
  getFeedbackByReport,
  getAllFeedbacks,
  checkFeedback,
} from '../controllers/feedback.controller';

const mockRequest = (
  body = {},
  params = {},
  user = { userId: 1, email: 'test@test.com', role: 'mahasiswa' }
): Partial<AuthRequest> => ({ body, params, user });

const mockResponse = (): Partial<Response> => {
  const res: Partial<Response> = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};

describe('submitFeedback()', () => {
  beforeEach(() => jest.clearAllMocks());

  test('TC-FB-001: tolak jika report_id atau rating kosong', async () => {
    const req = mockRequest({ rating: 5 });
    const res = mockResponse();
    await submitFeedback(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('TC-FB-002: tolak jika rating di luar rentang 1-5', async () => {
    const req = mockRequest({ report_id: 1, rating: 9 });
    const res = mockResponse();
    await submitFeedback(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('TC-FB-003: tolak jika laporan tidak ditemukan', async () => {
    const req = mockRequest({ report_id: 99, rating: 5 });
    const res = mockResponse();
    (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [] });
    await submitFeedback(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('TC-FB-004: tolak jika laporan belum resolved', async () => {
    const req = mockRequest({ report_id: 1, rating: 5 });
    const res = mockResponse();
    (pool.query as jest.Mock).mockResolvedValueOnce({
      rows: [{ status: 'pending', user_id: 1 }]
    });
    await submitFeedback(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('TC-FB-005: tolak jika laporan bukan milik user ini', async () => {
    const req = mockRequest({ report_id: 1, rating: 5 }, {}, { userId: 2, email: 'lain@test.com', role: 'mahasiswa' });
    const res = mockResponse();
    (pool.query as jest.Mock).mockResolvedValueOnce({
      rows: [{ status: 'resolved', user_id: 1 }]
    });
    await submitFeedback(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('TC-FB-006: berhasil simpan feedback untuk laporan resolved milik sendiri', async () => {
    const req = mockRequest({ report_id: 1, rating: 5, comment: 'Mantap' });
    const res = mockResponse();
    (pool.query as jest.Mock)
      .mockResolvedValueOnce({ rows: [{ status: 'resolved', user_id: 1 }] })
      .mockResolvedValueOnce({ rows: [{ id: 1, report_id: 1, rating: 5 }] });
    await submitFeedback(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(201);
  });

  test('TC-FB-007: handle error database saat submitFeedback', async () => {
    const req = mockRequest({ report_id: 1, rating: 5 });
    const res = mockResponse();
    (pool.query as jest.Mock).mockRejectedValueOnce(new Error('DB error'));
    await submitFeedback(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});

describe('getFeedbackByReport()', () => {
  beforeEach(() => jest.clearAllMocks());

  test('TC-FB-008: kembalikan daftar feedback untuk laporan tertentu', async () => {
    const req = mockRequest({}, { report_id: '1' });
    const res = mockResponse();
    (pool.query as jest.Mock).mockResolvedValueOnce({
      rows: [{ id: 1, rating: 5 }]
    });
    await getFeedbackByReport(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(200);
  });

  test('TC-FB-009: handle error database saat getFeedbackByReport', async () => {
    const req = mockRequest({}, { report_id: '1' });
    const res = mockResponse();
    (pool.query as jest.Mock).mockRejectedValueOnce(new Error('DB error'));
    await getFeedbackByReport(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});

describe('getAllFeedbacks()', () => {
  beforeEach(() => jest.clearAllMocks());

  test('TC-FB-010: kembalikan semua feedback beserta statistik rata-rata', async () => {
    const req = mockRequest();
    const res = mockResponse();
    (pool.query as jest.Mock)
      .mockResolvedValueOnce({ rows: [{ id: 1, rating: 5, report_title: 'Lampu mati' }] })
      .mockResolvedValueOnce({ rows: [{ average: '4.5', total: '10' }] });
    await getAllFeedbacks(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(200);
  });

  test('TC-FB-011: handle error database saat getAllFeedbacks', async () => {
    const req = mockRequest();
    const res = mockResponse();
    (pool.query as jest.Mock).mockRejectedValueOnce(new Error('DB error'));
    await getAllFeedbacks(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});

describe('checkFeedback()', () => {
  beforeEach(() => jest.clearAllMocks());

  test('TC-FB-012: hasFeedback true jika user sudah pernah beri feedback', async () => {
    const req = mockRequest({}, { report_id: '1' });
    const res = mockResponse();
    (pool.query as jest.Mock).mockResolvedValueOnce({
      rows: [{ id: 1, rating: 5 }]
    });
    await checkFeedback(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ hasFeedback: true })
    );
  });

  test('TC-FB-013: hasFeedback false jika belum pernah beri feedback', async () => {
    const req = mockRequest({}, { report_id: '1' });
    const res = mockResponse();
    (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [] });
    await checkFeedback(req as AuthRequest, res as Response);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ hasFeedback: false, data: null })
    );
  });

  test('TC-FB-014: handle error database saat checkFeedback', async () => {
    const req = mockRequest({}, { report_id: '1' });
    const res = mockResponse();
    (pool.query as jest.Mock).mockRejectedValueOnce(new Error('DB error'));
    await checkFeedback(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});
