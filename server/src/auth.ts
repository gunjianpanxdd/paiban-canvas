import type { NextFunction, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { ADMIN_EMAILS, JWT_SECRET } from './config';
import { getUserById, type UserRow } from './db';
import { ApiError } from './errors';

export interface JwtPayload {
  sub: string;
  email: string;
  iat?: number;
  exp?: number;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: UserRow;
    }
  }
}

/** Sign a 12-hour token for a user. */
export function signToken(user: Pick<UserRow, 'id' | 'email'>): string {
  return jwt.sign({ email: user.email.toLowerCase() }, JWT_SECRET, {
    subject: user.id,
    expiresIn: '12h',
  });
}

/** Verify a token and return its payload, or null when invalid/expired. */
export function verifyToken(token: string): JwtPayload | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (decoded && typeof decoded === 'object' && typeof decoded.sub === 'string') {
      return decoded as JwtPayload;
    }
    return null;
  } catch {
    return null;
  }
}

export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, 10);
}

export function comparePassword(password: string, hash: string): boolean {
  return bcrypt.compareSync(password, hash);
}

/**
 * Admin status is always derived from the current .env whitelist, never from
 * the persisted `users.is_admin` column. Recomputed on every call (login/me).
 */
export function isAdminEmail(email: string): boolean {
  return ADMIN_EMAILS.has(email.trim().toLowerCase());
}

/** Shape of the `user` object returned by every auth-facing endpoint. */
export function publicUser(row: UserRow) {
  return {
    id: row.id,
    email: row.email,
    nickname: row.nickname,
    plan: row.plan,
    board_quota: row.board_quota,
    invite_code: row.invite_code,
    invited_by: row.invited_by,
    status: row.status,
    is_admin: isAdminEmail(row.email),
    created_at: row.created_at,
  };
}

function bearerToken(req: Request): string | null {
  const header = req.header('Authorization');
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1] : null;
}

function loadUserFromToken(token: string): UserRow | null {
  const payload = verifyToken(token);
  if (!payload) return null;
  const user = getUserById(payload.sub);
  if (!user || user.status === 'banned') return null;
  return user;
}

/** Require a valid bearer token; attaches the user to `req.user`. */
export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = bearerToken(req);
  if (!token) {
    next(ApiError.unauthorized('AUTH_REQUIRED'));
    return;
  }
  const user = loadUserFromToken(token);
  if (!user) {
    next(ApiError.unauthorized('INVALID_TOKEN', '登录已过期或账号不可用，请重新登录'));
    return;
  }
  req.user = user;
  next();
}

/** Attach a user when a valid token is present, otherwise continue anonymously. */
export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = bearerToken(req);
  if (token) {
    const user = loadUserFromToken(token);
    if (user) req.user = user;
  }
  next();
}
