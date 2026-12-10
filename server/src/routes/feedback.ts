import { Router } from 'express';
import { optionalAuth } from '../auth';
import { db, newId, nowSeconds, type ProductFeedbackRow } from '../db';
import { ApiError } from '../errors';

const router = Router();

/** Product feedback from the floating bubble. Works logged-in or anonymous. */
router.post('/feedback', optionalAuth, (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;

  const content = typeof body.content === 'string' ? body.content.trim() : '';
  if (!content) throw ApiError.badRequest('INVALID_CONTENT', '反馈内容不能为空');
  if (content.length > 2000) throw ApiError.badRequest('CONTENT_TOO_LONG', '反馈最多 2000 字');

  const page = typeof body.page === 'string' && body.page.trim()
    ? body.page.trim().slice(0, 200)
    : null;

  // Only accept URLs produced by our own upload endpoint.
  const imageUrl = typeof body.image_url === 'string' && /^\/uploads\/[\w.-]+$/.test(body.image_url)
    ? body.image_url
    : null;

  const user = req.user;
  const id = newId();
  db.prepare(
    `INSERT INTO product_feedback (id, user_id, email, page, content, image_url, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, user?.id ?? null, user?.email ?? null, page, content, imageUrl, nowSeconds());

  const row = db.prepare('SELECT * FROM product_feedback WHERE id = ?').get(id) as ProductFeedbackRow;
  res.status(201).json({ feedback: { id: row.id, created_at: row.created_at } });
});

export default router;
