import { Router } from 'express';
import { requireAuth } from '../auth';
import { db, type UserRow } from '../db';

const router = Router();

router.use(requireAuth);

interface CountRow { c: number }
interface ChoiceRow { choice: 'A' | 'B'; c: number }

/**
 * Insights = 结果视角 of the same boards. Pulls reactions and feedback left by
 * visitors on the user's shared boards. No new tables: reactions/feedback are
 * written by share routes; this just aggregates them for the owner.
 */
router.get('/', (req, res) => {
  const user = req.user as UserRow;

  const boardIds = db
    .prepare('SELECT id FROM boards WHERE owner_id = ?')
    .all(user.id) as { id: string }[];
  const ids = boardIds.map((b) => b.id);

  if (ids.length === 0) {
    res.json({ summary: { boards: 0, shares: 0, reactions: 0, A: 0, B: 0, feedback: 0 }, boards: [], feedback: [] });
    return;
  }

  const placeholders = ids.map(() => '?').join(',');
  const shareCount = (db
    .prepare(`SELECT COUNT(*) AS c FROM boards WHERE owner_id = ? AND share_token IS NOT NULL`)
    .get(user.id) as CountRow).c;

  const choiceRows = db
    .prepare(`SELECT choice, COUNT(*) AS c FROM reactions WHERE board_id IN (${placeholders}) GROUP BY choice`)
    .all(...ids) as ChoiceRow[];
  const tally = { A: 0, B: 0 };
  for (const row of choiceRows) tally[row.choice] = row.c;

  const feedbackCount = (db
    .prepare(`SELECT COUNT(*) AS c FROM feedback WHERE board_id IN (${placeholders})`)
    .get(...ids) as CountRow).c;

  const boardStats = db
    .prepare(
      `SELECT b.id, b.title, b.status, b.created_at,
              (SELECT COUNT(*) FROM reactions r WHERE r.board_id = b.id AND r.choice = 'A') AS a_count,
              (SELECT COUNT(*) FROM reactions r WHERE r.board_id = b.id AND r.choice = 'B') AS b_count,
              (SELECT COUNT(*) FROM feedback f WHERE f.board_id = b.id) AS feedback_count
         FROM boards b
        WHERE b.owner_id = ?
        ORDER BY b.created_at DESC`,
    )
    .all(user.id) as {
      id: string; title: string | null; status: string; created_at: number;
      a_count: number; b_count: number; feedback_count: number;
    }[];

  const feedback = db
    .prepare(
      `SELECT f.id, f.board_id, b.title AS board_title, f.piece_id, f.nickname, f.content, f.created_at
         FROM feedback f
         JOIN boards b ON b.id = f.board_id
        WHERE b.owner_id = ?
        ORDER BY f.created_at DESC
        LIMIT 100`,
    )
    .all(user.id) as {
      id: string; board_id: string; board_title: string | null; piece_id: string;
      nickname: string | null; content: string | null; created_at: number;
    }[];

  res.json({
    summary: {
      boards: ids.length,
      shares: shareCount,
      reactions: tally.A + tally.B,
      A: tally.A,
      B: tally.B,
      feedback: feedbackCount,
    },
    boards: boardStats,
    feedback,
  });
});

export default router;
