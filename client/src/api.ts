/* Thin API client. Token in localStorage; 12h server-side expiry. */

export const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined) || ''

export interface User {
  id: string
  email: string
  nickname: string
  plan: 'free' | 'pro'
  board_quota: number
  invite_code: string
  invited_by?: string | null
  status: string
  is_admin: boolean
  created_at: number
}

export interface BoardSummary {
  id: string
  title: string
  direction?: string
  status: string
  version: number
  piece_count?: number
  updated_at: number
  created_at?: number
  share_token?: string | null
  has_password?: boolean
}

/** 素材上的访客反馈气泡。is_read 仅作者视角有；分享页为空视为已读外观。 */
export interface PieceFeedback {
  id: string
  board_id?: string
  piece_id: string
  nickname: string | null
  content: string | null
  created_at: number
  is_read?: boolean
  caption?: string
  kind?: string
}

export interface BoardPayload {
  id: string
  title: string
  direction?: string
  version: number
  status: string
  pieces?: unknown[]
  content?: unknown
  [key: string]: unknown
}

export class ApiError extends Error {
  constructor(public code: string, message: string, public status: number) { super(message) }
}

let token: string | null = localStorage.getItem('huaban_token')
export const setToken = (t: string | null) => {
  token = t
  if (t) localStorage.setItem('huaban_token', t)
  else localStorage.removeItem('huaban_token')
}
export const getToken = () => token

type ApiInit = Omit<RequestInit, 'body'> & { body?: unknown }

export async function api<T = unknown>(path: string, init: ApiInit = {}): Promise<T> {
  const { body, ...rest } = init
  const headers: Record<string, string> = { ...(rest.headers as Record<string, string> || {}) }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  let json: any = {}
  try { json = await res.json() } catch { /* empty body */ }
  if (!res.ok) {
    const err = json?.error || {}
    throw new ApiError(err.code || 'REQUEST_FAILED', err.message || `请求失败 (${res.status})`, res.status)
  }
  return json as T
}

export const authApi = {
  register: (email: string, password: string, inviteCode?: string) =>
    api<{ token: string; user: User }>('/api/register', { method: 'POST', body: { email, password, inviteCode } }),
  login: (email: string, password: string) =>
    api<{ token: string; user: User }>('/api/login', { method: 'POST', body: { email, password } }),
  me: () => api<{ user: User }>('/api/me'),
}

export const boardsApi = {
  list: () => api<{ boards: BoardSummary[] }>('/api/boards'),
  create: (payload: { title?: string; direction?: string } = {}) =>
    api<{ board: BoardSummary }>('/api/boards', { method: 'POST', body: payload }),
  get: (id: string) => api<{ board: BoardPayload; pieces?: unknown[] }>(`/api/boards/${id}`),
  save: (id: string, payload: { title?: string; direction?: string; pieces?: unknown[]; version?: number }) =>
    api<{ board: BoardPayload; version: number }>(`/api/boards/${id}`, { method: 'PUT', body: payload }),
  remove: (id: string) => api<{ ok: boolean }>(`/api/boards/${id}`, { method: 'DELETE' }),
  feedback: (id: string) => api<{ feedback: PieceFeedback[] }>(`/api/boards/${id}/feedback`),
  markFeedbackRead: (id: string, feedbackId?: string) =>
    api<{ ok: boolean }>(`/api/boards/${id}/feedback/read`, {
      method: 'POST', body: feedbackId ? { id: feedbackId } : { all: true },
    }),
  share: (id: string, password?: string) =>
    api<{ shareToken: string; url: string }>(`/api/boards/${id}/share`, { method: 'POST', body: { password } }),
  setStatus: (id: string, status: BoardStatusValue, version?: number) =>
    api<{ board: BoardSummary }>(`/api/boards/${id}/status`, { method: 'PATCH', body: { status, version } }),
  revokeShare: (id: string) =>
    api<{ ok: boolean }>(`/api/boards/${id}/share/revoke`, { method: 'POST' }),
}

/** 画板三状态：摊开(draft) → 验证(review) → 定稿(final)。与分享无关。 */
export type BoardStatusValue = 'draft' | 'review' | 'final'

export interface MediaCategory { id: string; name: string }

export interface MediaItem {
  src: string
  caption: string | null
  alt: string | null
  /** 归属分类 id；null = 默认素材。 */
  categoryId: string | null
  uses: { boardId: string; boardTitle: string | null; pieceId: string; tag: string | null; kind: string }[]
}

export interface InsightsData {
  summary: { boards: number; shares: number; reactions: number; A: number; B: number; feedback: number }
  boards: { id: string; title: string | null; status: string; created_at: number; a_count: number; b_count: number; feedback_count: number }[]
  feedback: { id: string; board_id: string; board_title: string | null; piece_id: string; nickname: string | null; content: string | null; created_at: number }[]
}

/** The three视角 over the same boards: time(calendar), status(kanban), material(media). */
export const workspaceApi = {
  media: () => api<{ media: MediaItem[]; categories: MediaCategory[]; total: number }>('/api/media'),
  insights: () => api<InsightsData>('/api/insights'),
  createCategory: (name: string) =>
    api<{ category: MediaCategory }>('/api/media/categories', { method: 'POST', body: { name } }),
  assignCategory: (src: string, categoryId: string | null) =>
    api<{ ok: boolean; src: string; categoryId: string | null }>('/api/media/assignments', { method: 'PATCH', body: { src, categoryId } }),
  removeCategory: (id: string) =>
    api<{ ok: boolean }>(`/api/media/categories/${id}`, { method: 'DELETE' }),
}

export const shareApi = {
  get: (t: string, password?: string) =>
    api<{ board: BoardPayload; pieces: unknown[]; creator: { nickname: string } }>(`/api/s/${t}${password ? `?password=${encodeURIComponent(password)}` : ''}`),
  feedback: (t: string, body: { pieceId: string; nickname?: string; content: string }) =>
    api<{ feedback: unknown }>(`/api/s/${t}/feedback`, { method: 'POST', body }),
  feedbackList: (t: string) => api<{ feedback: PieceFeedback[] }>(`/api/s/${t}/feedback`),
  reaction: (t: string, choice: 'A' | 'B', sessionId: string) =>
    api<{ ok: boolean }>(`/api/s/${t}/reaction`, { method: 'POST', body: { choice, sessionId } }),
}

export const accountApi = {
  invite: () => api<{ code: string; url: string }>('/api/account/invite'),
  upgrade: () => api<{ checkoutUrl: string }>('/api/account/upgrade', { method: 'POST' }),
}

/** Multipart image upload — browser sets the boundary, so no JSON header. */
export const uploadApi = {
  image: async (file: File): Promise<string> => {
    const form = new FormData()
    form.append('file', file)
    const res = await fetch(`${API_BASE}/api/uploads`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: form,
    })
    let json: any = {}
    try { json = await res.json() } catch { /* empty body */ }
    if (!res.ok) {
      const err = json?.error || {}
      throw new ApiError(err.code || 'UPLOAD_FAILED', err.message || `上传失败 (${res.status})`, res.status)
    }
    return json.url as string
  },
}

export const feedbackApi = {
  submit: (body: { content: string; page?: string; image_url?: string | null }) =>
    api<{ ok: boolean }>('/api/feedback', { method: 'POST', body }),
}

export const adminApi = {
  stats: () => api<{ users: number; boards: number; shares: number; invites: number }>('/api/admin/stats'),
  users: (q = '', status = '') => api<{ users: any[] }>(`/api/admin/users?q=${encodeURIComponent(q)}&status=${encodeURIComponent(status)}`),
  boards: () => api<{ boards: any[] }>('/api/admin/boards'),
  patchUser: (id: string, body: { quotaDelta?: number; plan?: string; status?: string }) =>
    api<{ user: User }>(`/api/admin/users/${id}`, { method: 'PATCH', body }),
  removeBoard: (id: string) => api<{ ok: boolean }>(`/api/admin/boards/${id}`, { method: 'DELETE' }),
  audit: () => api<{ entries: any[] }>('/api/admin/audit'),
  feedback: () => api<{ feedback: any[] }>('/api/admin/feedback'),
}
