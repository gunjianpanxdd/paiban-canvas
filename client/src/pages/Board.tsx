import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { boardsApi, shareApi, ApiError, type BoardSummary, type BoardStatusValue, type PieceFeedback } from '../api'
import { useAuth } from '../auth'
import { countMaterial, DEFAULT_CONTENT, makeBlankContent, migrate, type Content, type Piece } from '../content'
import { BoardCanvas } from '../components/canvas/BoardCanvas'
import { generateSharePoster, pickCover } from '../components/sharePoster'
import { Button, Modal, Input, DialogFoot, useToast } from '../components/ui'
import { ArrowUpRight, Copy, Download, Gift, LayoutDashboard, Share2, ShieldCheck, UserPlus } from '../components/icons'
import { navigate, usePath } from '../router'
import type { LineData } from '../engine/geometry'

/** Module-scope re-entrancy guard for the board-picking effect (StrictMode). */
let picking = false

export function BoardPage() {
  const { user, loading } = useAuth()
  const path = usePath()

  // Frozen decision: 首页即画板。A guest lands on the real canvas as a
  // sandbox demo — same engine, same content, nothing persisted.
  if (!loading && !user) return <GuestCanvas />

  if (loading) return <CanvasLoader />
  return <EditorCanvas key={path} />
}

function CanvasLoader() {
  return <div style={{ height: '100dvh', display: 'grid', placeItems: 'center', background: 'var(--mat)', color: 'var(--paper)' }}>摊开参考，定下方向…</div>
}

/** Guest homepage: one playable trial board. Board create/switch/delete lives
    in the account page now — the canvas itself only edits content. */
const GUEST_DRAFT_KEY = 'huaban_guest_draft'

function loadGuestContent(): Content {
  // The guest draft is the visitor's own work — never reset it just because
  // the shipped demo's board names changed. That reset made every return
  // visit look like a fresh board, which is exactly what visitors complained
  // about. Restoring the sample is now an explicit action in the panel.
  try {
    const raw = localStorage.getItem(GUEST_DRAFT_KEY)
    if (raw) return migrate(JSON.parse(raw))
  } catch { /* ignore */ }
  return migrate(DEFAULT_CONTENT)
}

function GuestCanvas() {
  const [content, setContent] = useState<Content>(loadGuestContent)
  const saveTimer = useRef<number | null>(null)
  // A single source of truth for what is on disk. The debounced onSave used
  // to capture a stale `content` from its render, clobbering boards/tags that
  // had been written by onBoardsChange in the meantime — the reason a new
  // section vanished on the next visit.
  const contentRef = useRef(content)
  contentRef.current = content

  /** Persist a patch against the CURRENT state, never a stale render closure. */
  const persistDraft = useCallback((patch: (c: Content) => Content) => {
    const draft = patch(contentRef.current)
    contentRef.current = draft
    setContent(draft)
    try { localStorage.setItem(GUEST_DRAFT_KEY, JSON.stringify(draft)) } catch { /* private mode */ }
  }, [])

  const onSave = useCallback(async (pieces: Piece[], lines: LineData[], t: string) => {
    if (saveTimer.current) window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(() => {
      persistDraft(c => ({
        ...c,
        project: t,
        pieces: [
          ...pieces,
          ...lines.map(l => ({
            id: l.id, kind: 'line' as const, board: c.boards[0]?.id || 'b1',
            tag: 'Texture' as const, x: 0, y: 0, w: 0, rotation: 0, version: 1,
            data: { from: l.from, to: l.to, style: l.style, fromAnchor: l.fromAnchor, toAnchor: l.toAnchor, label: l.label },
          })),
        ],
      }))
    }, 300)
  }, [persistDraft])

  const onTitleChange = useCallback((t: string) => persistDraft(c => ({ ...c, project: t })), [persistDraft])

  const onBoardsChange = useCallback((boards: import('../content').BoardDef[], pieces: Piece[]) => {
    persistDraft(c => ({ ...c, boards, pieces, meta: `${boards.length} 个分区 · ${countMaterial(pieces)} 个素材` }))
  }, [persistDraft])

  const onTagsChange = useCallback((tags: import('../content').TagDef[]) => {
    persistDraft(c => ({ ...c, tags }))
  }, [persistDraft])

  const onMatChange = useCallback((mat: string) => {
    persistDraft(c => ({ ...c, mat }))
  }, [persistDraft])

  return (
    <>
      <BoardCanvas
        content={content}
        title={content.project}
        onSave={onSave}
        onTitleChange={onTitleChange}
        boards={[{ id: 'demo', title: content.project, pieces: countMaterial(content.pieces), status: 'sandbox' }]}
        activeListId="demo"
        panelTop={<a href="/auth?returnTo=%2Fcalendar" className="workspace-entry" title="登录后查看工作台（日历 / 看板 / 媒体库 / 洞察）"><LayoutDashboard size={16} strokeWidth={1.75} />工作台<ArrowUpRight size={14} strokeWidth={1.75} aria-hidden="true" /></a>}
        toolbarExtra={<Button variant="secondary" size="sm" onClick={() => navigate('/auth?returnTo=%2F')}><UserPlus size={16} strokeWidth={1.75} />登录 / 注册</Button>}
        onBoardsChange={onBoardsChange}
        onTagsChange={onTagsChange}
        onMatChange={onMatChange}
      />
      <div className="panel" style={{ position: 'fixed', bottom: 76, left: 320, zIndex: 50, display: 'flex', alignItems: 'center', gap: 10, padding: '7px 12px', maxWidth: 'calc(100vw - 720px)' }}>
        <span style={{ fontSize: 12, color: 'var(--ink-soft)' }}>免费体验 · 改动会留在本机，注册后带走</span>
        <Button variant="secondary" size="sm" onClick={() => navigate('/auth?returnTo=%2F')}>注册</Button>
      </div>
    </>
  )
}

function EditorCanvas() {
  const { user } = useAuth()
  const { push } = useToast()
  const routeBoardId = new URLSearchParams(window.location.search).get('b')
  const [boards, setBoards] = useState<BoardSummary[]>([])
  const [feedback, setFeedback] = useState<PieceFeedback[]>([])
  const [content, setContent] = useState<Content>(() => migrate(DEFAULT_CONTENT))
  const [boardId, setBoardId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [version, setVersion] = useState(1)
  const [ready, setReady] = useState(false)
  // Keep the latest content in a ref so debounced saves merge onto current
  // state instead of overwriting sections/tags changed moments earlier.
  const contentRef = useRef(content)
  contentRef.current = content
  const [shareModal, setShareModal] = useState(false)
  const [creating, setCreating] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newDirection, setNewDirection] = useState('')
  const [createBusy, setCreateBusy] = useState(false)
  const [shareUrl, setShareUrl] = useState('')
  const [qr, setQr] = useState('')
  const [poster, setPoster] = useState('')
  const [posterBusy, setPosterBusy] = useState(false)
  const [sharing, setSharing] = useState(false)

  useEffect(() => {
    if (!shareUrl) { setQr(''); setPoster(''); return }
    QRCode.toDataURL(shareUrl, {
      margin: 1, width: 300,
      color: { dark: '#10231E', light: '#FFF8E8' },
    }).then(setQr).catch(() => setQr(''))
  }, [shareUrl])

  const openShare = () => {
    const current = boards.find(b => b.id === boardId)
    setShareUrl(current?.share_token ? `${window.location.origin}/s/${current.share_token}` : '')
    setPoster('')
    setShareModal(true)
  }

  const buildPoster = async () => {
    if (!shareUrl || !qr || posterBusy) return
    setPosterBusy(true)
    try {
      const current = boards.find(b => b.id === boardId)
      const data = await generateSharePoster({
        title: current?.title || content?.project || '我的画板',
        direction: current?.direction || content?.direction || '',
        coverSrc: pickCover(contentRef.current),
        url: shareUrl,
        qrDataUrl: qr,
        creator: user?.nickname,
      })
      setPoster(data)
    } catch { push('海报生成失败', 'error') }
    finally { setPosterBusy(false) }
  }

  // 海报随链接自动备好：用户切到「海报」tab 直接看到结果，不必再点生成。
  useEffect(() => {
    if (shareUrl && qr && !poster && !posterBusy) void buildPoster()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shareUrl, qr])

  const loadBoards = () => boardsApi.list().then(r => setBoards(r.boards)).catch(() => setBoards([]))
  const loadFeedback = (id: string) => boardsApi.feedback(id).then(r => setFeedback(r.feedback)).catch(() => setFeedback([]))

  useEffect(() => {
    void loadBoards()
  }, [])

  useEffect(() => {
    if (boardId) void loadFeedback(boardId)
    else setFeedback([])
  }, [boardId])

  useEffect(() => {
    const pick = async () => {
      // StrictMode double-invokes effects in dev; two concurrent picks would
      // each create a board and the second (draft-less) setContent would
      // clobber the first. Serialize at module scope.
      if (picking) return
      picking = true
      try {
        await pickInner()
      } finally { picking = false }
    }
    const pickInner = async () => {
      // 显式新建入口（/ ?new=1）：不自动打开旧板，先填名称与方向。
      if (new URLSearchParams(window.location.search).get('new') === '1') {
        setReady(true); setCreating(true); return
      }
      let id = routeBoardId
      if (!id) {
        const list = await boardsApi.list().catch(() => ({ boards: [] as BoardSummary[] }))
        if (list.boards.length) id = list.boards[0].id
        else {
          // 还没有任何画板：不再静默建一张「我的第一张画板」，先让用户填。
          setReady(true); setCreating(true); return
        }
      }
      if (!id) { setReady(true); return }
      try {
        const { board, pieces } = await boardsApi.get(id)
        const saved = board.content as Content | undefined
        const next = migrate(saved || makeBlankContent(board.title || '我的第一张画板', board.direction || undefined))
        setContent(next)
        setBoardId(board.id)
        setTitle(board.title || '未命名画板')
        setVersion(board.version || 1)
        window.history.replaceState({}, '', `/?b=${board.id}`)
        // Seed a brand-new board so an immediate share is not empty.
        if (!saved && (!pieces || pieces.length === 0)) {
          const seeded = await boardsApi.save(board.id, {
            title: board.title || '未命名画板',
            direction: next.direction,
            pieces: next.pieces,
            version: board.version,
            ...({ content: next } as any),
          }).catch(() => null)
          if (seeded) setVersion(seeded.version)
          await loadBoards()
        }
      } catch {
        setContent(migrate(DEFAULT_CONTENT))
      }
      setReady(true)
    }
    void pick()
  }, [routeBoardId, push])

  const persist = async (next: Content) => {
    if (!boardId) return
    await boardsApi.save(boardId, {
      title: next.project,
      direction: next.direction,
      pieces: next.pieces,
      version,
      // content carries full schema (boards/tags/clusterOffsets/slogan)
      ...({ content: next } as any),
    })
    setContent(next)
    setVersion(v => v + 1)
    void loadBoards()
  }

  const save = async (pieces: Piece[], lines: LineData[], t: string) => {
    if (!boardId) return
    const base = contentRef.current
    const linePieces: Piece[] = lines.map(l => ({
      id: l.id, kind: 'line' as const, board: base.boards[0]?.id || 'b1',
      tag: 'Texture' as const, x: 0, y: 0, w: 0, rotation: 0, version: 1,
      data: { from: l.from, to: l.to, style: l.style, fromAnchor: l.fromAnchor, toAnchor: l.toAnchor, label: l.label },
    }))
    await persist({ ...base, project: t, pieces: [...pieces, ...linePieces] })
  }

  const changeTags = (tags: import('../content').TagDef[]) => {
    void persist({ ...contentRef.current, tags })
  }

  const changeMat = (mat: string) => {
    void persist({ ...contentRef.current, mat })
  }

  const changeBoards = (boards: import('../content').BoardDef[], pieces: Piece[]) => {
    void persist({ ...contentRef.current, boards, pieces, meta: `${boards.length} 个分区 · ${countMaterial(pieces)} 个素材` })
  }

  /** 创建弹窗提交：项目名称 + 方向在落库前先填好，不再先建空白再补。 */
  const submitCreate = async () => {
    const title = newTitle.trim()
    if (!title) { push('先给画板起个名字', 'error'); return }
    setCreateBusy(true)
    try {
      const direction = newDirection.trim()
      const { board } = await boardsApi.create({ title, direction })
      // 新建即真空白桌：不继承游客沙盒里的示例模板，也不带默认素材。
      // AGENTS.md 硬约束 #6：新建画板 = 真空白。
      const next: Content = makeBlankContent(title, direction)
      const saved = await boardsApi.save(board.id, {
        title, direction, pieces: next.pieces, version: board.version,
        ...({ content: next } as any),
      }).catch(() => null)
      setContent(next)
      contentRef.current = next
      setBoardId(board.id)
      setTitle(title)
      setVersion(saved?.version ?? board.version + 1)
      window.history.replaceState({}, '', `/?b=${board.id}`)
      await loadBoards()
      setCreating(false)
      push('画板已创建')
    } catch (e) {
      if (e instanceof ApiError && e.code === 'QUOTA_EXCEEDED') {
        push('画板额度已用完', 'error')
        setCreating(false)
        navigate('/account')
      } else push('创建失败，请重试', 'error')
    } finally { setCreateBusy(false) }
  }

  /** 取消创建：回到工作台（新建入口来自那里）；首次访问则停在空白提示。 */
  const cancelCreate = () => {
    setCreating(false)
    window.history.replaceState({}, '', '/')
    navigate('/calendar')
  }

  const doShare = async () => {
    if (!boardId) return
    setSharing(true)
    try {
      const r = await boardsApi.share(boardId)
      const url = `${window.location.origin}/s/${r.shareToken}`
      setShareUrl(url)
      try { await navigator.clipboard.writeText(url); push('分享链接已复制') } catch { /* manual copy */ }
      await loadBoards()
    } catch (e) {
      if (e instanceof ApiError && e.code === 'PRO_REQUIRED') push('密码保护是 Pro 功能', 'error')
      else push('分享失败', 'error')
    } finally { setSharing(false) }
  }

  const boardSummaries = useMemo(() => boards.map(b => ({
    id: b.id, title: b.title, pieces: b.piece_count ?? 0, status: b.status,
  })), [boards])

  const currentStatus = (boards.find(b => b.id === boardId)?.status || 'draft') as BoardStatusValue

  /** 右上角状态开关：摊开 → 验证 → 定稿。只改状态，不动分享。 */
  const changeStatus = async (status: BoardStatusValue) => {
    if (!boardId) return
    const label = { draft: '摊开', review: '验证', final: '定稿' }[status]
    try {
      const r = await boardsApi.setStatus(boardId, status, version)
      setVersion(r.board.version)
      push(`画板状态已切到「${label}」`)
      void loadBoards()
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) push('画板已在别处修改，请刷新后再试', 'error')
      else push('状态更新失败', 'error')
    }
  }

  const markFeedbackRead = async (feedbackId?: string) => {
    if (!boardId) return
    try {
      await boardsApi.markFeedbackRead(boardId, feedbackId)
      setFeedback(prev => prev.map(f => (!feedbackId || f.id === feedbackId) ? { ...f, is_read: true } : f))
    } catch { push('标记失败', 'error') }
  }

  if (!ready) return <CanvasLoader />
  if (!user) return <CanvasLoader />

  // 新建画板：用统一的 Modal 原语，先在纸上填好名称与方向，再落库进入画布。
  if (creating) return (
    <Modal title="摊开一张新画板" eyebrow="New board" subtitle="先写下名称与方向，之后随时能在画布上改。"
      onClose={cancelCreate}>
      <div className="create-board-form">
        <Input label="画板名称" value={newTitle} onChange={e => setNewTitle(e.target.value)}
          placeholder="例如：品牌视觉提案" autoFocus maxLength={60}
          onKeyDown={e => { if (e.key === 'Enter') void submitCreate() }} />
        <label style={{ display: 'block' }}>
          <span className="field-label">方向说明</span>
          <textarea className="field" value={newDirection} onChange={e => setNewDirection(e.target.value)}
            placeholder="这张画板想定下什么？例如：海边小馆的视觉方向，绿垫、纸片、朱红。" rows={5} maxLength={300}
            style={{ minHeight: 128, paddingTop: 11, resize: 'vertical', lineHeight: 1.6 }} />
          <span className="field-hint">一句话就够，画布左侧也会显示</span>
        </label>
      </div>
      <DialogFoot>
        <Button variant="ghost" onClick={cancelCreate}>取消</Button>
        <Button variant="secondary" onClick={() => void submitCreate()} loading={createBusy}>创建画板</Button>
      </DialogFoot>
    </Modal>
  )

  const shareText = `我在拍板上摊开了一个新方向，想听听你的看法。\n\n${content?.project || ''}${content?.direction ? `\n${content.direction}` : ''}\n\n点开看看，拖动浏览，给喜欢的素材留句话 👇\n${shareUrl}`
  const copyShareText = () => navigator.clipboard?.writeText(shareText).then(() => push('文案与链接已复制')).catch(() => {})

  const toolbar = (
    <>
      <Button variant="secondary" size="sm" onClick={openShare}><Share2 size={16} strokeWidth={1.75} />分享</Button>
      <a href="/account" aria-label="账户设置" title="账户设置（额度 / 订阅 / 资料）" className="btn btn-ghost btn-sm" style={{ padding: 0, width: 32 }}><Gift size={18} strokeWidth={1.75} /></a>
      {user.is_admin && <a href="/admin" aria-label="管理后台" title="管理后台" className="btn btn-ghost btn-sm" style={{ padding: 0, width: 32 }}><ShieldCheck size={18} strokeWidth={1.75} /></a>}
    </>
  )

  return (
    <>
      <BoardCanvas
        key={boardId || 'none'}
        content={content}
        boards={boardSummaries}
        title={title}
        onSave={save}
        onTitleChange={setTitle}
        onTagsChange={changeTags}
        onMatChange={changeMat}
        onBoardsChange={changeBoards}
        panelTop={<a href="/calendar" className="workspace-entry" title="工作台：日程日历 / 状态看板 / 媒体库 / 结果洞察"><LayoutDashboard size={16} strokeWidth={1.75} />工作台<ArrowUpRight size={14} strokeWidth={1.75} aria-hidden="true" /></a>}
        toolbarExtra={toolbar}
        boardStatus={currentStatus}
        onStatusChange={changeStatus}
        feedback={feedback}
        onFeedbackRead={id => void markFeedbackRead(id)}
        onFeedbackReadAll={() => void markFeedbackRead()}
      />
      {shareModal && <Modal title="分享画板" eyebrow="Share" subtitle="收到链接的人免注册就能看，还能拖动尝鲜、给素材留言。"
        onClose={() => setShareModal(false)} wide className="share-dialog">
        {!shareUrl ? (
          <DialogFoot><Button variant="secondary" onClick={doShare} loading={sharing}>生成分享链接</Button></DialogFoot>
        ) : (
          <div className="share-desk">
            {/* 主角：这张纸就是要递出去的东西，放大到能看清封面和二维码。 */}
            <section className="share-desk-poster" aria-label="分享海报">
              <div className="share-poster-stage">
                {poster
                  ? <img className="share-poster" src={poster} alt="分享海报预览" />
                  : <div className="share-poster-placeholder">
                      {posterBusy ? '正在绘制海报…' : '海报准备中…'}
                    </div>}
              </div>
              <Button variant="secondary" icon={Download} disabled={!poster} onClick={() => {
                const a = document.createElement('a')
                a.href = poster
                a.download = `拍板-分享海报-${(content?.project || '画板').slice(0, 12)}.png`
                a.click()
                push('海报已下载')
              }}>下载海报</Button>
            </section>

            {/* 配角：另一条同样能走通的路——直接把链接贴出去，不必先存图。 */}
            <section className="share-desk-link" aria-label="分享链接">
              <div className="share-desk-label">发链接</div>
              <textarea className="field share-desk-copy" readOnly value={shareText}
                onFocus={e => e.currentTarget.select()} aria-label="分享文案与链接" />
              <div className="share-desk-actions">
                <Button variant="secondary" icon={Copy} onClick={copyShareText}>复制文案 + 链接</Button>
                <Button variant="ghost" onClick={() => navigator.clipboard?.writeText(shareUrl).then(() => push('链接已复制')).catch(() => {})}>仅复制链接</Button>
              </div>
              <p className="share-desk-hint">可直接贴到微信 / 小红书。</p>
            </section>
          </div>
        )}
      </Modal>}
    </>
  )
}
