import type { NextFunction, Request, Response } from 'express';

/** An API error with an HTTP status and a stable UPPER_SNAKE error code. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  static badRequest(code: string, message: string): ApiError {
    return new ApiError(400, code, message);
  }

  static unauthorized(code = 'UNAUTHORIZED', message = '请先登录'): ApiError {
    return new ApiError(401, code, message);
  }

  static forbidden(code = 'FORBIDDEN', message = '没有权限执行该操作'): ApiError {
    return new ApiError(403, code, message);
  }

  static notFound(code = 'NOT_FOUND', message = '资源不存在'): ApiError {
    return new ApiError(404, code, message);
  }

  static conflict(code: string, message: string): ApiError {
    return new ApiError(409, code, message);
  }
}

/** Express error middleware — always emits { error: { code, message } }. */
export function errorMiddleware(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof ApiError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
    return;
  }

  // Malformed JSON bodies produced by express.json().
  if (
    err &&
    typeof err === 'object' &&
    'type' in err &&
    (err as { type?: string }).type === 'entity.parse.failed'
  ) {
    res.status(400).json({
      error: { code: 'INVALID_JSON', message: '请求体不是合法的 JSON' },
    });
    return;
  }

  // multer upload errors (unsupported type, >5MB, more than one file).
  if (err && typeof err === 'object' && (err as { name?: string }).name === 'MulterError') {
    const code = (err as { code?: string }).code;
    const message = code === 'LIMIT_FILE_SIZE' ? '图片不能超过 5MB' : '图片上传失败';
    res.status(code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({
      error: { code: code || 'UPLOAD_FAILED', message },
    });
    return;
  }

  // Body too large.
  if (
    err &&
    typeof err === 'object' &&
    'type' in err &&
    (err as { type?: string }).type === 'entity.too.large'
  ) {
    res.status(413).json({
      error: { code: 'PAYLOAD_TOO_LARGE', message: '请求体过大' },
    });
    return;
  }

  console.error('[server] Unhandled error:', err);
  res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: '服务器内部错误' },
  });
}
