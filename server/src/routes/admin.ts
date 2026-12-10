import { Router, type NextFunction, type Request, type Response } from 'express';
import { isAdminEmail, publicUser, requireAuth } from '../auth';
import { ADMIN_EMAILS } from '../config';
import {
  db,
  getBoardById,
  getUserById,
  newId,
  nowSeconds,
  type BoardRow,
  type ProductFeedbackRow,
  type UserRow,
} from '../db';
import { ApiError } from '../errors';

const router = Router();

router.use(requireAuth);

/** Admin access is derived from the .env whitelist, never from a DB flag. */
function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  const user = req.user as UserRow;
  if (!user || !isAdminEmail(user.email)) {
    next(ApiError.forbidden('ADMIN_REQUIRED', '需要管理员权限'));
    return;
  }
  next();
}

router.use(requireAdmin);

function audit(
  adminEmail: string,
  action: string,
  targetType: string,
  targetId: string,
  detail?: unknown,
): void {
  db.prepare(
    `INSERT INTO audit_log (id, admin_email, action, target_type, target_id, detail, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    newId(),
    adminEmail,
    action,
    targetType,
    targetId,
    detail === undefined ? null : JSON.stringify(detail),
    nowSeconds(),
  );
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

router.get('/users', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';

  const clauses: string[] = [];
  const params: unknown[] = [];
  if (q) {
    const like = `%${escapeLike(q.toLowerCase())}%`;
    clauses.push(
      "(LOWER(u.email) LIKE ? ESCAPE '\\' OR LOWER(COALESCE(u.nickname,'')) LIKE ? ESCAPE '\\' OR LOWER(COALESCE(u.invite_code,'')) LIKE ? ESCAPE '\\')",
    );
    params.push(like, like, like);
  }
  if (status) {
    clauses.push('u.status = ?');
    params.push(status);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';

  const rows = db
    .prepare(
      `SELECT u.*,
              (SELECT COUNT(*) FROM boards b WHERE b.owner_id = u.id) AS board_count,
              (SELECT COUNT(*) FROM pieces p JOIN boards b ON p.board_id = b.id WHERE b.owner_id = u.id) AS piece_count,
              (SELECT COUNT(*) FROM users r WHERE r.invited_by = u.id) AS invite_count
         FROM users u
         ${where}
        ORDER BY u.created_at DESC`,
    )
    .all(...params) as (UserRow & { board_count: number; piece_count: number; invite_count: number })[];

  res.json({
    users: rows.map((row) => ({
      ...publicUser(row),
      board_count: row.board_count,
      piece_count: row.piece_count,
      invite_count: row.invite_count,
    })),
  });
});

router.patch('/users/:id', (req, res) => {
  const admin = req.user as UserRow;
  const target = getUserById(req.params.id);
  if (!target) throw ApiError.notFound('USER_NOT_FOUND', '用户不存在');

  const body = (req.body ?? {}) as Record<string, unknown>;
  const hasQuota = body.quotaDelta !== undefined;
  const hasPlan = body.plan !== undefined;
  const hasStatus = body.status !== undefined;
  if (!hasQuota && !hasPlan && !hasStatus) {
    throw ApiError.badRequest('NO_CHANGES', '没有需要更新的字段');
  }

  const updates: string[] = [];
  const params: unknown[] = [];

  if (hasQuota) {
    if (typeof body.quotaDelta !== 'number' || !Number.isInteger(body.quotaDelta)) {
      throw ApiError.badRequest('INVALID_QUOTA', 'quotaDelta 必须是整数');
    }
    updates.push('board_quota = MAX(0, board_quota + ?)');
    params.push(body.quotaDelta);
  }
  if (hasPlan) {
    if (body.plan !== 'free' && body.plan !== 'pro') {
      throw ApiError.badRequest('INVALID_PLAN', 'plan 只能是 free 或 pro');
    }
    updates.push('plan = ?');
    params.push(body.plan);
  }
  if (hasStatus) {
    if (body.status !== 'active' && body.status !== 'banned') {
      throw ApiError.badRequest('INVALID_STATUS', 'status 只能是 active 或 banned');
    }
    updates.push('status = ?');
    params.push(body.status);
  }

  params.push(target.id);
  db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...params);

  const updated = getUserById(target.id) as UserRow;
  audit(admin.email, 'USER_UPDATED', 'user', target.id, body);

  res.json({ user: publicUser(updated) });
});

router.get('/stats', (_req, res) => {
  const count = (sql: string): number =>
    (db.prepare(sql).get() as { c: number }).c;

  res.json({
    users: count('SELECT COUNT(*) AS c FROM users'),
    boards: count('SELECT COUNT(*) AS c FROM boards'),
    shares: count('SELECT COUNT(*) AS c FROM boards WHERE share_token IS NOT NULL'),
    invites: count('SELECT COUNT(*) AS c FROM users WHERE invited_by IS NOT NULL'),
  });
});

router.get('/boards', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT b.*, u.email AS owner_email, u.nickname AS owner_nickname,
              (SELECT COUNT(*) FROM pieces p WHERE p.board_id = b.id) AS piece_count
         FROM boards b
         LEFT JOIN users u ON u.id = b.owner_id
        ORDER BY b.updated_at DESC`,
    )
    .all() as (BoardRow & { owner_email: string | null; owner_nickname: string | null; piece_count: number })[];

  res.json({
    boards: rows.map((row) => ({
      id: row.id,
      owner_id: row.owner_id,
      owner_email: row.owner_email,
      owner_nickname: row.owner_nickname,
      title: row.title,
      direction: row.direction,
      status: row.status,
      piece_count: row.piece_count,
      version: row.version,
      created_at: row.created_at,
      updated_at: row.updated_at,
    })),
  });
});

router.delete('/boards/:id', (req, res) => {
  const admin = req.user as UserRow;
  const board = getBoardById(req.params.id);
  if (!board) throw ApiError.notFound('BOARD_NOT_FOUND', '画板不存在');

  db.transaction(() => {
    db.prepare('DELETE FROM pieces WHERE board_id = ?').run(board.id);
    db.prepare('DELETE FROM feedback WHERE board_id = ?').run(board.id);
    db.prepare('DELETE FROM reactions WHERE board_id = ?').run(board.id);
    db.prepare('DELETE FROM boards WHERE id = ?').run(board.id);
  })();

  audit(admin.email, 'BOARD_DELETED', 'board', board.id, { title: board.title });
  res.json({ ok: true });
});

router.get('/audit', (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM audit_log ORDER BY created_at DESC, rowid DESC LIMIT 200')
    .all();
  res.json({ entries: rows });
});

router.get('/feedback', (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM product_feedback ORDER BY created_at DESC, rowid DESC LIMIT 200')
    .all() as ProductFeedbackRow[];
  res.json({ feedback: rows });
});

export { requireAdmin };
export default router;
