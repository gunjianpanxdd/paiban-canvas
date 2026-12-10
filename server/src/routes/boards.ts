import { Router } from 'express';
import { requireAuth } from '../auth';
import { CORS_ORIGIN } from '../config';
import {
  db,
  getBoardById,
  newId,
  nowSeconds,
  randomToken,
  deserializePiece,
  type BoardRow,
  type PieceRow,
  type UserRow,
} from '../db';
import { ApiError } from '../errors';

const router = Router();

router.use(requireAuth);

const VALID_KINDS = new Set(['photo', 'note', 'swatch', 'line', 'card', 'emoji']);
const PIECE_COLUMNS = new Set([
  'id',
  'board_id',
  'kind',
  'tag',
  'x',
  'y',
  'w',
  'rotation',
  'z',
  'data',
  'version',
  'created_at',
  'updated_at',
]);

function publicBoard(row: BoardRow) {
  const count = db
    .prepare('SELECT COUNT(*) AS c FROM pieces WHERE board_id = ?')
    .get(row.id) as { c: number };
  return {
    id: row.id,
    owner_id: row.owner_id,
    title: row.title,
    direction: row.direction,
    status: row.status,
    share_token: row.share_token,
    has_password: Boolean(row.share_password),
    cover: row.cover,
    version: row.version,
    piece_count: count.c,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function ownedBoard(id: string, userId: string): BoardRow {
  const board = getBoardById(id);
  if (!board) throw ApiError.notFound('BOARD_NOT_FOUND', '画板不存在');
  if (board.owner_id !== userId) throw ApiError.forbidden('NOT_OWNER', '只能操作自己的画板');
  return board;
}

function shareToken(): string {
  for (let attempt = 0; attempt < 10; attempt++) {
    const token = randomToken(12);
    if (!db.prepare('SELECT 1 FROM boards WHERE share_token = ?').get(token)) return token;
  }
  return newId().replace(/-/g, '');
}

interface NormalizedPiece {
  id: string;
  board_id: string;
  kind: PieceRow['kind'];
  tag: string | null;
  x: number;
  y: number;
  w: number;
  rotation: number;
  z: number;
  data: string;
  version: number;
}

function numberOr(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function normalizePiece(input: unknown, boardId: string): NormalizedPiece {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw ApiError.badRequest('INVALID_PIECE', '素材数据格式不正确');
  }
  const raw = input as Record<string, unknown>;
  const kind = raw.kind;
  if (typeof kind !== 'string' || !VALID_KINDS.has(kind)) {
    throw ApiError.badRequest('INVALID_PIECE', '素材类型不合法');
  }

  let data: unknown = raw.data;
  if (data === undefined || data === null) {
    const rest: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(raw)) {
      if (!PIECE_COLUMNS.has(key)) rest[key] = value;
    }
    data = rest;
  }

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : newId(),
    board_id: boardId,
    kind: kind as PieceRow['kind'],
    tag: typeof raw.tag === 'string' ? raw.tag : null,
    x: numberOr(raw.x),
    y: numberOr(raw.y),
    w: numberOr(raw.w),
    rotation: numberOr(raw.rotation),
    z: numberOr(raw.z, 1),
    data: typeof data === 'string' ? data : JSON.stringify(data),
    version: typeof raw.version === 'number' && Number.isFinite(raw.version) ? raw.version : 1,
  };
}

router.get('/:id', (req, res) => {
  const user = req.user as UserRow;
  const board = ownedBoard(req.params.id, user.id);
  const rows = db.prepare('SELECT * FROM pieces WHERE board_id = ? ORDER BY z ASC').all(board.id) as PieceRow[];
  let content: unknown = null;
  if (board.content) { try { content = JSON.parse(board.content); } catch { content = null; } }
  res.json({
    board: { ...publicBoard(board), content },
    pieces: rows.map(deserializePiece),
  });
});

router.get('/', (req, res) => {
  const user = req.user as UserRow;
  const rows = db
    .prepare('SELECT * FROM boards WHERE owner_id = ? ORDER BY updated_at DESC')
    .all(user.id) as BoardRow[];
  res.json({ boards: rows.map(publicBoard) });
});

router.post('/', (req, res) => {
  const user = req.user as UserRow;
  const body = (req.body ?? {}) as Record<string, unknown>;

  if (user.plan !== 'pro') {
    const count = (db.prepare('SELECT COUNT(*) AS c FROM boards WHERE owner_id = ?').get(user.id) as { c: number }).c;
    if (count >= user.board_quota) {
      throw ApiError.forbidden('QUOTA_EXCEEDED', '画板额度已用完，升级 Pro 可创建无限画板');
    }
  }

  const title = typeof body.title === 'string' ? body.title.trim() : '未命名画板';
  const direction = typeof body.direction === 'string' ? body.direction.trim() : null;
  const id = newId();
  const timestamp = nowSeconds();

  db.prepare(
    `INSERT INTO boards
      (id, owner_id, title, direction, status, share_token, share_password, cover, version, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'draft', ?, NULL, NULL, 1, ?, ?)`,
  ).run(id, user.id, title, direction, shareToken(), timestamp, timestamp);

  const board = getBoardById(id) as BoardRow;
  res.status(201).json({ board: publicBoard(board) });
});

router.put('/:id', (req, res) => {
  const user = req.user as UserRow;
  const board = ownedBoard(req.params.id, user.id);
  const body = (req.body ?? {}) as Record<string, unknown>;

  if (body.version !== undefined) {
    if (typeof body.version !== 'number' || !Number.isInteger(body.version)) {
      throw ApiError.badRequest('INVALID_VERSION', '版本号必须是整数');
    }
    if (body.version !== board.version) {
      throw ApiError.conflict('VERSION_CONFLICT', '画板已在别处修改，请刷新后重试');
    }
  }

  const title = typeof body.title === 'string' ? body.title.trim() : board.title;
  const direction =
    typeof body.direction === 'string' ? body.direction.trim() : board.direction;
  const cover = typeof body.cover === 'string' ? body.cover : board.cover;
  const content = body.content !== undefined
    ? (typeof body.content === 'string' ? body.content : JSON.stringify(body.content))
    : board.content;
  const nextVersion = board.version + 1;
  const timestamp = nowSeconds();

  let pieces: NormalizedPiece[] | null = null;
  if (body.pieces !== undefined) {
    if (!Array.isArray(body.pieces)) {
      throw ApiError.badRequest('INVALID_PIECES', 'pieces 必须是数组');
    }
    pieces = body.pieces.map((piece) => normalizePiece(piece, board.id));
    const ids = new Set<string>();
    for (const piece of pieces) {
      if (ids.has(piece.id)) {
        throw ApiError.badRequest('DUPLICATE_PIECE_ID', '素材 id 不能重复');
      }
      ids.add(piece.id);
    }
  }

  db.transaction(() => {
    db.prepare(
      `UPDATE boards
         SET title = ?, direction = ?, cover = ?, content = ?, version = ?, updated_at = ?
       WHERE id = ?`,
    ).run(title, direction, cover, content, nextVersion, timestamp, board.id);

    if (pieces) {
      db.prepare('DELETE FROM pieces WHERE board_id = ?').run(board.id);
      const insert = db.prepare(
        `INSERT INTO pieces
          (id, board_id, kind, tag, x, y, w, rotation, z, data, version)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const piece of pieces) {
        insert.run(
          piece.id,
          piece.board_id,
          piece.kind,
          piece.tag,
          piece.x,
          piece.y,
          piece.w,
          piece.rotation,
          piece.z,
          piece.data,
          piece.version,
        );
      }
    }
  })();

  const updated = getBoardById(board.id) as BoardRow;
  const rows = db.prepare('SELECT * FROM pieces WHERE board_id = ? ORDER BY z ASC').all(board.id) as PieceRow[];
  res.json({
    board: publicBoard(updated),
    version: nextVersion,
    pieces: rows.map(deserializePiece),
  });
});

/** Board workflow status: 摊开(draft) → 验证(review) → 定稿(final). Only the
    three existing values are accepted. Independent of share links. */
const VALID_STATUSES = new Set(['draft', 'review', 'final']);

router.patch('/:id/status', (req, res) => {
  const user = req.user as UserRow;
  const board = ownedBoard(req.params.id, user.id);
  const body = (req.body ?? {}) as Record<string, unknown>;

  const status = body.status;
  if (typeof status !== 'string' || !VALID_STATUSES.has(status)) {
    throw ApiError.badRequest('INVALID_STATUS', 'status 只能是 draft、review 或 final');
  }
  if (body.version !== undefined) {
    if (typeof body.version !== 'number' || !Number.isInteger(body.version)) {
      throw ApiError.badRequest('INVALID_VERSION', '版本号必须是整数');
    }
    if (body.version !== board.version) {
      throw ApiError.conflict('VERSION_CONFLICT', '画板已在别处修改，请刷新后重试');
    }
  }

  db.prepare('UPDATE boards SET status = ?, version = version + 1, updated_at = ? WHERE id = ?')
    .run(status, nowSeconds(), board.id);

  const updated = getBoardById(board.id) as BoardRow;
  res.json({ board: publicBoard(updated) });
});

/** 访客在分享页对素材留下的反馈，按素材聚合；本账号在画布气泡/左栏里读。 */
router.get('/:id/feedback', (req, res) => {
  const user = req.user as UserRow;
  const board = ownedBoard(req.params.id, user.id);
  const rows = db
    .prepare(
      `SELECT f.id, f.board_id, f.piece_id, f.nickname, f.content, f.created_at, f.is_read,
              p.kind AS piece_kind, p.data AS piece_data
         FROM feedback f
         LEFT JOIN pieces p ON p.board_id = f.board_id AND p.id = f.piece_id
        WHERE f.board_id = ?
        ORDER BY f.created_at DESC`,
    )
    .all(board.id) as {
      id: string; board_id: string; piece_id: string; nickname: string | null; content: string | null;
      created_at: number; is_read: number; piece_kind: string | null; piece_data: string | null;
    }[];
  const feedback = rows.map(r => {
    let caption = '';
    try { const d = r.piece_data ? JSON.parse(r.piece_data) : {}; caption = d.caption || d.text || d.name || ''; } catch { /* ignore */ }
    return { ...r, is_read: !!r.is_read, caption, kind: r.piece_kind || 'photo' };
  });
  res.json({ feedback });
});

/** 标记反馈已查看。允许传单条 id 或一次 mark-all（body.all = true）。 */
router.post('/:id/feedback/read', (req, res) => {
  const user = req.user as UserRow;
  const board = ownedBoard(req.params.id, user.id);
  const body = (req.body ?? {}) as Record<string, unknown>;
  if (body.all === true) {
    db.prepare('UPDATE feedback SET is_read = 1 WHERE board_id = ?').run(board.id);
  } else {
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    if (!id) throw ApiError.badRequest('INVALID_ID', '缺少反馈 id');
    db.prepare('UPDATE feedback SET is_read = 1 WHERE id = ? AND board_id = ?').run(id, board.id);
  }
  res.json({ ok: true });
});

router.delete('/:id', (req, res) => {
  const user = req.user as UserRow;
  const board = ownedBoard(req.params.id, user.id);

  db.transaction(() => {
    db.prepare('DELETE FROM pieces WHERE board_id = ?').run(board.id);
    db.prepare('DELETE FROM feedback WHERE board_id = ?').run(board.id);
    db.prepare('DELETE FROM reactions WHERE board_id = ?').run(board.id);
    db.prepare('DELETE FROM boards WHERE id = ?').run(board.id);
  })();

  res.json({ ok: true });
});

router.post('/:id/share', (req, res) => {
  const user = req.user as UserRow;
  const board = ownedBoard(req.params.id, user.id);
  const body = (req.body ?? {}) as Record<string, unknown>;

  const password = typeof body.password === 'string' ? body.password : '';
  if (password && user.plan !== 'pro') {
    throw ApiError.forbidden('PRO_REQUIRED', '密码保护是 Pro 功能');
  }

  // Share is purely "give people a link" — it never touches board status.
  const token = board.share_token || shareToken();
  db.prepare(
    'UPDATE boards SET share_token = ?, share_password = ?, updated_at = ? WHERE id = ?',
  ).run(token, password || null, nowSeconds(), board.id);

  res.json({ shareToken: token, url: `${CORS_ORIGIN}/s/${token}` });
});

/** A3: take the link back without touching the board workflow status. */
router.post('/:id/share/revoke', (req, res) => {
  const user = req.user as UserRow;
  const board = ownedBoard(req.params.id, user.id);
  db.prepare(
    'UPDATE boards SET share_token = NULL, share_password = NULL, updated_at = ? WHERE id = ?',
  ).run(nowSeconds(), board.id);
  res.json({ ok: true });
});

export default router;
