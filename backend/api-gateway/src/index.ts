import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { createProxyMiddleware, Options } from 'http-proxy-middleware';
import { verifyJWT } from './middleware/auth.middleware';

const app = express();
const PORT = process.env.PORT || 3000;

const AUTH_SERVICE_URL = process.env.AUTH_SERVICE_URL || 'http://localhost:3001';
const REPORT_SERVICE_URL = process.env.REPORT_SERVICE_URL || 'http://localhost:3002';

// ── MIDDLEWARE GLOBAL ─────────────────────────────────
app.use(cors());

// ── HELPER: buat proxy options ────────────────────────
function makeProxy(target: string, pathRewriteFrom: string, pathRewriteTo: string) {
  const options: Options = {
    target,
    changeOrigin: true,
    pathRewrite: {
      [pathRewriteFrom]: pathRewriteTo,
    },
    proxyTimeout: 30000,
  };
  return createProxyMiddleware(options);
}

// ── ROUTE 1: Auth Service (public, tidak perlu token) ─
app.use('/api/auth', makeProxy(AUTH_SERVICE_URL, '^/api/auth', '/auth'));

// ── ROUTE 2: Report Service (protected, wajib token) ──
app.use(
  '/api/reports',
  verifyJWT,
  makeProxy(REPORT_SERVICE_URL, '^/api/reports', '/reports')
);

// ── ROUTE 3: Feedback Service (protected) ─────────────
app.use(
  '/api/feedbacks',
  verifyJWT,
  makeProxy(REPORT_SERVICE_URL, '^/api/feedbacks', '/feedbacks')
);

// ── HEALTH CHECK ──────────────────────────────────────
app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'API Gateway berjalan',
    routes: {
      auth: `${AUTH_SERVICE_URL} (public)`,
      reports: `${REPORT_SERVICE_URL} (protected - butuh JWT)`,
    },
  });
});

// ── CATCH ALL: route tidak dikenal ───────────────────
app.use((_req: Request, res: Response) => {
  res.status(404).json({
    message: 'Endpoint tidak ditemukan',
    available_routes: [
      'POST /api/auth/register',
      'POST /api/auth/login',
      'GET  /api/reports',
      'POST /api/reports',
      'GET  /api/reports/:id',
      'DELETE /api/reports/:id',
    ],
  });
});

// ── START SERVER ──────────────────────────────────────
app.listen(PORT, () => {
  console.log(`🚀 API Gateway berjalan di port ${PORT}`);
  console.log(`🔓 Auth routes   → ${AUTH_SERVICE_URL}`);
  console.log(`🔒 Report routes → ${REPORT_SERVICE_URL} (protected)`);
});
