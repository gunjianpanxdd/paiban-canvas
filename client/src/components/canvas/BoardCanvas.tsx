import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import type { BoardDef, Content, Piece, PieceKind, TagDef } from '../../content'
import { applyTagColors, countMaterial, makeBoard } from '../../content'
import { Camera, sampleVelocity, type SafeRect } from '../../engine/camera'
import { createRuntime, lift, stepPiece, throwPiece, writePiece, type RuntimePiece } from '../../engine/items'
import { linePath, lineMidpoint, lineControls, nearestAnchor, anchorPoint, lineId, type LineData, type Anchor } from '../../engine/geometry'
import { PieceView } from './PieceView'
import { Minimap } from './Minimap'
import { HintPill, IndexCard, ZoomControls } from './Panels'
import { Check, ChevronDown, ClipboardPaste, Copy, Link2, LockKeyhole, MessageSquare, MousePointer2, PencilLine, Plus, Redo2, StickyNote, Sticker, Trash2, Type, Undo2, Upload, X } from '../icons'
import { useAsk, useToast, Modal, Button, Input, DialogFoot, ImageDropzone, Select } from '../ui'
import { uploadApi, type BoardStatusValue, type PieceFeedback } from '../../api'

type SaveState = 'dirty' | 'saving' | 'saved' | 'error'

/** 画板三状态：草稿 → 验证 → 定稿。右上角下拉选择，与分享无关。 */
const STATUS_META: { id: BoardStatusValue; label: string; color: string }[] = [
  { id: 'draft', label: '草稿', color: 'var(--marigold)' },
  { id: 'review', label: '验证', color: 'var(--sky)' },
  { id: 'final', label: '定稿', color: 'var(--bubblegum)' },
]

/** 状态色块：显式 block 元素。空 <i> 是 inline，宽高不生效会把基线顶出框，
    这里强制 display:block 保证色点永远在框内。 */
function StatusDot({ color }: { color: string }) {
  return <span aria-hidden="true" style={{
    display: 'block', width: 9, height: 9, borderRadius: 3, background: color,
    boxShadow: 'inset 0 0 0 1px rgba(16,35,30,.28)', flex: '0 0 9px',
  }} />
}

/** 画板状态下拉：规范的 popover 控件——secondary 触发器 + pop-menu 菜单，
    选中态用 Check 强化、入场走 token 动效。oil-ui 单组件打磨：只留状态这一件事。 */
function StatusDropdown({ value, onChange }: { value: BoardStatusValue; onChange: (s: BoardStatusValue) => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDoc = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false) } }
    document.addEventListener('pointerdown', onDoc)
    window.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDoc); window.removeEventListener('keydown', onKey) }
  }, [open])
  const current = STATUS_META.find(s => s.id === value) || STATUS_META[0]
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button aria-label="画板状态" aria-haspopup="listbox" aria-expanded={open}
        onClick={() => setOpen(v => !v)}
        className="btn btn-secondary btn-sm btn-status"
        style={{ width: 'auto', gap: 8, padding: '0 10px' }}>
        <StatusDot color={current.color} />
        {current.label}
        <ChevronDown size={14} strokeWidth={1.75} style={{ opacity: .55, transform: open ? 'rotate(180deg)' : undefined, transition: 'transform var(--dur-micro) var(--ease)' }} />
      </button>
      {open && (
        <div role="listbox" aria-label="选择画板状态" className="pop-menu"
          style={{ position: 'absolute', top: 'calc(100% + 6px)', right: 0, zIndex: 80, width: 168 }}>
          <div className="pop-head">画板状态</div>
          {STATUS_META.map(s => (
            <button key={s.id} role="option" aria-selected={value === s.id} className="pop-item"
              onClick={() => { setOpen(false); if (s.id !== value) onChange(s.id) }}>
              <StatusDot color={s.color} />{s.label}
              <Check size={15} strokeWidth={1.75} className="pop-check" aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export interface BoardCanvasProps {
  content: Content
  readOnly?: boolean
  boards?: { id: string; title: string; pieces: number; status: string }[]
  onSave?: (pieces: Piece[], lines: LineData[], title: string) => Promise<void>
  onCreateBoard?: () => void
  onTitleChange?: (title: string) => void
  title?: string
  toolbarExtra?: React.ReactNode
  onReadOnlyPieceClick?: (piece: Piece) => void
  /** false hides the "我的画板" section (visitor share view). */
  indexShowMine?: boolean
  /** Guest sandbox: switch boards in place instead of navigating. */
  onOpenBoard?: (id: string) => void
  /** Highlight the currently open board in the list. */
  activeListId?: string
  /** Material-tag rename/recolor/reorder/delete. Called with the full new list. */
  onTagsChange?: (tags: TagDef[]) => void
  /** 地板配色随画板保存，分享页才能复现作者看到的那块垫子。 */
  onMatChange?: (mat: string) => void
  /** Board sections (01-05) can be added/removed/renamed in place. */
  onBoardsChange?: (boards: BoardDef[], pieces: Piece[]) => void
  /** 当前画板状态（草稿/验证/定稿）。传入 onStatusChange 时右上角显示状态下拉。 */
  boardStatus?: BoardStatusValue
  onStatusChange?: (status: BoardStatusValue) => void
  /** 访客在分享页留的反馈；素材上出现气泡，左栏提供未读开关。 */
  feedback?: PieceFeedback[]
  onFeedbackRead?: (feedbackId: string) => void
  onFeedbackReadAll?: () => void
  /** 左侧面板最上方的独立控件位（工作台入口等），与工具栏按钮解耦。 */
  panelTop?: React.ReactNode
}

type PointerMode = 'none' | 'pan' | 'piece' | 'pinch' | 'board' | 'board-resize'
type Corner = 'nw' | 'ne' | 'sw' | 'se'

/** Cutting-mat crop marks: four L shapes, 44 long / 3 thick / 70% opacity.
    The colour comes from `currentColor`, so boards can use canvas ink and
    tag clusters can use their own tag colour. */
const CROP_CORNERS = [
  { top: 0, left: 0, bt: 3, bl: 3 },
  { top: 0, right: 0, bt: 3, br: 3 },
  { bottom: 0, left: 0, bb: 3, bl: 3 },
  { bottom: 0, right: 0, bb: 3, br: 3 },
] as const

const CORNERS: Corner[] = ['nw', 'ne', 'sw', 'se']

/** Cutting-mat corner marks double as resize handles: the visible L stays
    exactly per spec, while a larger transparent hit area makes it grabbable. */
function CropMarks({ boardId, onResize }: { boardId?: string; onResize?: (e: React.PointerEvent, id: string, corner: Corner) => void } = {}) {
  return <>{CROP_CORNERS.map((c, i) => {
    const corner = CORNERS[i]
    const interactive = !!boardId && !!onResize
    return (
      <React.Fragment key={corner}>
        <span aria-hidden="true" style={{
          position: 'absolute', width: 44, height: 44, opacity: .7,
          pointerEvents: 'none', borderStyle: 'solid', borderColor: 'currentColor',
          top: 'top' in c ? 0 : undefined, bottom: 'bottom' in c ? 0 : undefined,
          left: 'left' in c ? 0 : undefined, right: 'right' in c ? 0 : undefined,
          borderTopWidth: 'bt' in c ? 3 : 0, borderBottomWidth: 'bb' in c ? 3 : 0,
          borderLeftWidth: 'bl' in c ? 3 : 0, borderRightWidth: 'br' in c ? 3 : 0,
        }} />
        {interactive && <span data-board-resize={boardId} data-corner={corner} aria-label={`调整分区大小 ${corner}`}
          onPointerDown={e => onResize!(e, boardId!, corner)}
          style={{
            position: 'absolute', width: 60, height: 60, pointerEvents: 'auto',
            cursor: corner === 'nw' || corner === 'se' ? 'nwse-resize' : 'nesw-resize',
            top: 'top' in c ? -14 : undefined, bottom: 'bottom' in c ? -14 : undefined,
            left: 'left' in c ? -14 : undefined, right: 'right' in c ? -14 : undefined,
          }} />}
      </React.Fragment>
    )
  })}</>
}

/** A reversible editing state. Snapshots are plain data so undo never
    depends on live DOM or tween state. */
interface Snapshot {
  pieces: Piece[]
  lines: LineData[]
  boards: BoardDef[]
  tags: TagDef[]
  title: string
}

export function BoardCanvas({
  content, readOnly = false, boards = [], onSave, onCreateBoard, onTitleChange, title, toolbarExtra, onReadOnlyPieceClick, indexShowMine = true, onOpenBoard, activeListId, onTagsChange, onMatChange, onBoardsChange, boardStatus, onStatusChange, feedback = [], onFeedbackRead, onFeedbackReadAll, panelTop,
}: BoardCanvasProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const worldRef = useRef<HTMLDivElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const miniRef = useRef<{ draw: () => void }>(null)
  const cameraRef = useRef(new Camera())
  const camera = cameraRef.current
  const pieceEls = useRef(new Map<string, HTMLDivElement>())
  const boardEls = useRef(new Map<string, HTMLDivElement>())
  const lineEls = useRef(new Map<string, SVGPathElement>())
  const lineLabels = useRef(new Map<string, HTMLDivElement>())
  const lineHits = useRef(new Map<string, SVGPathElement>())
  const runtime = useRef(new Map<string, RuntimePiece>())
  const dragRef = useRef({ mode: 'none' as PointerMode, id: '', corner: 'nw' as Corner, startX: 0, startY: 0, lastX: 0, lastY: 0, moved: false, samples: [] as { x: number; y: number; t: number }[], pieceStartX: 0, pieceStartY: 0, boardStart: { x: 0, y: 0, w: 0, h: 0 } })
  const pinchRef = useRef({ dist: 0, mx: 0, my: 0 })
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const saveTimer = useRef<number | null>(null)
  const history = useRef<{ past: Snapshot[]; future: Snapshot[]; pending: Snapshot | null }>({ past: [], future: [], pending: null })
  const [historyTick, setHistoryTick] = useState(0)

  const [selected, setSelected] = useState<string | null>(null)
  const [selectedLine, setSelectedLine] = useState<string | null>(null)
  /** 上下文工具条锚点：跟随选中那一刻的鼠标位置（素材与连线互斥）。 */
  const [ctxPos, setCtxPos] = useState<{ x: number; y: number } | null>(null)
  const [zoom, setZoom] = useState(32)
  const [hint, setHint] = useState(true)
  const [boardTitle, setBoardTitle] = useState(title || content.project)
  const [saveState, setSaveState] = useState<SaveState>('saved')
  const [insertOpen, setInsertOpen] = useState(false)
  const [emojiOpen, setEmojiOpen] = useState(false)
  /** Toolbar popovers anchor under their trigger button, never to the screen edge. */
  const insertBtnRef = useRef<HTMLButtonElement>(null)
  const emojiBtnRef = useRef<HTMLButtonElement>(null)
  const [popAnchor, setPopAnchor] = useState<{ left: number; top: number } | null>(null)
  const anchorPop = (btn: HTMLButtonElement | null) => {
    const r = btn?.getBoundingClientRect()
    setPopAnchor(r ? { left: r.left, top: r.bottom + 8 } : { left: 320, top: 72 })
  }
  const popStyle = (width: number): React.CSSProperties => ({
    position: 'fixed',
    top: popAnchor?.top ?? 72,
    left: Math.max(8, Math.min(popAnchor?.left ?? 320, window.innerWidth - width - 8)),
    zIndex: 60,
  })
  /** 点选表情后进入投放模式：下一次点画布任意分区即落下。 */
  const [pendingSticker, setPendingSticker] = useState<string | null>(null)
  /** 画板内素材剪贴板（与系统剪贴板文本并存）。 */
  const pieceClipboard = useRef<Piece | null>(null)
  const [hasClipboard, setHasClipboard] = useState(false)
  const [insertTag, setInsertTag] = useState<TagDef['name']>('Texture')
  /** Upload gets its own paper dialog: a name + a material category before the
     file ever lands on the canvas, so the piece is never an anonymous Folder.jpg. */
  const [uploadOpen, setUploadOpen] = useState(false)
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [uploadName, setUploadName] = useState('')
  const [uploadTag, setUploadTag] = useState<TagDef['name']>('Texture')
  const [uploadBusy, setUploadBusy] = useState(false)
  /** 反馈气泡：左栏未读开关 + 点击素材展开留言列表。 */
  const [feedbackOnlyUnread, setFeedbackOnlyUnread] = useState(true)
  const [feedbackPiece, setFeedbackPiece] = useState<string | null>(null)
  const feedbackBubbles = useRef(new Map<string, HTMLButtonElement>())
  const [linkMode, setLinkMode] = useState(false)
  const [linkFrom, setLinkFrom] = useState<string | null>(null)
  const [lines, setLines] = useState<LineData[]>(() => {
    // Older drafts kept duplicate line pieces (same id saved twice); keep the
    // last copy — it carries the newest label/anchor edits.
    const byId = new Map<string, LineData>()
    content.pieces.filter(p => p.kind === 'line' && p.data.from && p.data.to).forEach(p => {
      byId.set(p.id, {
        id: p.id, from: p.data.from!, to: p.data.to!,
        style: (p.data.style as 'solid' | 'dashed') || 'solid',
        fromAnchor: p.data.fromAnchor as Anchor | undefined,
        toAnchor: p.data.toAnchor as Anchor | undefined,
        label: p.data.label,
      })
    })
    return [...byId.values()]
  })
  const [lineDrag, setLineDrag] = useState<{ id: string; end: 'to' | 'from'; x: number; y: number } | null>(null)
  const [labelEdit, setLabelEdit] = useState<{ id: string; value: string } | null>(null)
  const [compact, setCompact] = useState(false)
  const [indexCollapsed, setIndexCollapsed] = useState(false)
  const indexCollapsedRef = useRef(indexCollapsed)
  useEffect(() => { indexCollapsedRef.current = indexCollapsed }, [indexCollapsed])
  // Left safe-edge follows the index panel width. A ref keeps effects that
  // must not re-fit on collapse (mount / cluster) reading the current value
  // without adding it to their dependencies and yanking the camera.
  const safeLeft = () => compact ? 12 : (indexCollapsedRef.current ? 60 : 336)
  const { push } = useToast()
  const ask = useAsk()
  const linesRef = useRef(lines)
  const titleRef = useRef(boardTitle)
  useEffect(() => { linesRef.current = lines }, [lines])
  useEffect(() => { titleRef.current = boardTitle }, [boardTitle])

  /* ---------- runtime initialization ---------- */
  useEffect(() => {
    const map = new Map<string, RuntimePiece>()
    content.pieces.forEach((p, i) => {
      if (p.kind === 'line') return
      map.set(p.id, createRuntime(p.id, p.x, p.y, p.w, p.rotation, i + 1))
    })
    runtime.current = map
  }, [content])

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)')
    const on = () => setCompact(mq.matches)
    on(); mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  const registerRef = useCallback((id: string, el: HTMLDivElement | null) => {
    if (el) pieceEls.current.set(id, el)
    else pieceEls.current.delete(id)
  }, [])

  const boardsRect = useMemo(() => ({
    x: Math.min(...content.boards.map(b => b.x)),
    y: Math.min(...content.boards.map(b => b.y)),
    w: Math.max(...content.boards.map(b => b.x + b.w)) - Math.min(...content.boards.map(b => b.x)),
    h: Math.max(...content.boards.map(b => b.y + b.h)) - Math.min(...content.boards.map(b => b.y)),
  }), [content])

  useEffect(() => {
    const safe: SafeRect = compact
      ? { left: 12, right: 12, top: 76, bottom: 176 }
      : { left: safeLeft(), right: 48, top: 48, bottom: 104 }
    // First screen: stay at 总览全局 — fit every section into the safe area so
    // the whole board is visible on entry. '0' and the 总览全局 button re-fit on demand.
    camera.fit(boardsRect, safe, false)
    // Only on mount / breakpoint change. Content updates come from autosave and
    // must never yank the camera away from what the user is looking at.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compact])

  // Keep pan bounds in sync when a section is resized; never move the camera.
  useEffect(() => {
    camera.setBounds({ x: boardsRect.x, y: boardsRect.y, w: boardsRect.w, h: boardsRect.h })
  }, [boardsRect, camera])

  /* ---------- the single rAF loop: all per-frame DOM writes ---------- */
  useEffect(() => {
    let raf = 0
    let last = performance.now()
    let lastZoom = -1
    const frame = (now: number) => {
      const dt = Math.min(40, now - last)
      last = now
      camera.step(dt)
      runtime.current.forEach(p => {
        if (stepPiece(p, dt)) { /* mutated */ }
        const el = pieceEls.current.get(p.id)
        if (el) writePiece(el, p)
        const bubble = feedbackBubbles.current.get(p.id)
        if (bubble) {
          bubble.style.left = `${p.x + p.w - 13}px`
          bubble.style.top = `${p.y - 13}px`
          // 素材在世界坐标里随镜头缩放；气泡反向缩放，任何 zoom 下都保持可读。
          bubble.style.transform = `scale(${Math.min(3, 1 / camera.k)})`
        }
      })
      // line paths follow runtime positions; anchors stay pinned once dragged
      lines.forEach(l => {
        const el = lineEls.current.get(l.id)
        const a = runtime.current.get(l.from), b = runtime.current.get(l.to)
        if (!el || !a || !b) return
        const pa = pieceEls.current.get(l.from), pb = pieceEls.current.get(l.to)
        const ha = (pa?.offsetHeight || a.w * .72), hb = (pb?.offsetHeight || b.w * .72)
        const ra = { x: a.x, y: a.y, w: a.w, h: ha }, rb = { x: b.x, y: b.y, w: b.w, h: hb }
        const anA = l.fromAnchor || nearestAnchor(ra, { x: b.x, y: b.y })
        const anB = l.toAnchor || nearestAnchor(rb, { x: a.x, y: a.y })
        const aa = anchorPoint(ra, anA), bb = anchorPoint(rb, anB)
        const d = linePath(aa, anA, bb, anB)
        el.setAttribute('d', d)
        lineHits.current.get(l.id)?.setAttribute('d', d)
        // label badge follows the bezier midpoint
        const badge = lineLabels.current.get(l.id)
        if (badge && l.label) {
          const { c1, c2 } = lineControls(aa, anA, bb, anB)
          const mid = lineMidpoint(aa, c1, c2, bb)
          badge.style.left = `${mid.x}px`
          badge.style.top = `${mid.y}px`
        }
      })
      camera.writeTo(worldRef.current)
      // grid follows camera; below k=.5 spacing x4
      if (gridRef.current) {
        const spacing = 32 * camera.k * (camera.k < .5 ? 4 : 1)
        gridRef.current.style.backgroundSize = `${spacing}px ${spacing}px, ${spacing * 8}px ${spacing * 8}px`
        gridRef.current.style.backgroundPosition = `${-camera.x * camera.k}px ${-camera.y * camera.k}px, ${-camera.x * camera.k}px ${-camera.y * camera.k}px`
      }
      const r = Math.round(camera.k * 100)
      if (r !== lastZoom) { lastZoom = r; setZoom(r) }
      miniRef.current?.draw()
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [camera, lines])

  /* ---------- pointer interaction ---------- */
  const hideHint = () => setHint(false)

  const onRootPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // UI panels live inside the canvas root. Capturing the pointer for camera
    // pan would steal their clicks (index rows, toolbars, menus all died).
    // .overlay covers modal/drawer scrims: capturing there also swallows the
    // close button's click (pointer capture retargets the whole click).
    const t = e.target as HTMLElement
    if (t.closest('.panel') || t.closest('.overlay') || t.closest('.toolbar-pop')) return
    if (pendingSticker) {
      e.preventDefault()
      const emoji = pendingSticker
      setPendingSticker(null)
      placeEmoji(emoji, e.clientX, e.clientY)
      return
    }
    const endEl = (e.target as Element).closest?.('[data-line-end]')
    if (endEl) {
      const id = endEl.getAttribute('data-line') || ''
      const end = endEl.getAttribute('data-line-end') as 'from' | 'to'
      setLineDrag({ id, end, x: e.clientX, y: e.clientY })
      setSelectedLine(id)
      setSelected(null)
      setCtxPos({ x: e.clientX, y: e.clientY })
      e.stopPropagation()
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
      return
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 2) {
      const pts = [...pointers.current.values()]
      pinchRef.current = { dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), mx: (pts[0].x + pts[1].x) / 2, my: (pts[0].y + pts[1].y) / 2 }
      dragRef.current.mode = 'pinch'
      Object.values(runtime.current).forEach(p => { p.dragging = false; p.vx = 0; p.vy = 0 })
      return
    }
    if ((e.target as HTMLElement).closest('[data-piece-id]')) return
    const d = dragRef.current
    d.mode = 'pan'; d.startX = d.lastX = e.clientX; d.startY = d.lastY = e.clientY
    d.samples = [{ x: e.clientX, y: e.clientY, t: performance.now() }]
    camera.stopTween()
    e.currentTarget.setPointerCapture(e.pointerId)
    hideHint()
  }

  /** Grab one of the four crop-mark corners to resize a board section. */
  const onBoardResizeDown = (e: React.PointerEvent, id: string, corner: Corner) => {
    if (readOnly) return
    e.stopPropagation()
    const b = content.boards.find(x => x.id === id)
    if (!b) return
    if (b.locked) { push(`「${b.name}」已锁定，解锁后才能调整`); return }
    history.current.pending = snapshot()
    const d = dragRef.current
    d.mode = 'board-resize'; d.id = id; d.corner = corner
    d.startX = d.lastX = e.clientX; d.startY = d.lastY = e.clientY
    d.moved = false
    d.boardStart = { x: b.x, y: b.y, w: b.w, h: b.h }
    camera.stopTween()
    e.currentTarget.setPointerCapture(e.pointerId)
    hideHint()
  }

  const onPiecePointerDown = (e: React.PointerEvent<HTMLDivElement>, p: Piece) => {
    e.stopPropagation()
    if (pendingSticker) {
      const emoji = pendingSticker
      setPendingSticker(null)
      placeEmoji(emoji, e.clientX, e.clientY)
      return
    }
    // Read-only boards are still a sandbox: visitors may drag/throw pieces,
    // but the canvas never calls onSave (markDirty early-returns on readOnly).
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const rp = runtime.current.get(p.id)
    if (!rp) return
    // 锁定分区：素材可以被选中查看，但不能拖动。
    if (boardLocked(p.board)) { setSelected(p.id); setSelectedLine(null); push('该分区已锁定，解锁后才能移动素材'); return }
    if (linkMode) {
      if (!linkFrom) { setLinkFrom(p.id); push('选择终点素材') }
      else if (linkFrom !== p.id) {
        record()
        setLines(prev => [...prev, { id: lineId(linkFrom, p.id), from: linkFrom, to: p.id, style: 'solid' }])
        setLinkFrom(null); setLinkMode(false); markDirty()
      }
      return
    }
    const d = dragRef.current
    d.mode = 'piece'; d.id = p.id
    // Keep a pre-drag snapshot; only commit it if the pointer actually moved.
    history.current.pending = readOnly ? null : snapshot()
    d.startX = d.lastX = e.clientX; d.startY = d.lastY = e.clientY
    d.pieceStartX = rp.x; d.pieceStartY = rp.y
    d.samples = [{ x: e.clientX, y: e.clientY, t: performance.now() }]
    d.moved = false
    rp.dragging = true; rp.vx = 0; rp.vy = 0
    camera.stopTween()
    ;(e.currentTarget.parentElement as HTMLElement)?.setPointerCapture?.(e.pointerId)
    hideHint()
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lineDrag) { setLineDrag({ ...lineDrag, x: e.clientX, y: e.clientY }); return }
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const d = dragRef.current
    if (d.mode === 'board-resize') {
      const s = d.boardStart
      const dx = (e.clientX - d.startX) / camera.k
      const dy = (e.clientY - d.startY) / camera.k
      if (Math.abs(e.clientX - d.startX) > 2 || Math.abs(e.clientY - d.startY) > 2) d.moved = true
      const MIN = 320
      let x = s.x, y = s.y, w = s.w, h = s.h
      if (d.corner === 'nw' || d.corner === 'sw') {
        w = Math.max(MIN, s.w - dx); x = s.x + s.w - w
      } else {
        w = Math.max(MIN, s.w + dx)
      }
      if (d.corner === 'nw' || d.corner === 'ne') {
        h = Math.max(MIN, s.h - dy); y = s.y + s.h - h
      } else {
        h = Math.max(MIN, s.h + dy)
      }
      const el = boardEls.current.get(d.id)
      if (el) {
        el.style.left = `${x}px`; el.style.top = `${y}px`
        el.style.width = `${w}px`; el.style.height = `${h}px`
      }
      d.lastX = e.clientX; d.lastY = e.clientY
      return
    }
    if (d.mode === 'pinch' && pointers.current.size >= 2) {
      const pts = [...pointers.current.values()]
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)
      const mx = (pts[0].x + pts[1].x) / 2, my = (pts[0].y + pts[1].y) / 2
      const prev = pinchRef.current
      if (prev.dist) camera.zoomAt(mx, my, dist / prev.dist)
      camera.pan(mx - prev.mx, my - prev.my)
      pinchRef.current = { dist, mx, my }
      return
    }
    if (d.mode === 'pan') {
      const dx = e.clientX - d.lastX, dy = e.clientY - d.lastY
      camera.pan(dx, dy)
      d.lastX = e.clientX; d.lastY = e.clientY
      d.samples.push({ x: e.clientX, y: e.clientY, t: performance.now() })
      if (d.samples.length > 12) d.samples.shift()
    } else if (d.mode === 'piece') {
      const dx = (e.clientX - d.startX) / camera.k, dy = (e.clientY - d.startY) / camera.k
      if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 4) d.moved = true
      const rp = runtime.current.get(d.id)
      if (rp) {
        rp.x = d.pieceStartX + dx
        rp.y = d.pieceStartY + dy
        if (!rp.lifted) lift(rp, true)
      }
      d.samples.push({ x: e.clientX, y: e.clientY, t: performance.now() })
      if (d.samples.length > 12) d.samples.shift()
    }
  }

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lineDrag) {
      const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-piece-id]')
      const targetId = hit?.getAttribute('data-piece-id') || null
      if (targetId) {
        record()
        setLines(prev => prev.map(l => {
          if (l.id !== lineDrag.id) return l
          const other = lineDrag.end === 'to' ? l.from : l.to
          if (targetId === other) return l
          return lineDrag.end === 'to'
            ? { ...l, to: targetId, toAnchor: undefined }
            : { ...l, from: targetId, fromAnchor: undefined }
        }))
        push('连线已重接')
        markDirty()
      }
      setLineDrag(null)
      return
    }
    pointers.current.delete(e.pointerId)
    const d = dragRef.current
    if (d.mode === 'board-resize') {
      if (d.moved) {
        const b = content.boards.find(x => x.id === d.id)
        const el = boardEls.current.get(d.id)
        if (b && el) {
          b.x = parseFloat(el.style.left); b.y = parseFloat(el.style.top)
          b.w = parseFloat(el.style.width); b.h = parseFloat(el.style.height)
        }
        // Push the committed snapshot so history holds the pre-resize state.
        if (history.current.pending) {
          history.current.past.push(history.current.pending)
          if (history.current.past.length > 50) history.current.past.shift()
          history.current.future = []
          setHistoryTick(t => t + 1)
          history.current.pending = null
        }
        markDirty()
        onBoardsChange?.(content.boards, content.pieces)
        setLines(prev => [...prev])
        push('分区大小已调整')
      }
      d.mode = 'none'
      return
    }
    if (d.mode === 'pinch') { d.mode = 'none'; return }
    if (d.mode === 'pan') {
      const v = sampleVelocity(d.samples)
      camera.fling(-v.x, -v.y)
    } else if (d.mode === 'piece') {
      const rp = runtime.current.get(d.id)
      if (rp) {
        if (d.moved) {
          if (history.current.pending) {
            history.current.past.push(history.current.pending)
            if (history.current.past.length > 50) history.current.past.shift()
            history.current.future = []
            setHistoryTick(t => t + 1)
          }
          const v = sampleVelocity(d.samples)
          throwPiece(rp, v.x / camera.k, v.y / camera.k)
          rp.homeX = rp.x; rp.homeY = rp.y
          markDirty()
        } else {
          rp.dragging = false; lift(rp, false)
          setSelected(d.id)
          setSelectedLine(null)
          setCtxPos({ x: e.clientX, y: e.clientY })
          const p = content.pieces.find(q => q.id === d.id)
          if (readOnly && p) onReadOnlyPieceClick?.(p)
        }
      }
    }
    d.mode = 'none'
  }

  const onWheel = useCallback((e: WheelEvent) => {
    // Let floating panels and dialogs scroll natively instead of zooming the canvas.
    const t = e.target as HTMLElement
    if (t.closest('.panel') || t.closest('.overlay')) return
    e.preventDefault()
    hideHint()
    if (e.ctrlKey || e.metaKey) {
      camera.zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * .01))
    } else if (e.deltaMode === 1 || (Math.abs(e.deltaY) >= 40 && Number.isInteger(e.deltaY) && e.deltaX === 0)) {
      camera.zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * .0016))
    } else {
      camera.pan(e.deltaX, e.deltaY)
    }
  }, [camera])

  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [onWheel])

  const changeTags = (tags: TagDef[]) => {
    record()
    content.tags = tags
    applyTagColors(tags)
    markDirty()
    setLines(prev => [...prev]) // force re-render of dots/labels
  }

  /* ---------- insert / edit ---------- */
  /** 分区锁定：锁住的分区里素材不能拖/删，分区本身不能删改。 */
  const boardLocked = (id: string) => !!content.boards.find(b => b.id === id)?.locked

  /** 表情贴纸备选：从右上角插入面板贴到画布上。 */
  const STICKER_EMOJIS = ['✅', '🔥', '⭐', '🎯', '💡', '🚀', '📌', '❤️', '👀', '⏳', '🚧', '🌙', '☕', '⚡', '🎨', '🧩', '✏️', '🌸', '🥳', '😂', '🤔', '👍', '🙏', '💤']

  const toggleBoardLock = (id: string) => {
    if (readOnly) return
    const b = content.boards.find(x => x.id === id)
    if (!b) return
    record()
    b.locked = !b.locked
    markDirty()
    onBoardsChange?.(content.boards, content.pieces)
    setLines(prev => [...prev])
    push(b.locked ? `「${b.name}」已锁定，素材不可移动删除` : `「${b.name}」已解锁`)
  }

  const addPiece = (kind: PieceKind, data: Record<string, string>, tag: TagDef['name'] = insertTag) => {
    if (readOnly) return
    record()
    const c = camera.center()
    const w = kind === 'note' ? 240 : kind === 'swatch' ? 150 : kind === 'emoji' ? 72 : 360
    const id = `u-${Date.now().toString(36)}`
    // New material belongs to the section currently under the camera and the
    // tag the visitor picked in the insert panel — no silent 'Texture' default.
    const board = content.boards.find(b => c.x >= b.x && c.x <= b.x + b.w && c.y >= b.y && c.y <= b.y + b.h)
    if (board?.locked) { push(`「${board.name}」已锁定，先解锁再添加素材`); setInsertOpen(false); return }
    const piece: Piece = {
      id, kind, board: board?.id || boardOfView || content.boards[0]?.id || 'user',
      tag, x: c.x - w / 2, y: c.y - 120, w,
      rotation: 0, version: 1, data,
    }
    content.pieces.push(piece)
    runtime.current.set(id, createRuntime(id, piece.x, piece.y, piece.w, 0, runtime.current.size + 1))
    setSelected(id)
    setInsertOpen(false)
    markDirty()
    // force render of the new piece
    setLines(prev => [...prev])
  }

  /** 表情贴纸落在鼠标所指的分区（拖放 / 点选投放共用，绝不默认第一分区）。 */
  const placeEmoji = (emoji: string, clientX: number, clientY: number) => {
    if (readOnly || !emoji) return
    const p = camera.screenToWorld(clientX, clientY)
    const board = content.boards.find(b => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h)
    if (!board) { push('请把表情放到某个分区里'); return }
    if (board.locked) { push(`「${board.name}」已锁定，先解锁再贴表情`); return }
    record()
    const id = `u-${Date.now().toString(36)}`
    const w = 72
    const piece: Piece = {
      id, kind: 'emoji', board: board.id, tag: insertTag,
      x: p.x - w / 2, y: p.y - w / 2, w, rotation: 0, version: 1, data: { emoji },
    }
    content.pieces.push(piece)
    runtime.current.set(id, createRuntime(id, piece.x, piece.y, w, 0, runtime.current.size + 1))
    setSelected(id)
    setEmojiOpen(false)
    markDirty()
    setLines(prev => [...prev])
    push(`已贴到「${board.name}」`)
  }

  /** 复制选中素材：画板内剪贴板 + 系统剪贴板（色值/文字）双写。 */
  const copySelected = () => {
    const p = content.pieces.find(q => q.id === selected)
    if (!p) { push('先选中一个素材再复制', 'error'); return }
    pieceClipboard.current = structuredClone(p)
    setHasClipboard(true)
    const text = p.data.hex || p.data.text || p.data.caption || p.data.emoji || ''
    if (text) navigator.clipboard?.writeText(text).catch(() => {})
    push('已复制素材，Ctrl+V 粘贴')
  }

  /** 粘贴到当前视角所在分区；Ctrl+V 与工具栏按钮共用。 */
  const pasteClipboard = () => {
    const src = pieceClipboard.current
    if (!src) { push('剪贴板里没有素材', 'error'); return }
    const c = camera.center()
    const board = content.boards.find(b => c.x >= b.x && c.x <= b.x + b.w && c.y >= b.y && c.y <= b.y + b.h)
    if (!board) { push('请先把视角移到某个分区再粘贴', 'error'); return }
    if (board.locked) { push(`「${board.name}」已锁定，先解锁再粘贴`); return }
    record()
    const id = `u-${Date.now().toString(36)}`
    const piece: Piece = {
      ...structuredClone(src), id, board: board.id,
      x: c.x - src.w / 2, y: c.y - 48, rotation: 0, version: 1,
    }
    content.pieces.push(piece)
    runtime.current.set(id, createRuntime(id, piece.x, piece.y, piece.w, 0, runtime.current.size + 1))
    setSelected(id)
    markDirty()
    setLines(prev => [...prev])
    push(`已粘贴到「${board.name}」`)
  }

  /** Uploads are a two-step paper dialog: choose a file, then name it and pick
     its material category. The piece lands in the section under the camera. */
  const openUpload = () => {
    setUploadFile(null)
    setUploadName('')
    setUploadTag(insertTag)
    setInsertOpen(false)
    setUploadOpen(true)
  }

  const submitUpload = async () => {
    if (!uploadFile || uploadBusy) return
    setUploadBusy(true)
    try {
      push('正在上传图片…')
      const url = await uploadApi.image(uploadFile)
      const name = uploadName.trim() || uploadFile.name.replace(/\.[^.]+$/, '')
      addPiece('photo', { src: url, caption: name, alt: name }, uploadTag)
      setUploadOpen(false)
      setUploadFile(null)
      setUploadName('')
      push('图片已放到画板上')
    } catch (err) {
      push(err instanceof Error ? err.message : '图片上传失败', 'error')
    } finally { setUploadBusy(false) }
  }

  const deleteSelected = () => {
    if (!selected || readOnly) return
    const p = content.pieces.find(q => q.id === selected)
    if (p && boardLocked(p.board)) { push('该素材所在分区已锁定，解锁后才能删除'); return }
    record()
    content.pieces = content.pieces.filter(p => p.id !== selected)
    runtime.current.delete(selected)
    setLines(prev => prev.filter(l => l.from !== selected && l.to !== selected))
    setSelected(null)
    setCtxPos(null)
    markDirty()
    setLines(prev => [...prev])
  }

  /* ---------- board sections (the numbered areas) ---------- */
  const addBoard = () => {
    if (readOnly) return
    record()
    const b = makeBoard(content.boards)
    content.boards.push(b)
    content.meta = `${content.boards.length} 个分区 · ${countMaterial(content.pieces)} 个素材`
    markDirty()
    onBoardsChange?.(content.boards, content.pieces)
    setLines(prev => [...prev])
    push(`已添加「${b.name}」`)
  }

  const removeBoard = async (id: string) => {
    if (readOnly) return
    const b = content.boards.find(x => x.id === id)
    if (!b) return
    if (b.locked) { push(`「${b.name}」已锁定，解锁后才能删除`); return }
    const affected = content.pieces.filter(p => p.board === id).length
    if (affected) {
      const ok = await ask({
        title: '删除分区', eyebrow: 'Delete section', tone: 'danger',
        message: `「${b.name}」里有 ${affected} 个素材，删除分区会一起删除它们。这个操作不能撤销。`,
        confirmText: '删除分区',
      })
      if (!ok) return
    }
    record()
    const ids = new Set(content.pieces.filter(p => p.board === id).map(p => p.id))
    content.boards = content.boards.filter(x => x.id !== id)
    content.pieces = content.pieces.filter(p => p.board !== id)
    ids.forEach(pieceId => {
      runtime.current.delete(pieceId)
      setLines(prev => prev.filter(l => l.from !== pieceId && l.to !== pieceId))
    })
    content.meta = `${content.boards.length} 个分区 · ${countMaterial(content.pieces)} 个素材`
    markDirty()
    onBoardsChange?.(content.boards, content.pieces)
    setLines(prev => [...prev])
    push(`已删除「${b.name}」`)
  }

  const renameBoard = (id: string, name: string) => {
    if (readOnly) return
    const b = content.boards.find(x => x.id === id)
    if (!b || !name.trim() || b.name === name.trim()) return
    if (b.locked) { push(`「${b.name}」已锁定，解锁后才能重命名`); return }
    record()
    b.name = name.trim()
    markDirty()
    onBoardsChange?.(content.boards, content.pieces)
    setLines(prev => [...prev])
  }

  /* ---------- save (800ms debounce) ---------- */
  const markDirty = useCallback(() => {
    if (readOnly || !onSave) return
    setSaveState('dirty')
    if (saveTimer.current) window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(async () => {
      setSaveState('saving')
      try {
        // Lines travel through onSave's second argument — a saved draft keeps
        // them in content.pieces too, so filter them out here or every save
        // duplicates each line piece (and .find() resurrects the stale copy).
        const pieces: Piece[] = content.pieces.filter(p => p.kind !== 'line').map(p => {
          const rp = runtime.current.get(p.id)
          return rp ? { ...p, x: Math.round(rp.x), y: Math.round(rp.y), rotation: Number(rp.rotation.toFixed(2)) } : p
        })
        await onSave(pieces, linesRef.current, titleRef.current)
        setSaveState('saved')
      } catch {
        setSaveState('error')
        push('保存失败，点击重试')
      }
    }, 800)
  }, [content, boardTitle, onSave, push, readOnly])

  useEffect(() => () => { if (saveTimer.current) window.clearTimeout(saveTimer.current) }, [])

  /* ---------- undo / redo ---------- */
  const snapshot = useCallback((): Snapshot => structuredClone({
    pieces: content.pieces.map(p => {
      const rp = runtime.current.get(p.id)
      return rp ? { ...p, x: Math.round(rp.x), y: Math.round(rp.y), rotation: Number(rp.rotation.toFixed(2)) } : { ...p }
    }),
    lines: linesRef.current, boards: content.boards, tags: content.tags,
    title: titleRef.current,
  }), [content])

  /** Called once before an operation mutates state. */
  const record = useCallback(() => {
    if (readOnly) return
    history.current.past.push(snapshot())
    if (history.current.past.length > 50) history.current.past.shift()
    history.current.future = []
    setHistoryTick(t => t + 1)
  }, [readOnly, snapshot])

  const restore = useCallback((s: Snapshot) => {
    content.pieces = structuredClone(s.pieces)
    content.boards = structuredClone(s.boards)
    content.tags = structuredClone(s.tags)
    content.project = s.title
    const map = new Map<string, RuntimePiece>()
    content.pieces.forEach((p, i) => { if (p.kind !== 'line') map.set(p.id, createRuntime(p.id, p.x, p.y, p.w, p.rotation, i + 1)) })
    runtime.current = map
    applyTagColors(content.tags)
    setLines(structuredClone(s.lines))
    setBoardTitle(s.title)
    titleRef.current = s.title
    onTitleChange?.(s.title)
    setSelected(null); setSelectedLine(null)
    markDirty()
  }, [content, onTitleChange, markDirty])

  const undo = useCallback(() => {
    const h = history.current
    const s = h.past.pop()
    if (!s) { push('没有可撤销的操作'); return }
    h.future.push(snapshot())
    restore(s)
    setHistoryTick(t => t + 1)
    push('已撤销')
  }, [snapshot, restore, push])

  const redo = useCallback(() => {
    const h = history.current
    const s = h.future.pop()
    if (!s) { push('没有可重做的操作'); return }
    h.past.push(snapshot())
    restore(s)
    setHistoryTick(t => t + 1)
    push('已重做')
  }, [snapshot, restore, push])

  /* ---------- keyboard ---------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) redo(); else undo()
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') { e.preventDefault(); copySelected(); return }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') { e.preventDefault(); pasteClipboard(); return }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedLine) {
        e.preventDefault(); record(); setLines(prev => prev.filter(q => q.id !== selectedLine)); setSelectedLine(null); markDirty(); return
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selected) { e.preventDefault(); deleteSelected(); return }
      if (e.key >= '1' && e.key <= '9') {
        const b = content.boards[Number(e.key) - 1]
        if (b) {
          camera.fit({ x: b.x, y: b.y, w: b.w, h: b.h }, { left: safeLeft(), right: 48, top: 48, bottom: 104 }, true)
        }
      } else if (e.key === '0') {
        const safe: SafeRect = compact ? { left: 12, right: 12, top: 76, bottom: 176 } : { left: safeLeft(), right: 48, top: 48, bottom: 104 }
        camera.fit(compact ? { x: content.boards[0].x, y: content.boards[0].y, w: content.boards[0].w, h: content.boards[0].h } : boardsRect, safe, true)
      } else if (e.key === 'Escape') {
        setSelected(null); setLinkMode(false); setLinkFrom(null); setInsertOpen(false); setEmojiOpen(false); setPendingSticker(null); setSelectedLine(null); setLabelEdit(null); setCtxPos(null); setUploadOpen(false)
      } else if (e.key === '+' || e.key === '=') camera.zoomCenter(1.25)
      else if (e.key === '-') camera.zoomCenter(1 / 1.25)
      else if (e.key === 'ArrowLeft') camera.panWorld(80 / camera.k, 0)
      else if (e.key === 'ArrowRight') camera.panWorld(-80 / camera.k, 0)
      else if (e.key === 'ArrowUp') camera.panWorld(0, 80 / camera.k)
      else if (e.key === 'ArrowDown') camera.panWorld(0, -80 / camera.k)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [camera, content, compact, boardsRect, readOnly, undo, redo, selected, selectedLine, deleteSelected, markDirty, record, copySelected, pasteClipboard])

  const boardOfView = useMemo(() => {
    const c = camera.center()
    return content.boards.find(b => c.x >= b.x && c.x <= b.x + b.w && c.y >= b.y && c.y <= b.y + b.h)?.id || content.boards[0]?.id
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom, content])

  return (
    <div
      ref={rootRef}
      data-canvas-root
      onPointerDown={onRootPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDragOver={e => {
        if (Array.from(e.dataTransfer.types).includes('application/x-huaban-sticker')) {
          e.preventDefault(); e.dataTransfer.dropEffect = 'copy'
        }
      }}
      onDrop={e => {
        if ((e.target as HTMLElement).closest('.panel')) return
        const emoji = e.dataTransfer.getData('application/x-huaban-sticker')
        if (!emoji) return
        e.preventDefault()
        setPendingSticker(null)
        placeEmoji(emoji, e.clientX, e.clientY)
      }}
      style={{ position: 'fixed', inset: 0, overflow: 'hidden', background: 'var(--mat)', touchAction: 'none', userSelect: 'none' }}
    >
      {/* grid: two radial gradients, follows camera */}
      <div ref={gridRef} aria-hidden="true" style={{
        position: 'absolute', inset: 0, pointerEvents: 'none',
        backgroundImage: `radial-gradient(circle, var(--dot-minor) 1.2px, transparent 1.2px), radial-gradient(circle, var(--dot-major) 2px, transparent 2px)`,
      }} />
      <div aria-hidden="true" style={{
        position: 'absolute', inset: 0, pointerEvents: 'none',
        background: 'radial-gradient(ellipse at center, transparent 55%, var(--mat-deep) 100%)',
      }} />

      {/* the world: one transform, all per-frame writes go through it */}
      <div ref={worldRef} style={{
        position: 'absolute', left: 0, top: 0, width: 1, height: 1,
        transformOrigin: '0 0', willChange: 'transform',
      }}>
        {content.boards.map(b => (
          <div key={b.id} data-board-id={b.id}
            ref={el => { if (el) boardEls.current.set(b.id, el); else boardEls.current.delete(b.id) }}
            style={{
              position: 'absolute', left: b.x, top: b.y, width: b.w, height: b.h,
              color: 'var(--canvas-ink)',
            }}>
            <CropMarks boardId={readOnly || b.locked ? undefined : b.id} onResize={onBoardResizeDown} />
            <div style={{ position: 'absolute', left: 72, top: 44, display: 'flex', alignItems: 'center', gap: 14, pointerEvents: 'none' }}>
              <span className="display" style={{ fontSize: 64, fontWeight: 700, lineHeight: 1.1, color: 'var(--canvas-ink)', whiteSpace: 'nowrap', opacity: .9 }}>{b.name}</span>
            </div>
            {b.locked && <span title="分区已锁定" style={{ position: 'absolute', right: 36, top: 52, opacity: .75, pointerEvents: 'none', display: 'flex' }}><LockKeyhole size={22} strokeWidth={1.75} /></span>}
          </div>
        ))}

        <svg style={{ position: 'absolute', left: 0, top: 0, width: 10000, height: 8000, overflow: 'visible', pointerEvents: 'none' }} aria-hidden="true">
          {lines.map(l => {
            const active = selectedLine === l.id || lineDrag?.id === l.id
            return (
              <g key={l.id}>
                <path
                  ref={el => { if (el) lineEls.current.set(l.id, el); else lineEls.current.delete(l.id) }}
                  fill="none" stroke={active ? 'var(--vermilion)' : 'var(--canvas-ink)'} strokeWidth={active ? 7 : 5} opacity={active ? .95 : .55}
                  strokeDasharray={l.style === 'dashed' ? '12 10' : undefined}
                  style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
                  onPointerDown={e => { e.stopPropagation(); setSelectedLine(l.id); setSelected(null); setCtxPos({ x: e.clientX, y: e.clientY }) }}
                />
              </g>
            )
          })}
        </svg>

        {/* hit layer above the pieces: fat transparent paths so lines are
            clickable even where cards visually overlap them */}
        <svg style={{ position: 'absolute', left: 0, top: 0, width: 10000, height: 8000, overflow: 'visible', pointerEvents: 'none', zIndex: 8 }}>
          {lines.map(l => (
            <path key={l.id} data-line-hit={l.id}
              ref={el => { if (el) lineHits.current.set(l.id, el); else lineHits.current.delete(l.id) }}
              fill="none" stroke="transparent" strokeWidth={22}
              style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
              onPointerDown={e => { e.stopPropagation(); setSelectedLine(l.id); setSelected(null); setCtxPos({ x: e.clientX, y: e.clientY }) }}
            />
          ))}
          {lines.filter(l => selectedLine === l.id || lineDrag?.id === l.id).map(l => !readOnly && (['from', 'to'] as const).map(end => {
                  const rp = runtime.current.get(l[end])
                  const pe = pieceEls.current.get(l[end])
                  if (!rp) return null
                  const h = pe?.offsetHeight || rp.w * .72
                  const rect = { x: rp.x, y: rp.y, w: rp.w, h }
                  const other = runtime.current.get(end === 'from' ? l.to : l.from)
                  const anchor = end === 'from'
                    ? (l.fromAnchor || nearestAnchor(rect, other ? { x: other.x, y: other.y } : { x: rp.x, y: rp.y + 100 }))
                    : (l.toAnchor || nearestAnchor(rect, other ? { x: other.x, y: other.y } : { x: rp.x, y: rp.y - 100 }))
                  const pt = anchorPoint(rect, anchor)
                  return <circle key={end} data-line={l.id} data-line-end={end}
                    cx={pt.x} cy={pt.y} r={16} fill="var(--vermilion)" stroke="var(--paper)" strokeWidth={3}
                    style={{ pointerEvents: 'all', cursor: 'grab' }} />
                }))}
        </svg>

        {/* line labels: HTML badges pinned to bezier midpoints by the rAF loop */}
        {lines.filter(l => l.label).map(l => (
          <div key={l.id}
            ref={el => { if (el) lineLabels.current.set(l.id, el); else lineLabels.current.delete(l.id) }}
            className="panel line-label" style={{ position: 'absolute', transform: 'translate(-50%,-50%)', zIndex: 9, padding: '3px 9px', fontSize: 12, cursor: 'pointer' }}
            onPointerDown={e => e.stopPropagation()}
            onClick={() => { setSelectedLine(l.id); setLabelEdit({ id: l.id, value: l.label || '' }) }}>
            {l.label}
          </div>
        ))}

        {content.pieces.filter(p => p.kind !== 'line').map(p => (
          <PieceView
            key={p.id}
            piece={p}
            selected={selected === p.id || linkFrom === p.id}
            onPointerDown={onPiecePointerDown}
            onDoubleClick={(e, piece) => {
              e.stopPropagation()
              const rp = runtime.current.get(piece.id)
              const h = (e.currentTarget as HTMLElement).offsetHeight
              if (rp) camera.fit({ x: rp.x - 60, y: rp.y - 60, w: rp.w + 120, h: h + 120 }, { left: 120, right: 120, top: 120, bottom: 120 }, true)
            }}
            registerRef={registerRef}
          />
        ))}

        {/* 素材上的访客反馈气泡：纸面 pill + 朱红未读点，跟随素材真实坐标 */}
        {Array.from(new Set(feedback.filter(f => !onFeedbackReadAll || !feedbackOnlyUnread || !f.is_read).map(f => f.piece_id))).map(pieceId => {
          const items = feedback.filter(f => f.piece_id === pieceId)
          const unread = items.filter(f => !f.is_read).length
          return <button key={`fb-${pieceId}`} type="button"
            ref={el => { if (el) feedbackBubbles.current.set(pieceId, el); else feedbackBubbles.current.delete(pieceId) }}
            className="feedback-bubble"
            title={`${items.length} 条访客意见`}
            aria-label={`查看 ${items.length} 条访客意见`}
            onPointerDown={e => e.stopPropagation()}
            onClick={e => { e.stopPropagation(); setFeedbackPiece(pieceId) }}>
            <MessageSquare size={15} strokeWidth={1.75} />
            <span className="mono">{items.length}</span>
            {unread > 0 && <i className="feedback-bubble-dot" aria-hidden="true" />}
          </button>
        })}
      </div>

      {/* floating UI */}
      <IndexCard
        content={content}
        activeBoard={boardOfView || ''}
        onBoard={id => { const b = content.boards.find(x => x.id === id); if (b) camera.fit({ x: b.x, y: b.y, w: b.w, h: b.h }, { left: safeLeft(), right: 48, top: 48, bottom: 104 }, true) }}
        onFitAll={() => camera.fit(boardsRect, { left: safeLeft(), right: 48, top: 48, bottom: 104 }, true)}
        boards={boards}
        showMine={indexShowMine}
        activeListId={activeListId}
        onTagChange={readOnly ? undefined : changeTags}
        onMatChange={onMatChange}
        onAddBoard={readOnly ? undefined : addBoard}
        onRemoveBoard={readOnly ? undefined : removeBoard}
        onRenameBoard={readOnly ? undefined : renameBoard}
        onToggleLock={readOnly ? undefined : toggleBoardLock}
        topSlot={panelTop}
        collapsed={indexCollapsed}
        onToggleCollapse={() => setIndexCollapsed(v => !v)}
        feedback={feedback}
        feedbackOnlyUnread={feedbackOnlyUnread}
        onToggleFeedbackOnlyUnread={() => setFeedbackOnlyUnread(v => !v)}
        onFeedbackReadAll={onFeedbackReadAll}
      />
      {/* Spec: zoom controls stacked ABOVE the minimap, bottom-right, gap 8 */}
      <div style={{ position: 'fixed', bottom: compact ? 72 : 16, right: compact ? 12 : 16, zIndex: 40, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
        <ZoomControls zoom={zoom} onZoom={f => camera.zoomCenter(f)} onFit={() => camera.zoomCenter(1 / camera.k)} />
        <Minimap ref={miniRef} camera={camera} content={content} runtime={runtime} compact={compact}
          onJump={(wx, wy) => camera.centerOn(wx, wy, camera.k, true)} />
      </div>
      <HintPill visible={hint} mobile={compact} />

      {/* top action bar */}
      <div style={{ position: 'fixed', top: 16, left: compact ? 16 : (indexCollapsed ? 76 : 320), right: 16, zIndex: 45, display: 'flex', justifyContent: 'flex-end', pointerEvents: 'none' }}>
        <div className="panel" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 6, pointerEvents: 'auto' }}>
          {!readOnly && <>
            <button ref={insertBtnRef} className={insertOpen ? 'btn btn-secondary btn-sm' : 'btn btn-ghost btn-sm'} onClick={() => { if (!insertOpen) anchorPop(insertBtnRef.current); setEmojiOpen(false); setInsertOpen(v => !v) }} aria-label="添加素材" title="添加素材" aria-expanded={insertOpen}>
              <Plus size={18} strokeWidth={1.75} />
            </button>
            <button ref={emojiBtnRef} className={emojiOpen ? 'btn btn-secondary btn-sm' : 'btn btn-ghost btn-sm'} onClick={() => { if (!emojiOpen) anchorPop(emojiBtnRef.current); setInsertOpen(false); setEmojiOpen(v => !v) }} aria-label="表情贴纸" title="表情贴纸：拖到分区，或点一下再点画布放下" aria-expanded={emojiOpen}>
              <Sticker size={18} strokeWidth={1.75} />
            </button>
            <div className="toolbar-rule" />
            <button className="btn btn-ghost btn-sm" onClick={undo} disabled={!history.current.past.length} aria-label="撤销" title="撤销 (Ctrl+Z)">
              <Undo2 size={18} strokeWidth={1.75} />
            </button>
            <button className="btn btn-ghost btn-sm" onClick={redo} disabled={!history.current.future.length} aria-label="重做" title="重做 (Ctrl+Shift+Z)">
              <Redo2 size={18} strokeWidth={1.75} />
            </button>
          </>}
          <input
            value={boardTitle}
            onChange={e => { setBoardTitle(e.target.value); onTitleChange?.(e.target.value); markDirty() }}
            readOnly={readOnly}
            aria-label="画板名称"
            className="field-plain"
            style={{ width: compact ? 90 : 160, fontWeight: 600 }}
          />
          {onStatusChange && <StatusDropdown value={boardStatus || 'draft'} onChange={onStatusChange} />}
          {toolbarExtra}
        </div>
      </div>

      {/* insert panel */}
      {insertOpen && !readOnly && (
        <div className="panel" style={{ ...popStyle(220), width: 220, display: 'grid', gap: 4 }}>
          <Select ariaLabel="素材分类" value={insertTag} onChange={v => setInsertTag(v as TagDef['name'])}
            options={content.tags.map(t => ({ value: t.name, label: t.label, color: t.color }))} />
          <button className="btn btn-ghost btn-sm" style={{ justifyContent: 'flex-start' }} onClick={openUpload}>
            <Upload size={16} strokeWidth={1.75} /> 上传图片
          </button>
          <button className="btn btn-ghost btn-sm" style={{ justifyContent: 'flex-start' }} onClick={() => addPiece('note', { text: '写点什么…', color: 'marigold', author: '我' })}>
            <StickyNote size={16} strokeWidth={1.75} /> 便签
          </button>
          <button className="btn btn-ghost btn-sm" style={{ justifyContent: 'flex-start' }} onClick={() => addPiece('swatch', { hex: '#17305E', name: '新颜色' })}>
            <span style={{ width: 16, height: 16, background: '#17305E', borderRadius: 3 }} /> 色卡
          </button>
          <button className="btn btn-ghost btn-sm" style={{ justifyContent: 'flex-start' }} onClick={() => { setInsertOpen(false); setLinkMode(true); setLinkFrom(null) }}>
            <Link2 size={16} strokeWidth={1.75} /> 连线
          </button>
        </div>
      )}

      {/* emoji palette: its own anchored popover — never nested inside the insert panel */}
      {/* upload dialog: name + material category, then the file lands on the board */}
      {uploadOpen && !readOnly && <Modal title="上传图片" eyebrow="Upload" subtitle="给素材起个名字、归入一个分类，再放到当前分区。"
        onClose={() => { if (!uploadBusy) setUploadOpen(false) }}>
        <div style={{ display: 'grid', gap: 16 }}>
          <ImageDropzone file={uploadFile} onFile={f => { setUploadFile(f); if (f && !uploadName) setUploadName(f.name.replace(/\.[^.]+$/, '')) }} />
          <Input label="素材名称" value={uploadName} onChange={e => setUploadName(e.target.value)}
            placeholder="例如：门店灯光参考" maxLength={60} hint="留空则用文件名" />
          <Select label="归入素材分类" ariaLabel="归入素材分类" value={uploadTag} onChange={v => setUploadTag(v as TagDef['name'])}
            options={content.tags.map(t => ({ value: t.name, label: t.label, color: t.color }))} />
        </div>
        <DialogFoot>
          <Button variant="ghost" disabled={uploadBusy} onClick={() => setUploadOpen(false)}>取消</Button>
          <Button variant="secondary" disabled={!uploadFile} loading={uploadBusy} onClick={() => void submitUpload()}>放到画板</Button>
        </DialogFoot>
      </Modal>}

      {feedbackPiece && (() => {
        const items = feedback.filter(f => f.piece_id === feedbackPiece)
        const title = content.pieces.find(p => p.id === feedbackPiece)?.data.caption || items[0]?.caption || '这张素材'
        return <Modal title="访客意见" eyebrow="Feedback" subtitle={`「${title}」收到 ${items.length} 条留言`} onClose={() => setFeedbackPiece(null)}>
          <div style={{ display: 'grid', gap: 10 }}>
            {items.map(f => <article key={f.id} className="feedback-pop-item">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <strong style={{ fontSize: 14 }}>{f.nickname || '访客'}</strong>
                <time className="mono" style={{ fontSize: 11, color: 'var(--ink-soft)' }}>{new Date(f.created_at * 1000).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</time>
                {!f.is_read && <span className="feedback-pop-unread">未读</span>}
              </div>
              <p style={{ margin: '6px 0 0', fontSize: 14, lineHeight: 1.6 }}>{f.content}</p>
              {!f.is_read && onFeedbackRead && <button className="btn btn-ghost btn-sm" style={{ justifyContent: 'flex-start' }}
                onClick={() => onFeedbackRead(f.id)}>标为已读</button>}
            </article>)}
          </div>
          {onFeedbackReadAll && items.some(f => !f.is_read) && <DialogFoot>
            <Button variant="secondary" onClick={onFeedbackReadAll}>全部标为已读</Button>
          </DialogFoot>}
        </Modal>
      })()}

      {emojiOpen && !readOnly && (
        <div className="panel" style={{ ...popStyle(Math.min(288, window.innerWidth - 32)), zIndex: 61, width: 'min(288px, calc(100vw - 32px))', padding: 10 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 8 }}>
            <span style={{ fontSize: 13, fontWeight: 700 }}>表情贴纸</span>
            <span style={{ fontSize: 11, color: 'var(--ink-soft)' }}>拖到分区 · 或点一下再点画布</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 2 }} role="group" aria-label="表情贴纸">
            {STICKER_EMOJIS.map(e => (
              <button key={e} draggable
                onDragStart={ev => { ev.dataTransfer.setData('application/x-huaban-sticker', e); ev.dataTransfer.effectAllowed = 'copy' }}
                onClick={() => { setPendingSticker(e); setEmojiOpen(false) }}
                title={`拖到分区放下 ${e}（也可点选后点画布）`}
                style={{ fontSize: 20, height: 32, border: 0, background: 'transparent', borderRadius: 4, cursor: 'grab' }}>
                {e}
              </button>
            ))}
          </div>
        </div>
      )}

      {pendingSticker && <div className="panel" style={{ position: 'fixed', top: 76, left: '50%', transform: 'translateX(-50%)', zIndex: 62, fontSize: 13, padding: '8px 14px' }}>
        在目标分区点一下放下 {pendingSticker} · Esc 取消
      </div>}

      {/* context toolbars: pinned next to the pointer at selection time, and
          strictly exclusive — a piece and a line are never both active. */}
      {(() => {
        const showPiece = !!selected && !readOnly && !insertOpen && !emojiOpen && !selectedLine
        const showLine = !!selectedLine && !readOnly && !insertOpen && !emojiOpen && !selected
        if (!showPiece && !showLine) return null
        const W = 44, H = 210
        let left = (ctxPos?.x ?? window.innerWidth - 70) + 14
        let top = (ctxPos?.y ?? window.innerHeight * .45) - H / 3
        left = Math.min(Math.max(8, left), window.innerWidth - W - 8)
        top = Math.min(Math.max(64, top), window.innerHeight - H - 8)
        return (
          <div className="panel" style={{ position: 'fixed', left, top, zIndex: 55, display: 'flex', flexDirection: 'column', gap: 2, padding: 5 }}>
            {showPiece && <>
              <button className="btn btn-ghost btn-sm" aria-label="复制素材" title="复制素材 (Ctrl+C)" onClick={copySelected}><Copy size={18} strokeWidth={1.75} /></button>
              <button className="btn btn-ghost btn-sm" aria-label="粘贴素材" title="粘贴素材 (Ctrl+V)" disabled={!hasClipboard} onClick={pasteClipboard}><ClipboardPaste size={18} strokeWidth={1.75} /></button>
              <button className="btn btn-ghost btn-sm" aria-label="从此处连线" title="从此处连线" onClick={() => { setLinkMode(true); setLinkFrom(selected) }}><Link2 size={18} strokeWidth={1.75} /></button>
              <button className="btn btn-ghost btn-sm" aria-label="删除" onClick={deleteSelected}><Trash2 size={18} strokeWidth={1.75} /></button>
              <button className="btn btn-ghost btn-sm" aria-label="取消选择" onClick={() => { setSelected(null); setCtxPos(null) }}><X size={18} strokeWidth={1.75} /></button>
            </>}
            {showLine && <>
              <div className="mono" style={{ fontSize: 'var(--fs-12)', color: 'var(--ink-soft)', padding: '2px 6px' }}>连线</div>
              <button className="btn btn-ghost btn-sm" aria-label="编辑标注" title="编辑标注" onClick={() => {
                const l = lines.find(q => q.id === selectedLine)
                setLabelEdit({ id: selectedLine!, value: l?.label || '' })
              }}><Type size={18} strokeWidth={1.75} /></button>
              <button className="btn btn-ghost btn-sm" aria-label="切换线型" title="实线 / 虚线" onClick={() => {
                record(); setLines(prev => prev.map(q => q.id === selectedLine ? { ...q, style: q.style === 'solid' ? 'dashed' : 'solid' } : q)); markDirty()
              }}><PencilLine size={18} strokeWidth={1.75} /></button>
              <button className="btn btn-ghost btn-sm" aria-label="删除连线" onClick={() => {
                record(); setLines(prev => prev.filter(q => q.id !== selectedLine)); setSelectedLine(null); markDirty()
              }}><Trash2 size={18} strokeWidth={1.75} /></button>
              <button className="btn btn-ghost btn-sm" aria-label="取消选择连线" onClick={() => { setSelectedLine(null); setCtxPos(null) }}><X size={18} strokeWidth={1.75} /></button>
            </>}
          </div>
        )
      })()}

      {labelEdit && !readOnly && <div className="panel" style={{ position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', zIndex: 70, padding: 14, width: 280, display: 'grid', gap: 8 }}>
        <div style={{ fontSize: 13, fontWeight: 600 }}>连线标注</div>
        <input autoFocus value={labelEdit.value} aria-label="连线标注内容" placeholder="写点说明，留空则移除"
          onChange={e => setLabelEdit({ ...labelEdit, value: e.target.value })}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              record()
              setLines(prev => prev.map(q => q.id === labelEdit.id ? { ...q, label: labelEdit.value.trim() || undefined } : q))
              setLabelEdit(null); setSelectedLine(null); markDirty()
            } else if (e.key === 'Escape') setLabelEdit(null)
          }}
          style={{ height: 38, padding: '0 10px', border: '1px solid var(--rule)', borderRadius: 6, fontFamily: 'var(--font-ui)', fontSize: 13 }} />
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button className="btn btn-ghost btn-sm" onClick={() => setLabelEdit(null)}>取消</button>
          <button className="btn btn-primary btn-sm" onClick={() => {
            record()
            setLines(prev => prev.map(q => q.id === labelEdit.id ? { ...q, label: labelEdit.value.trim() || undefined } : q))
            setLabelEdit(null); setSelectedLine(null); markDirty()
          }}>保存</button>
        </div>
      </div>}

      {lineDrag && <div className="panel" style={{ position: 'fixed', top: 76, left: '50%', transform: 'translateX(-50%)', zIndex: 55, fontSize: 13, padding: '8px 14px' }}>
        拖到另一张卡片上松开，即可重接连线
      </div>}

      {linkMode && <div className="panel" style={{ position: 'fixed', top: 76, left: '50%', transform: 'translateX(-50%)', zIndex: 55, fontSize: 13, padding: '8px 14px' }}>
        <MousePointer2 size={16} strokeWidth={1.75} style={{ verticalAlign: -3, marginRight: 6 }} />
        {linkFrom ? '再点一个素材作为终点' : '点起点素材'} · Esc 退出
      </div>}
    </div>
  )
}
