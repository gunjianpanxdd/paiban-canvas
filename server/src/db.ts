import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'paiban-canvas.db');

fs.mkdirSync(DATA_DIR, { recursive: true });

export const db = new Database(DB_PATH);

// WAL gives better read/write concurrency and is safe for a single local process.
db.pragma('journal_mode = WAL');
db.pragma('synchronous = NORMAL');

const SCHEMA_VERSION = 3;

function migrate(): void {
  const row = db
    .prepare("SELECT value FROM meta WHERE key = 'schema_version'")
    .get() as { value: string } | undefined;
  const current = row ? Number(row.value) : 0;

  // v2: full content JSON on boards (schema versioned on the client).
  // Only migrate an existing v1 database; a fresh DB gets `content` in the main DDL.
  if (current === 1) {
    const columns = db.prepare("PRAGMA table_info('boards')").all() as { name: string }[];
    if (columns.length && !columns.some(c => c.name === 'content')) {
      db.exec('ALTER TABLE boards ADD COLUMN content TEXT');
      db.prepare("UPDATE meta SET value = '2' WHERE key = 'schema_version'").run();
    }
  }

  // v3: pieces.id was a global PRIMARY KEY — two boards seeded from the same
  // template share piece ids (p-marsh, n-1, ...) and the second save died on
  // UNIQUE constraint. Identity is (board_id, id). Detection is structural
  // (not version-gated) so a DB whose meta jumped ahead still self-heals.
  {
    const pk = db.prepare("PRAGMA table_info('pieces')").all() as { pk: number; name: string }[];
    const isComposite = pk.filter(c => c.pk > 0).map(c => c.name).sort().join(',') === 'board_id,id';
    if (pk.length && !isComposite) {
      const rebuild = db.transaction(() => {
        db.exec(`
          CREATE TABLE pieces_v3 (
            id       TEXT NOT NULL,
            board_id TEXT NOT NULL,
            kind     TEXT NOT NULL CHECK (kind IN ('photo', 'note', 'swatch', 'line', 'card')),
            tag      TEXT,
            x        REAL NOT NULL DEFAULT 0,
            y        REAL NOT NULL DEFAULT 0,
            w        REAL NOT NULL DEFAULT 0,
            rotation REAL NOT NULL DEFAULT 0,
            z        INTEGER NOT NULL DEFAULT 0,
            data     TEXT,
            version  INTEGER NOT NULL DEFAULT 1,
            PRIMARY KEY (board_id, id)
          );
          INSERT OR IGNORE INTO pieces_v3 SELECT id, board_id, kind, tag, x, y, w, rotation, z, data, version FROM pieces;
          DROP TABLE pieces;
          ALTER TABLE pieces_v3 RENAME TO pieces;
        `);
      });
      rebuild();
    }
  }

  // v4: pieces.kind now allows 'emoji' (sticker). Detection is structural —
  // rebuild the table whenever the CHECK constraint predates emoji.
  {
    const master = db
      .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'pieces'")
      .get() as { sql: string } | undefined;
    if (master?.sql && !master.sql.includes("'emoji'")) {
      const rebuild = db.transaction(() => {
        db.exec(`
          CREATE TABLE pieces_v4 (
            id       TEXT NOT NULL,
            board_id TEXT NOT NULL,
            kind     TEXT NOT NULL CHECK (kind IN ('photo', 'note', 'swatch', 'line', 'card', 'emoji')),
            tag      TEXT,
            x        REAL NOT NULL DEFAULT 0,
            y        REAL NOT NULL DEFAULT 0,
            w        REAL NOT NULL DEFAULT 0,
            rotation REAL NOT NULL DEFAULT 0,
            z        INTEGER NOT NULL DEFAULT 0,
            data     TEXT,
            version  INTEGER NOT NULL DEFAULT 1,
            PRIMARY KEY (board_id, id)
          );
          INSERT OR IGNORE INTO pieces_v4 SELECT id, board_id, kind, tag, x, y, w, rotation, z, data, version FROM pieces;
          DROP TABLE pieces;
          ALTER TABLE pieces_v4 RENAME TO pieces;
        `);
      });
      rebuild();
    }
  }

  if (current >= SCHEMA_VERSION) return;

  const apply = db.transaction(() => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id            TEXT PRIMARY KEY,
        email         TEXT NOT NULL UNIQUE,
        password_hash TEXT,
        nickname      TEXT,
        plan          TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'pro')),
        board_quota   INTEGER NOT NULL DEFAULT 3,
        invite_code   TEXT UNIQUE,
        invited_by    TEXT,
        status        TEXT NOT NULL DEFAULT 'active',
        is_admin      INTEGER NOT NULL DEFAULT 0,
        created_at    INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_users_invited_by ON users(invited_by);

      CREATE TABLE IF NOT EXISTS boards (
        id             TEXT PRIMARY KEY,
        owner_id       TEXT NOT NULL,
        title          TEXT,
        direction      TEXT,
        status         TEXT NOT NULL DEFAULT 'draft',
        share_token    TEXT UNIQUE,
        share_password TEXT,
        cover          TEXT,
        content        TEXT,
        version        INTEGER NOT NULL DEFAULT 1,
        created_at     INTEGER NOT NULL,
        updated_at     INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_boards_owner_id ON boards(owner_id);

      CREATE TABLE IF NOT EXISTS pieces (
        id      TEXT NOT NULL,
        board_id TEXT NOT NULL,
        kind    TEXT NOT NULL CHECK (kind IN ('photo', 'note', 'swatch', 'line', 'card')),
        tag     TEXT,
        x       REAL NOT NULL DEFAULT 0,
        y       REAL NOT NULL DEFAULT 0,
        w       REAL NOT NULL DEFAULT 0,
        rotation REAL NOT NULL DEFAULT 0,
        z       INTEGER NOT NULL DEFAULT 0,
        data    TEXT,
        version INTEGER NOT NULL DEFAULT 1,
        PRIMARY KEY (board_id, id)
      );
      CREATE INDEX IF NOT EXISTS idx_pieces_board_id ON pieces(board_id);

      CREATE TABLE IF NOT EXISTS feedback (
        id         TEXT PRIMARY KEY,
        board_id   TEXT NOT NULL,
        piece_id   TEXT NOT NULL,
        nickname   TEXT,
        content    TEXT,
        created_at INTEGER NOT NULL,
        is_read    INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS idx_feedback_board_id ON feedback(board_id);

      CREATE TABLE IF NOT EXISTS reactions (
        id         TEXT PRIMARY KEY,
        board_id   TEXT NOT NULL,
        choice     TEXT NOT NULL CHECK (choice IN ('A', 'B')),
        session_id TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        UNIQUE (board_id, session_id)
      );

      CREATE TABLE IF NOT EXISTS audit_log (
        id          TEXT PRIMARY KEY,
        admin_email TEXT NOT NULL,
        action      TEXT NOT NULL,
        target_type TEXT,
        target_id   TEXT,
        detail      TEXT,
        created_at  INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_audit_log_created_at ON audit_log(created_at);
    `);

    db.prepare(
      "INSERT INTO meta (key, value) VALUES ('schema_version', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    ).run(String(SCHEMA_VERSION));
  });

  apply();
}

  // meta must exist before we can read the version; create it unconditionally.
db.exec(`
  CREATE TABLE IF NOT EXISTS meta (
    key   TEXT PRIMARY KEY,
    value TEXT
  );
`);

// migrate() builds every core table. It must run BEFORE any statement below
// that touches boards / feedback / media tables — on a fresh volume (Docker
// first boot) those tables do not exist yet. migrate() itself is safe on an
// empty DB: PRAGMA checks return [] and are skipped, then apply() creates all.
migrate();

// Product feedback from the floating bubble (guests and users). Structural
// (not version-gated) so an existing database self-heals on boot.
db.exec(`
  CREATE TABLE IF NOT EXISTS product_feedback (
    id         TEXT PRIMARY KEY,
    user_id    TEXT,
    email      TEXT,
    page       TEXT,
    content    TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_product_feedback_created ON product_feedback(created_at);
`);

// B2: feedback can carry one uploaded screenshot. Structural ALTER so
// existing databases self-heal on boot (no version bump required).
{
  const cols = db.prepare("PRAGMA table_info('product_feedback')").all() as { name: string }[];
  if (cols.length && !cols.some(c => c.name === 'image_url')) {
    db.exec('ALTER TABLE product_feedback ADD COLUMN image_url TEXT');
  }
}

// 访客反馈的「已查看」状态：幂等 ALTER，旧库自愈。分享页气泡与左栏未读 tab 依赖它。
{
  const cols = db.prepare("PRAGMA table_info('feedback')").all() as { name: string }[];
  if (cols.length && !cols.some(c => c.name === 'is_read')) {
    db.exec('ALTER TABLE feedback ADD COLUMN is_read INTEGER NOT NULL DEFAULT 0');
    db.exec('CREATE INDEX IF NOT EXISTS idx_feedback_piece ON feedback(board_id, piece_id)');
  }
}

// Status semantics v2: 摊开(draft) / 验证(review) / 定稿(final). Legacy
// shared/protected rows map onto the new names — idempotent (after the first
// boot no rows carry the old values). Share links are independent of status.
db.prepare("UPDATE boards SET status = 'review' WHERE status = 'shared'").run();
db.prepare("UPDATE boards SET status = 'final' WHERE status = 'protected'").run();

// Media library categories. Media items themselves stay derived from pieces;
// these two tables only hold the user's own grouping per image src.
// category_id NULL (or missing row) means the implicit 默认素材 bucket.
db.exec(`
  CREATE TABLE IF NOT EXISTS media_categories (
    id         TEXT PRIMARY KEY,
    owner_id   TEXT NOT NULL,
    name       TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_media_categories_owner ON media_categories(owner_id);
  CREATE TABLE IF NOT EXISTS media_assignments (
    owner_id    TEXT NOT NULL,
    src         TEXT NOT NULL,
    category_id TEXT,
    PRIMARY KEY (owner_id, src)
  );
`);

// v5: the seeded literal「默认素材」row collides with the implicit NULL bucket
// (UI already renders NULL as 默认素材) — merge its assignments into NULL and
// drop those rows so the bucket appears exactly once everywhere.
db.prepare(
  `UPDATE media_assignments SET category_id = NULL
     WHERE category_id IN (SELECT id FROM media_categories WHERE name = '默认素材')`,
).run();
db.prepare(`DELETE FROM media_categories WHERE name = '默认素材'`).run();

// ---------- Row types ----------

export interface UserRow {
  id: string;
  email: string;
  password_hash: string | null;
  nickname: string | null;
  plan: 'free' | 'pro';
  board_quota: number;
  invite_code: string | null;
  invited_by: string | null;
  status: string;
  is_admin: number;
  created_at: number;
}

export interface BoardRow {
  id: string;
  owner_id: string;
  title: string | null;
  direction: string | null;
  status: string;
  share_token: string | null;
  share_password: string | null;
  cover: string | null;
  content: string | null;
  version: number;
  created_at: number;
  updated_at: number;
}

export interface PieceRow {
  id: string;
  board_id: string;
  kind: 'photo' | 'note' | 'swatch' | 'line' | 'card';
  tag: string | null;
  x: number;
  y: number;
  w: number;
  rotation: number;
  z: number;
  data: string | null;
  version: number;
}

export interface FeedbackRow {
  id: string;
  board_id: string;
  piece_id: string;
  nickname: string | null;
  content: string | null;
  created_at: number;
}

export interface ProductFeedbackRow {
  id: string;
  user_id: string | null;
  email: string | null;
  page: string | null;
  content: string;
  image_url: string | null;
  created_at: number;
}

export interface ReactionRow {
  id: string;
  board_id: string;
  choice: 'A' | 'B';
  session_id: string;
  created_at: number;
}

export interface AuditRow {
  id: string;
  admin_email: string;
  action: string;
  target_type: string | null;
  target_id: string | null;
  detail: string | null;
  created_at: number;
}

// ---------- Helpers ----------

export function nowSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

export function newId(): string {
  return crypto.randomUUID();
}

/** Generate a URL-safe random token of the requested length. */
export function randomToken(length = 12): string {
  return crypto
    .randomBytes(Math.ceil(length * 0.75))
    .toString('base64url')
    .slice(0, length);
}

/** Parse a PieceRow's JSON `data` into a plain object for API responses. */
export function deserializePiece(row: PieceRow): Record<string, unknown> & {
  id: string;
  board_id: string;
  kind: PieceRow['kind'];
  version: number;
} {
  let data: Record<string, unknown> = {};
  if (row.data) {
    try {
      const parsed = JSON.parse(row.data);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        data = parsed as Record<string, unknown>;
      }
    } catch {
      data = {};
    }
  }
  return {
    ...data,
    id: row.id,
    board_id: row.board_id,
    kind: row.kind,
    tag: row.tag,
    x: row.x,
    y: row.y,
    w: row.w,
    rotation: row.rotation,
    z: row.z,
    version: row.version,
  };
}

export function getUserByEmail(email: string): UserRow | undefined {
  return db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase()) as
    | UserRow
    | undefined;
}

export function getUserById(id: string): UserRow | undefined {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined;
}

export function getBoardById(id: string): BoardRow | undefined {
  return db.prepare('SELECT * FROM boards WHERE id = ?').get(id) as BoardRow | undefined;
}

export function getBoardByShareToken(token: string): BoardRow | undefined {
  return db.prepare('SELECT * FROM boards WHERE share_token = ?').get(token) as
    | BoardRow
    | undefined;
}
