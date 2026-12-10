import { Router } from 'express';
import { requireAuth } from '../auth';
import { db, newId, nowSeconds, type PieceRow, type UserRow } from '../db';

const router = Router();

router.use(requireAuth);

interface PieceData {
  src?: string;
  caption?: string;
  alt?: string;
  name?: string;
  kind?: string;
}

function parseData(raw: string | null): PieceData {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

interface CategoryRow { id: string; owner_id: string; name: string; created_at: number }

/** Category list. The 默认素材 bucket is implicit (category_id NULL) since the
    v5 migration — no literal row is seeded anymore, so it can never collide
    with a user category of the same name. */
function ensureCategories(ownerId: string): { id: string; name: string }[] {
  return db
    .prepare('SELECT id, name FROM media_categories WHERE owner_id = ? ORDER BY created_at ASC')
    .all(ownerId) as { id: string; name: string }[];
}

/**
 * Media library = the素材视角 of the same boards. It aggregates photo/card
 * pieces across all of the user's boards and groups them by image src, so a
 * single image shows every board/section that uses it (reverse lookup).
 * Pieces + boards hold the content; media_categories / media_assignments
 * hold the user's own grouping per image src.
 */
router.get('/', (req, res) => {
  const user = req.user as UserRow;
  const rows = db
    .prepare(
      `SELECT p.*, b.title AS board_title
         FROM pieces p
         JOIN boards b ON b.id = p.board_id
        WHERE b.owner_id = ? AND p.kind IN ('photo', 'card')
        ORDER BY b.updated_at DESC, p.z ASC`,
    )
    .all(user.id) as (PieceRow & { board_title: string | null })[];

  const bySrc = new Map<string, {
    src: string;
    caption: string | null;
    alt: string | null;
    uses: { boardId: string; boardTitle: string | null; pieceId: string; tag: string | null; kind: string }[];
  }>();

  for (const row of rows) {
    const data = parseData(row.data);
    const src = data.src || '';
    if (!src) continue;
    let item = bySrc.get(src);
    if (!item) {
      item = { src, caption: data.caption || data.name || null, alt: data.alt || null, uses: [] };
      bySrc.set(src, item);
    }
    item.uses.push({
      boardId: row.board_id,
      boardTitle: row.board_title,
      pieceId: row.id,
      tag: row.tag,
      kind: row.kind,
    });
  }

  const categories = ensureCategories(user.id);
  const validIds = new Set(categories.map(c => c.id));
  const assignmentRows = db
    .prepare('SELECT src, category_id FROM media_assignments WHERE owner_id = ?')
    .all(user.id) as { src: string; category_id: string | null }[];
  // Stale assignments (category deleted) fall back to 默认素材.
  const assignmentBySrc = new Map<string, string | null>();
  for (const a of assignmentRows) {
    assignmentBySrc.set(a.src, a.category_id && validIds.has(a.category_id) ? a.category_id : null);
  }

  const media = Array.from(bySrc.values()).map(m => ({
    ...m,
    categoryId: assignmentBySrc.get(m.src) ?? null,
  }));
  res.json({ media, categories, total: media.length });
});

/** Create a user-defined category. */
router.post('/categories', (req, res) => {
  const user = req.user as UserRow;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name || name.length > 20) {
    res.status(400).json({ error: { code: 'INVALID_NAME', message: '分类名称需为 1-20 个字符' } });
    return;
  }
  const dup = db
    .prepare('SELECT 1 FROM media_categories WHERE owner_id = ? AND name = ?')
    .get(user.id, name);
  if (dup) {
    res.status(409).json({ error: { code: 'DUPLICATE_NAME', message: '已有同名分类' } });
    return;
  }
  const id = newId();
  db.prepare(
    'INSERT INTO media_categories (id, owner_id, name, created_at) VALUES (?, ?, ?, ?)',
  ).run(id, user.id, name, nowSeconds());
  res.status(201).json({ category: { id, name } });
});

/** Assign one image (by src) to a category; null = 默认素材. */
router.patch('/assignments', (req, res) => {
  const user = req.user as UserRow;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const src = typeof body.src === 'string' ? body.src : '';
  const categoryId = body.categoryId === null || body.categoryId === undefined ? null : body.categoryId;
  if (!src) {
    res.status(400).json({ error: { code: 'INVALID_SRC', message: '缺少素材地址' } });
    return;
  }
  if (categoryId !== null) {
    const owned = db
      .prepare('SELECT 1 FROM media_categories WHERE id = ? AND owner_id = ?')
      .get(categoryId, user.id);
    if (!owned) {
      res.status(404).json({ error: { code: 'CATEGORY_NOT_FOUND', message: '分类不存在' } });
      return;
    }
  }
  db.prepare(
    `INSERT INTO media_assignments (owner_id, src, category_id) VALUES (?, ?, ?)
     ON CONFLICT(owner_id, src) DO UPDATE SET category_id = excluded.category_id`,
  ).run(user.id, src, categoryId);
  res.json({ ok: true, src, categoryId });
});

/** Delete a category; its images fall back to 默认素材. */
router.delete('/categories/:id', (req, res) => {
  const user = req.user as UserRow;
  const owned = db
    .prepare('SELECT id FROM media_categories WHERE id = ? AND owner_id = ?')
    .get(req.params.id, user.id) as { id: string } | undefined;
  if (!owned) {
    res.status(404).json({ error: { code: 'CATEGORY_NOT_FOUND', message: '分类不存在' } });
    return;
  }
  db.transaction(() => {
    db.prepare('UPDATE media_assignments SET category_id = NULL WHERE owner_id = ? AND category_id = ?')
      .run(user.id, owned.id);
    db.prepare('DELETE FROM media_categories WHERE id = ?').run(owned.id);
  })();
  res.json({ ok: true });
});

export default router;
