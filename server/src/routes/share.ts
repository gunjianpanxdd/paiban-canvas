import { Router } from 'express';
import {
  db,
  deserializePiece,
  getBoardByShareToken,
  getUserById,
  newId,
  nowSeconds,
  type BoardRow,
  type FeedbackRow,
  type PieceRow,
} from '../db';
import { ApiError } from '../errors';

const router = Router();

function boardForToken(token: string): BoardRow {
  const board = getBoardByShareToken(token);
  if (!board) throw ApiError.notFound('SHARE_NOT_FOUND', '分享链接不存在或已失效');
  return board;
}

function publicShareBoard(row: BoardRow) {
  let content: unknown = null;
  if (row.content) { try { content = JSON.parse(row.content); } catch { content = null; } }
  return {
    id: row.id,
    title: row.title,
    direction: row.direction,
    status: row.status,
    cover: row.cover,
    content,
    version: row.version,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

router.get('/:token', (req, res) => {
  const board = boardForToken(req.params.token);

  const supplied = typeof req.query.password === 'string' ? req.query.password : '';
  if (board.share_password && supplied !== board.share_password) {
    throw ApiError.unauthorized('PASSWORD_REQUIRED', '该分享需要密码');
  }

  const pieces = db
    .prepare('SELECT * FROM pieces WHERE board_id = ? ORDER BY z ASC')
    .all(board.id) as PieceRow[];
  const creator = getUserById(board.owner_id);

  res.json({
    board: publicShareBoard(board),
    pieces: pieces.map(deserializePiece),
    creator: { nickname: creator?.nickname || '匿名创作者' },
  });
});

/** 分享页只读反馈：访客能看到这块板上已有的留言气泡（不含已读状态）。 */
router.get('/:token/feedback', (req, res) => {
  const board = boardForToken(req.params.token);
  const rows = db
    .prepare(
      `SELECT f.id, f.piece_id, f.nickname, f.content, f.created_at
         FROM feedback f WHERE f.board_id = ? ORDER BY f.created_at DESC`,
    )
    .all(board.id) as {
      id: string; piece_id: string; nickname: string | null; content: string | null; created_at: number;
    }[];
  res.json({ feedback: rows });
});

router.post('/:token/feedback', (req, res) => {
  const board = boardForToken(req.params.token);
  const body = (req.body ?? {}) as Record<string, unknown>;

  const pieceId = typeof body.pieceId === 'string' ? body.pieceId.trim() : '';
  const content = typeof body.content === 'string' ? body.content.trim() : '';
  if (!pieceId) throw ApiError.badRequest('INVALID_PIECE_ID', 'pieceId 不能为空');
  if (!content) throw ApiError.badRequest('INVALID_CONTENT', '评论内容不能为空');

  const nickname =
    typeof body.nickname === 'string' && body.nickname.trim()
      ? body.nickname.trim()
      : '访客';

  const id = newId();
  db.prepare(
    `INSERT INTO feedback (id, board_id, piece_id, nickname, content, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(id, board.id, pieceId, nickname, content, nowSeconds());

  const feedback = db.prepare('SELECT * FROM feedback WHERE id = ?').get(id) as FeedbackRow;
  res.status(201).json({ feedback });
});

router.post('/:token/reaction', (req, res) => {
  const board = boardForToken(req.params.token);
  const body = (req.body ?? {}) as Record<string, unknown>;

  const choice = body.choice;
  if (choice !== 'A' && choice !== 'B') {
    throw ApiError.badRequest('INVALID_CHOICE', 'choice 必须是 A 或 B');
  }
  const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
  if (!sessionId) throw ApiError.badRequest('INVALID_SESSION', 'sessionId 不能为空');

  db.prepare(
    `INSERT INTO reactions (id, board_id, choice, session_id, created_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(board_id, session_id)
     DO UPDATE SET choice = excluded.choice, created_at = excluded.created_at`,
  ).run(newId(), board.id, choice, sessionId, nowSeconds());

  res.json({ ok: true });
});

export default router;
