import { Router } from 'express';
import { requireAuth } from '../auth';
import { CORS_ORIGIN, INVITE_CODE } from '../config';
import { db, randomToken, type UserRow } from '../db';

const router = Router();

router.use(requireAuth);

router.get('/invite', (req, res) => {
  const user = req.user as UserRow;

  let code = user.invite_code;
  if (!code) {
    code = randomToken(8);
    db.prepare('UPDATE users SET invite_code = ? WHERE id = ?').run(code, user.id);
  }

  res.json({
    code,
    url: `${CORS_ORIGIN}/i/${code}`,
    // Generic code from .env, surfaced for support/debug only.
    genericCode: INVITE_CODE,
  });
});

router.post('/upgrade', (_req, res) => {
  // Payment provider is not wired up yet — return a placeholder.
  res.json({ checkoutUrl: '#placeholder' });
});

export default router;
