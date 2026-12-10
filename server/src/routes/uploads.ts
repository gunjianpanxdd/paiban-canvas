import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { ApiError } from '../errors';

// Single source of truth: index.ts imports this for its static middleware so
// writes and reads can never drift apart. These files live one directory
// deeper than index.ts, hence the extra `..` to reach server/data/uploads
// (the same data/ folder the SQLite DB uses).
export const UPLOAD_DIR = path.resolve(__dirname, '..', '..', 'data', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const EXT_BY_MIME = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
  ['image/gif', 'gif'],
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = EXT_BY_MIME.get(file.mimetype) || 'bin';
    cb(null, `${Date.now().toString(36)}-${crypto.randomBytes(6).toString('hex')}.${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!EXT_BY_MIME.has(file.mimetype)) {
      cb(ApiError.badRequest('UNSUPPORTED_IMAGE', '只支持 jpg / png / webp / gif'));
      return;
    }
    cb(null, true);
  },
});

const router = Router();

/** Image uploads for feedback and canvas material. Returns a stable /uploads URL. */
router.post('/uploads', upload.single('file'), (req, res) => {
  if (!req.file) throw ApiError.badRequest('NO_FILE', '没有收到图片');
  res.status(201).json({ url: `/uploads/${req.file.filename}` });
});

export default router;
