import { Response } from 'express';
import { AuthRequest } from '../middleware/jwt.middleware';

jest.mock('../database', () => ({
  query: jest.fn(),
  default: { query: jest.fn() },
}));

jest.mock('../messaging/producer', () => ({
  sendMessage: jest.fn(),
}));

import pool from '../database';
import { sendMessage } from '../messaging/producer';
import { updateReport, getAllReportsAdmin, updateStatus, getStats,
  getAllReports,
  getReportById,
  createReport,
  deleteReport,
} from '../controllers/report.controller';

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

const fakeReport = {
  id: 1, title: 'Lampu mati', description: 'Lampu di lobby mati',
  photo_uri: null, latitude: '-7.5566', longitude: '110.7797',
  status: 'pending', user_id: 1, user_name: 'test@test.com',
  created_at: new Date().toISOString(),
};

// ═══════════════════════════════════════
// GET ALL REPORTS
// ═══════════════════════════════════════
describe('getAllReports()', () => {
  beforeEach(() => jest.clearAllMocks());

  test('TC-RPT-001: kembalikan daftar laporan', async () => {
    const req = mockRequest();
    const res = mockResponse();
    (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [fakeReport] });
    await getAllReports(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(200);
    const jsonCall = (res.json as jest.Mock).mock.calls[0][0];
    expect(jsonCall.data).toHaveLength(1);
    expect(jsonCall.data[0].title).toBe('Lampu mati');
  });

  test('TC-RPT-002: kembalikan array kosong jika tidak ada laporan', async () => {
    const req = mockRequest();
    const res = mockResponse();
    (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [] });
    await getAllReports(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(200);
    const jsonCall = (res.json as jest.Mock).mock.calls[0][0];
    expect(jsonCall.data).toHaveLength(0);
  });

  test('TC-RPT-003: handle error database', async () => {
    const req = mockRequest();
    const res = mockResponse();
    (pool.query as jest.Mock).mockRejectedValueOnce(new Error('DB error'));
    await getAllReports(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});

// ═══════════════════════════════════════
// GET REPORT BY ID
// ═══════════════════════════════════════
describe('getReportById()', () => {
  beforeEach(() => jest.clearAllMocks());

  test('TC-RPT-004: kembalikan laporan berdasarkan ID', async () => {
    const req = mockRequest({}, { id: '1' });
    const res = mockResponse();
    (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [fakeReport] });
    await getReportById(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(200);
  });

  test('TC-RPT-005: kembalikan 404 jika laporan tidak ditemukan', async () => {
    const req = mockRequest({}, { id: '999' });
    const res = mockResponse();
    (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [] });
    await getReportById(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('TC-RPT-013: handle error database saat getReportById', async () => {
    const req = mockRequest({}, { id: '1' });
    const res = mockResponse();
    (pool.query as jest.Mock).mockRejectedValueOnce(new Error('DB error'));
    await getReportById(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});

// ═══════════════════════════════════════
// CREATE REPORT
// ═══════════════════════════════════════
describe('createReport()', () => {
  beforeEach(() => jest.clearAllMocks());

  test('TC-RPT-006: tolak jika judul kosong', async () => {
    const req = mockRequest({ description: 'tanpa judul' });
    const res = mockResponse();
    await createReport(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('TC-RPT-007: berhasil buat laporan baru', async () => {
    const req = mockRequest({
      title: 'Kran bocor', description: 'Kran kamar mandi bocor',
      latitude: -7.5566, longitude: 110.7797,
    });
    const res = mockResponse();
    (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [{ ...fakeReport, id: 10 }] });
    await createReport(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(201);
  });

  test('TC-RPT-008: harus kirim pesan ke ActiveMQ setelah laporan dibuat', async () => {
    const req = mockRequest({
      title: 'Kran bocor', description: 'Test',
      latitude: -7.5566, longitude: 110.7797,
    });
    const res = mockResponse();
    (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [{ ...fakeReport, id: 10 }] });
    await createReport(req as AuthRequest, res as Response);
    expect(sendMessage).toHaveBeenCalledWith(
      'report.created',
      expect.objectContaining({ reportId: 10 })
    );
  });

  test('TC-RPT-009: tolak jika user tidak teridentifikasi', async () => {
    const req: Partial<AuthRequest> = {
      body: { title: 'Test' },
      params: {},
      user: undefined,
    };
    const res = mockResponse();
    await createReport(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(401);
  });

  test('TC-RPT-014: handle error database saat createReport', async () => {
    const req = mockRequest({
      title: 'Test error', description: 'test',
      latitude: -7.5566, longitude: 110.7797,
    });
    const res = mockResponse();
    (pool.query as jest.Mock).mockRejectedValueOnce(new Error('DB error'));
    await createReport(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});

// ═══════════════════════════════════════
// DELETE REPORT
// ═══════════════════════════════════════
describe('deleteReport()', () => {
  beforeEach(() => jest.clearAllMocks());
  test('TC-RPT-010: berhasil hapus laporan milik sendiri', async () => {
    const req = mockRequest({}, { id: '1' });
    const res = mockResponse();
    // Role mahasiswa → 1 query saja (DELETE dengan filter user_id)
    (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [{ id: 1 }] });
    await deleteReport(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(200);
  });

  test('TC-RPT-011: tolak hapus laporan milik orang lain', async () => {
    const req = mockRequest({}, { id: '99' });
    const res = mockResponse();
    (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [] });
    await deleteReport(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('TC-RPT-012: handle error database saat delete', async () => {
    const req = mockRequest({}, { id: '1' });
    const res = mockResponse();
    (pool.query as jest.Mock).mockRejectedValueOnce(new Error('DB error'));
    await deleteReport(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});

// ═══════════════════════════════════════
// UPDATE REPORT
// ═══════════════════════════════════════
describe('updateReport', () => {
  beforeEach(() => jest.clearAllMocks());
  test('TC-RPT-015: berhasil update laporan milik sendiri yang masih pending', async () => {
    const req = mockRequest(
      { title: 'Judul Baru', description: 'Desc baru', category: 'Kebersihan', photo_uri: null },
      { id: '1' }
    );
    const res = mockResponse();

    // Query 1: cek kepemilikan → laporan ada, status pending
    (pool.query as jest.Mock)
      .mockResolvedValueOnce({ rows: [{ id: 1, status: 'pending', user_id: 1 }] })
      // Query 2: UPDATE → return updated row
      .mockResolvedValueOnce({ rows: [{ id: 1, title: 'Judul Baru', status: 'pending' }] });

    await updateReport(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'Laporan berhasil diperbarui' }));
  });

  test('TC-RPT-016: tolak update laporan milik orang lain', async () => {
    const req = mockRequest(
      { title: 'Judul Baru', category: 'Kebersihan' },
      { id: '99' }
    );
    const res = mockResponse();

    // Laporan tidak ditemukan untuk user ini
    (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [] });

    await updateReport(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('TC-RPT-017: tolak update laporan yang sudah in_progress', async () => {
    const req = mockRequest(
      { title: 'Judul Baru', category: 'Kebersihan' },
      { id: '2' }
    );
    const res = mockResponse();

    // Laporan ada tapi statusnya in_progress
    (pool.query as jest.Mock).mockResolvedValueOnce({
      rows: [{ id: 2, status: 'in_progress', user_id: 1 }]
    });

    await updateReport(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('TC-RPT-018: handle error database saat updateReport', async () => {
    const req = mockRequest(
      { title: 'Judul Baru', category: 'Kebersihan' },
      { id: '1' }
    );
    const res = mockResponse();

    (pool.query as jest.Mock).mockRejectedValueOnce(new Error('DB error'));

    await updateReport(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});

describe('getAllReportsAdmin()', () => {
  beforeEach(() => jest.clearAllMocks());
  test('TC-RPT-019: kembalikan semua laporan tanpa filter', async () => {
    const req = { ...mockRequest({}, {}, { userId: 1, email: 'admin@test.com', role: 'admin' }), query: {} };
    const res = mockResponse();
    (pool.query as jest.Mock).mockResolvedValueOnce({
      rows: [{ id: 1, title: 'Test', status: 'pending' }]
    });
    await getAllReportsAdmin(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(200);
  });

  test('TC-RPT-020: handle error database saat getAllReportsAdmin', async () => {
    const req = { ...mockRequest({}, {}, { userId: 1, email: 'admin@test.com', role: 'admin' }), query: {} };
    const res = mockResponse();
    (pool.query as jest.Mock).mockRejectedValueOnce(new Error('DB error'));
    await getAllReportsAdmin(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});

describe('updateStatus()', () => {
  beforeEach(() => jest.clearAllMocks());
  test('TC-RPT-021: berhasil update status laporan', async () => {
    const req = mockRequest({ status: 'in_progress' }, { id: '1' },
      { userId: 1, email: 'admin@test.com', role: 'admin' });
    const res = mockResponse();
    (pool.query as jest.Mock).mockResolvedValueOnce({
      rows: [{ id: 1, status: 'in_progress' }]
    });
    await updateStatus(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(200);
  });

  test('TC-RPT-022: tolak status tidak valid', async () => {
    const req = mockRequest({ status: 'invalid_status' }, { id: '1' },
      { userId: 1, email: 'admin@test.com', role: 'admin' });
    const res = mockResponse();
    await updateStatus(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('TC-RPT-023: kembalikan 404 jika laporan tidak ditemukan', async () => {
    jest.clearAllMocks();
    const req = mockRequest({ status: 'resolved' }, { id: '999' },
      { userId: 1, email: 'admin@test.com', role: 'admin' });
    const res = mockResponse();
    (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [] });
    await updateStatus(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(404);
  });
});

describe('getStats()', () => {
  beforeEach(() => jest.clearAllMocks());
  test('TC-RPT-024: kembalikan statistik laporan', async () => {
    const req = { ...mockRequest({}, {}, { userId: 1, email: 'admin@test.com', role: 'admin' }), query: {} };
    const res = mockResponse();
    (pool.query as jest.Mock)
      .mockResolvedValueOnce({ rows: [{ month: '2025-01', total: '5' }] })
      .mockResolvedValueOnce({ rows: [{ category: 'Kebersihan', total: '3' }] })
      .mockResolvedValueOnce({ rows: [{ status: 'pending', total: '2' }] });
    await getStats(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(200);
  });

  test('TC-RPT-025: handle error database saat getStats', async () => {
    const req = { ...mockRequest({}, {}, { userId: 1, email: 'admin@test.com', role: 'admin' }), query: {} };
    const res = mockResponse();
    (pool.query as jest.Mock).mockRejectedValueOnce(new Error('DB error'));
    await getStats(req as AuthRequest, res as Response);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});
