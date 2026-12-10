import cors from 'cors';
import express from 'express';
import { ADMIN_EMAILS, CORS_ORIGIN, PORT } from './config';
import { errorMiddleware } from './errors';
import accountRoutes from './routes/account';
import adminRoutes from './routes/admin';
import authRoutes from './routes/auth';
import boardRoutes from './routes/boards';
import feedbackRoutes from './routes/feedback';
import insightsRoutes from './routes/insights';
import mediaRoutes from './routes/media';
import shareRoutes from './routes/share';
import uploadRoutes, { UPLOAD_DIR } from './routes/uploads';

const app = express();

app.use(cors({ origin: CORS_ORIGIN, credentials: true }));
app.use(express.json({ limit: '10mb' }));
// Uploaded images are public and read-only (client may reference them in
// feedback and board material). The multer write side stays behind /api.
app.use('/uploads', express.static(UPLOAD_DIR));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'paiban-canvas-server' });
});

app.use('/api', authRoutes);
app.use('/api', feedbackRoutes);
app.use('/api', uploadRoutes);
app.use('/api/boards', boardRoutes);
app.use('/api/s', shareRoutes);
app.use('/api/media', mediaRoutes);
app.use('/api/insights', insightsRoutes);
app.use('/api/account', accountRoutes);
app.use('/api/admin', adminRoutes);

app.use('/api', (_req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: '接口不存在' } });
});

app.use(errorMiddleware);

app.listen(PORT, () => {
  console.log(`[paiban-canvas] server listening on http://localhost:${PORT}`);
  console.log(`[paiban-canvas] CORS origin: ${CORS_ORIGIN}`);
  console.log(`[paiban-canvas] admin emails configured: ${ADMIN_EMAILS.size}`);
});
