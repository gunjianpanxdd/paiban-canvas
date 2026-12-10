import { Router } from 'express';
import {
  comparePassword,
  hashPassword,
  isAdminEmail,
  publicUser,
  requireAuth,
  signToken,
} from '../auth';
import {
  db,
  getUserByEmail,
  getUserById,
  newId,
  nowSeconds,
  randomToken,
  type UserRow,
} from '../db';
import { ApiError } from '../errors';

const router = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function requireString(body: unknown, field: string): string {
  const value = (body as Record<string, unknown> | null)?.[field];
  if (typeof value !== 'string' || value.trim() === '') {
    throw ApiError.badRequest('INVALID_PARAMS', `${field} 不能为空`);
  }
  return value.trim();
}

function uniqueInviteCode(): string {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = randomToken(8);
    const exists = db.prepare('SELECT 1 FROM users WHERE invite_code = ?').get(code);
    if (!exists) return code;
  }
  // Extremely unlikely; fall back to a UUID fragment.
  return newId().replace(/-/g, '').slice(0, 8);
}

function syncAdminFlag(user: UserRow): void {
  const flag = isAdminEmail(user.email) ? 1 : 0;
  if (user.is_admin !== flag) {
    db.prepare('UPDATE users SET is_admin = ? WHERE id = ?').run(flag, user.id);
    user.is_admin = flag;
  }
}

function authResponse(user: UserRow) {
  return { token: signToken(user), user: publicUser(user) };
}

router.post('/register', (req, res) => {
  const email = requireString(req.body, 'email').toLowerCase();
  const password = requireString(req.body, 'password');

  if (!EMAIL_RE.test(email)) {
    throw ApiError.badRequest('INVALID_EMAIL', '邮箱格式不正确');
  }
  if (password.length < 8) {
    throw ApiError.badRequest('WEAK_PASSWORD', '密码至少需要 8 位');
  }
  if (getUserByEmail(email)) {
    throw ApiError.conflict('EMAIL_EXISTS', '该邮箱已注册，请直接登录');
  }

  const inviteCodeRaw = (req.body as Record<string, unknown> | null)?.inviteCode;
  const inviteCode = typeof inviteCodeRaw === 'string' ? inviteCodeRaw.trim() : '';

  const created = db.transaction(() => {
    const inviter = inviteCode
      ? (db.prepare('SELECT * FROM users WHERE invite_code = ?').get(inviteCode) as
          | UserRow
          | undefined)
      : undefined;

    const id = newId();
    const nickname = email.split('@')[0] || '用户';
    const ownCode = uniqueInviteCode();

    db.prepare(
      `INSERT INTO users
        (id, email, password_hash, nickname, plan, board_quota, invite_code, invited_by, status, is_admin, created_at)
       VALUES (?, ?, ?, ?, 'free', 3, ?, ?, 'active', ?, ?)`,
    ).run(
      id,
      email,
      hashPassword(password),
      nickname,
      ownCode,
      inviter ? inviter.id : null,
      isAdminEmail(email) ? 1 : 0,
      nowSeconds(),
    );

    // Invite bonus: inviter gets +1 board. Invalid codes are silently ignored.
    if (inviter) {
      db.prepare('UPDATE users SET board_quota = board_quota + 1 WHERE id = ?').run(inviter.id);
    }

    return getUserById(id);
  })();

  if (!created) {
    throw new ApiError(500, 'REGISTER_FAILED', '注册失败，请稍后再试');
  }

  res.status(201).json(authResponse(created));
});

router.post('/login', (req, res) => {
  const email = requireString(req.body, 'email').toLowerCase();
  const password = requireString(req.body, 'password');

  const user = getUserByEmail(email);
  if (!user || !user.password_hash || !comparePassword(password, user.password_hash)) {
    throw ApiError.unauthorized('INVALID_CREDENTIALS', '邮箱或密码错误');
  }
  if (user.status === 'banned') {
    throw ApiError.forbidden('ACCOUNT_BANNED', '账号已被封禁');
  }

  syncAdminFlag(user);
  res.json(authResponse(user));
});

router.get('/me', requireAuth, (req, res) => {
  const user = req.user as UserRow;
  syncAdminFlag(user);
  res.json({ user: publicUser(user) });
});

export default router;
