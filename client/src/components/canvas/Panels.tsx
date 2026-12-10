import React, { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, CircleHelp, Lock, LockOpen, Maximize, MessageSquare, Minus, MousePointer2, Palette, PanelLeft, PanelLeftClose, PanelLeftOpen, PencilLine, Plus, Trash2, X } from '../icons'
import { Modal } from '../ui'
import { BrandMark } from '../BrandMark'
import { countMaterial, type Content, type Piece, type TagDef, type TagName } from '../../content'
import type { PieceFeedback } from '../../api'

/** 操作说明：左栏 ? 气泡打开，键盘/鼠标操作一处讲清。 */
const SHORTCUTS: { group: string; rows: [string, string][] }[] = [
  { group: '画布', rows: [
    ['拖动空白处', '平移画布'],
    ['滚轮 / Ctrl+滚轮', '缩放（后者精细缩放）'],
    ['双击素材', '镜头聚焦该素材'],
    ['方向键', '平移镜头'],
    ['+ / -', '放大 / 缩小'],
    ['0', '总览全部分区'],
    ['1 – 9', '跳到对应编号分区'],
  ] },
  { group: '素材', rows: [
    ['拖动素材', '移动位置（有惯性）'],
    ['Ctrl+C / Ctrl+V', '复制 / 粘贴选中素材'],
    ['Delete / Backspace', '删除选中素材或连线'],
    ['Esc', '取消选择 / 退出连线与投放模式'],
  ] },
  { group: '贴纸与连线', rows: [
    ['工具栏表情按钮', '拖表情到目标分区；或点一下表情再点画布'],
    ['锁定分区', '左侧分区行的锁图标：锁定后素材不可移动删除'],
    ['连线工具', '插入面板 → 连线：依次点起点、终点素材'],
  ] },
]

function ShortcutsHelp({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="操作与快捷键" eyebrow="Guide" subtitle="画板上的常用操作，随时按 ? 查看。" onClose={onClose} wide>
      <div style={{ display: 'grid', gap: 18 }}>
        {SHORTCUTS.map(section => (
          <section key={section.group}>
            <div className="display" style={{ fontWeight: 700, fontSize: 'var(--fs-14)', marginBottom: 8 }}>{section.group}</div>
            <div style={{ display: 'grid', gap: 4 }}>
              {section.rows.map(([key, desc]) => (
                <div key={key} style={{ display: 'grid', gridTemplateColumns: 'minmax(110px, 34%) 1fr', gap: 12, alignItems: 'baseline', fontSize: 'var(--fs-13)' }}>
                  <kbd className="mono" style={{ display: 'inline-block', width: 'fit-content', padding: '3px 7px', borderRadius: 'var(--r-paper)', background: 'rgba(16,35,30,.07)', border: '1px solid rgba(16,35,30,.16)', fontSize: 'var(--fs-12)' }}>{key}</kbd>
                  <span style={{ color: 'var(--ink-soft)' }}>{desc}</span>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </Modal>
  )
}

/* Floating paper panels. Positions/radii/shadows all come from tokens. */

export function IndexCard({
  content, activeBoard, onBoard, onFitAll, boards, showMine = true, activeListId,
  onTagChange, onMatChange, onAddBoard, onRemoveBoard, onRenameBoard, onToggleLock, topSlot,
  collapsed = false, onToggleCollapse,
  feedback = [], feedbackOnlyUnread = true, onToggleFeedbackOnlyUnread, onFeedbackReadAll,
}: {
  content: Content
  activeBoard: string
  onBoard: (id: string) => void
  onFitAll: () => void
  boards: { id: string; title: string; pieces: number; status: string }[]
  showMine?: boolean
  activeListId?: string
  onTagChange?: (tags: TagDef[]) => void
  onMatChange?: (mat: string) => void
  onAddBoard?: () => void
  onRemoveBoard?: (id: string) => void
  onRenameBoard?: (id: string, name: string) => void
  /** 分区锁定：锁定后分区素材不可移动/删除，分区不可删改。 */
  onToggleLock?: (id: string) => void
  /** 面板最上方的独立控件位（工作台入口等）。 */
  topSlot?: React.ReactNode
  /** Desktop panel collapse. The canvas owns the state so the topbar and
     camera safe-area can follow the panel's width. */
  collapsed?: boolean
  onToggleCollapse?: () => void
  /** 访客反馈：素材气泡 + 左栏「只看未读」开关；留言内容只在气泡弹窗里看。 */
  feedback?: PieceFeedback[]
  feedbackOnlyUnread?: boolean
  onToggleFeedbackOnlyUnread?: () => void
  onFeedbackReadAll?: () => void
}) {
  const [drawer, setDrawer] = useState(false)
  const [tagEditor, setTagEditor] = useState(false)
  const [editingBoard, setEditingBoard] = useState<string | null>(null)
  const [showHelp, setShowHelp] = useState(false)
  const unreadCount = feedback.filter(f => !f.is_read).length

  // Collapse control sits on the LEFT, then the brand on the same row.
  // The mobile drawer passes showCollapse=false (it has its own close button).
  const brandRow = (showCollapse: boolean) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      {showCollapse && onToggleCollapse && (
        <button aria-label="收起控制面板" title="收起控制面板" onClick={onToggleCollapse}
          style={{ width: 28, height: 28, flex: '0 0 auto', display: 'grid', placeItems: 'center', border: 0, background: 'transparent', color: 'var(--ink-soft)', cursor: 'pointer' }}>
          <PanelLeftClose size={18} strokeWidth={1.75} />
        </button>
      )}
      <BrandMark size={24} />
      <span style={{ fontSize: 'var(--fs-13)', fontWeight: 600, letterSpacing: '.01em', color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}
        title={`${content.brand} · 灵感工作台`}>
        {content.brand} · 灵感工作台
      </span>
      <button aria-label="操作与快捷键说明" title="操作与快捷键说明" onClick={() => setShowHelp(true)}
        style={{ width: 26, height: 26, display: 'grid', placeItems: 'center', border: 0, background: 'transparent', color: 'var(--ink-soft)', cursor: 'pointer' }}>
        <CircleHelp size={17} strokeWidth={1.75} />
      </button>
    </div>
  )

  const renderBody = (showCollapse: boolean, withTopSlot = false) => (
    <>
      {/* 独立控件位：移动端抽屉里保留（桌面端它已拆成面板上方的独立控件） */}
      {withTopSlot && topSlot}
      {/* Slogan hero: the first thing the eye lands on */}
      {brandRow(showCollapse)}
      <div className="display" style={{ fontSize: 'var(--fs-21)', fontWeight: 800, lineHeight: 1.4, marginTop: 12, whiteSpace: 'nowrap' }}>
        摊开参考，<span style={{ background: 'var(--marigold)', borderRadius: 3, padding: '0 5px' }}>定下方向。</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 16 }}>
        <span className="display" title={content.project}
          style={{ fontSize: 'var(--fs-16)', fontWeight: 700, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{content.project}</span>
      </div>
      <div title={content.direction}
        style={{ fontSize: 'var(--fs-13)', color: 'var(--ink-soft)', marginTop: 5, lineHeight: 1.6,
          display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{content.direction}</div>
      <div className="mono" style={{ fontSize: 'var(--fs-12)', color: 'var(--ink-soft)', marginTop: 10 }}>{content.meta}</div>

      {/* 访客反馈在左栏只占一行开关：气泡仍贴在素材上，点开才看留言内容。 */}
      {onToggleFeedbackOnlyUnread && onFeedbackReadAll && (
        <div className="feedback-switch-row">
          <span className="feedback-switch-label">
            <MessageSquare size={15} strokeWidth={1.75} aria-hidden="true" />访客反馈
            {unreadCount > 0 && <span className="feedback-tab-count mono">{unreadCount}</span>}
          </span>
          <span className="feedback-switch-mode">{feedbackOnlyUnread ? '只看未读' : '全部留言'}</span>
          <button type="button" role="switch" aria-checked={feedbackOnlyUnread}
            aria-label="只看未读反馈"
            title={feedbackOnlyUnread ? '当前只看未读，点开看全部留言' : '当前显示全部，点开只看未读'}
            className={`switch${feedbackOnlyUnread ? ' is-on' : ''}`} onClick={onToggleFeedbackOnlyUnread}>
            <span className="switch-thumb" />
          </button>
        </div>
      )}

      {(() => {
        // 分类只作为素材标签存在，不再提供「按分类重排画布」——拖动后两种
        // 排列互相打架、位置会乱。这里保留标签色与分类编辑供上传时归类。
        const n = content.tags.length
        const cols = n <= 6 ? 3 : n <= 8 ? 4 : 5
        const chipH = n <= 6 ? 32 : n <= 8 ? 29 : 26
        const chipFs = n <= 6 ? 13 : n <= 8 ? 12 : 11
        return (
        <div style={{ borderTop: '1px solid rgba(16,35,30,.12)', marginTop: 14, paddingTop: 13 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <span style={{ fontSize: 'var(--fs-14)', fontWeight: 700, letterSpacing: '-.01em' }}>素材分类</span>
            {onTagChange && <button onClick={() => setTagEditor(v => !v)} title="编辑素材分类" aria-label="编辑素材分类" className="btn btn-ghost btn-sm" style={{ height: 26, padding: '0 7px' }}>
              <PencilLine size={14} strokeWidth={1.75} aria-hidden="true" />
            </button>}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: n > 8 ? 5 : 7 }}>
            {content.tags.map(t => {
              const count = content.pieces.filter(p => p.tag === t.name).length
              return <div key={t.id} title={`${t.label} · ${count} 个素材`} style={{
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: n > 8 ? 3 : 5, height: chipH, padding: '0 3px',
                borderRadius: 'var(--r-paper)', background: 'var(--paper)',
                boxShadow: 'inset 0 0 0 1px rgba(16,35,30,.22)', color: 'var(--ink)',
                fontFamily: 'var(--font-ui)', fontSize: chipFs, fontWeight: 600,
              }}>
                <span className="chip-dot" style={{ background: t.color, width: n > 8 ? 6 : 8, height: n > 8 ? 6 : 8, flexBasis: n > 8 ? 6 : 8 }} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.label}</span>
                <span className="mono" style={{ opacity: .6 }}>{count}</span>
              </div>
            })}
          </div>
          {tagEditor && onTagChange && <TagEditor tags={content.tags} pieces={content.pieces}
            onChange={next => onTagChange(next)} onClose={() => setTagEditor(false)} />}
        </div>
        )
      })()}

      <MatPicker value={content.mat} onChange={onMatChange} />

      <div style={{ borderTop: '1px solid rgba(16,35,30,.12)', marginTop: 13, paddingTop: 13 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 'var(--fs-14)', fontWeight: 700, letterSpacing: '-.01em' }}>画板分区</span>
          {showMine && <span className="mono" style={{ fontSize: 'var(--fs-12)', color: 'var(--ink-soft)' }}>{content.boards.length} 个</span>}
        </div>
      </div>

      <div style={{ marginTop: 6, maxHeight: 240, overflow: 'auto' }}>
        {content.boards.map(b => {
          const count = countMaterial(content.pieces.filter(p => p.board === b.id))
          const active = activeBoard === b.id
          return (
            <div key={b.id} className="board-row" style={{ display: 'flex', alignItems: 'center', gap: 2,
              borderLeft: active ? '3px solid var(--vermilion)' : '3px solid transparent', borderRadius: 'var(--r-paper)' }}>
              <button onClick={() => onBoard(b.id)} style={{
                flex: 1, height: 40, display: 'flex', alignItems: 'center', gap: 10,
                border: 0, background: 'transparent', padding: '0 6px', textAlign: 'left',
                fontWeight: active ? 600 : 400, minWidth: 0,
              }}>
                <span className="mono" style={{ fontSize: 'var(--fs-13)', color: 'var(--ink-soft)' }}>{b.number}</span>
                {editingBoard === b.id
                  ? <input autoFocus defaultValue={b.name} aria-label="分区名称" className="field-compact"
                      onClick={e => e.stopPropagation()}
                      onBlur={e => { onRenameBoard?.(b.id, e.currentTarget.value); setEditingBoard(null) }}
                      onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setEditingBoard(null) }}
                      style={{ flex: 1 }} />
                  : <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', opacity: b.locked ? .6 : undefined }}
                      onDoubleClick={e => { e.stopPropagation(); if (!b.locked) setEditingBoard(b.id) }}>{b.name}</span>}
                <span className="mono" style={{ fontSize: 'var(--fs-13)', color: 'var(--ink-soft)' }}>{count}</span>
              </button>
              <span className="board-row-actions">
                {onToggleLock && <button onClick={() => onToggleLock(b.id)}
                  aria-label={b.locked ? `解锁 ${b.name}` : `锁定 ${b.name}`} aria-pressed={!!b.locked}
                  title={b.locked ? '解锁分区（恢复编辑）' : '锁定分区（素材不可移动删除）'}
                  className="btn btn-ghost btn-sm" style={{ width: 26, height: 28, padding: 0, color: b.locked ? 'var(--vermilion)' : undefined }}>
                  {b.locked ? <Lock size={13} strokeWidth={1.75} /> : <LockOpen size={13} strokeWidth={1.75} />}
                </button>}
                {onRemoveBoard && !b.locked && <>
                  <button onClick={() => setEditingBoard(b.id)} aria-label={`重命名 ${b.name}`} title="重命名（双击名称也可）" className="btn btn-ghost btn-sm" style={{ width: 24, height: 28, padding: 0 }}><PencilLine size={13} strokeWidth={1.75} /></button>
                  <button onClick={() => onRemoveBoard?.(b.id)} aria-label={`删除 ${b.name}`} title="删除分区" className="btn btn-ghost btn-sm" style={{ width: 24, height: 28, padding: 0, color: 'var(--vermilion)' }}><Trash2 size={13} strokeWidth={1.75} /></button>
                </>}
              </span>
            </div>
          )
        })}
      </div>

      <div style={{ display: 'flex', gap: 7, marginTop: 11 }}>
        {onAddBoard && <button onClick={onAddBoard} className="btn btn-secondary btn-sm" style={{ flex: 1, justifyContent: 'center', gap: 6 }}>
          <Plus size={15} strokeWidth={1.75} aria-hidden="true" /><span>新增分区</span>
        </button>}
        <button onClick={onFitAll} className="btn btn-ghost btn-sm" style={{ flex: 1, justifyContent: 'center', gap: 6, boxShadow: 'inset 0 0 0 1px rgba(16,35,30,.22)' }}>
          <Maximize size={15} strokeWidth={1.75} aria-hidden="true" /><span>总览全局</span>
        </button>
      </div>

      {content.credit && <a href={content.credit.url} target="_blank" rel="noreferrer" className="mono" style={{ display: 'block', marginTop: 10, fontSize: 'var(--fs-12)', color: 'var(--ink-soft)' }}>{content.credit.label}</a>}
    </>
  )

  return (
    <>
      {/* 独立控件：工作台入口等，浮在索引卡上方的独立纸片，不塞进面板块里。
          收起时压成正方形图标态（文字/箭头隐藏，图标居中），不再硬裁成半截字。 */}
      {topSlot && <aside className={`panel workspace-rail${collapsed ? ' is-collapsed' : ''}`} aria-label="面板快捷入口" style={{
        position: 'fixed', top: 16, left: 16, zIndex: 40,
        width: collapsed ? 44 : 'fit-content', height: collapsed ? 44 : 30, padding: 0,
        background: 'transparent', boxShadow: 'none', borderRadius: 0, overflow: 'hidden',
      }}>{topSlot}</aside>}
      {/* Desktop index card: collapses to a slim rail so the canvas can use
          the reclaimed width. The toggle lives in the canvas too (topbar) —
          both call the same owner state. */}
      <aside className="panel index-desktop" style={{
        position: 'fixed', top: topSlot ? (collapsed ? 68 : 54) : 16, left: 16, zIndex: 40,
        width: collapsed ? 44 : 288,
        maxHeight: 'calc(100dvh - 32px)', overflowY: 'auto',
        padding: collapsed ? 6 : undefined,
        transition: 'width var(--dur-drawer) var(--ease)',
      }}>
        {collapsed ? (
          <button aria-label="展开控制面板" title="展开控制面板" onClick={onToggleCollapse}
            style={{ width: 32, height: 32, display: 'grid', placeItems: 'center', border: 0, background: 'transparent', color: 'var(--ink)', cursor: 'pointer' }}>
            <PanelLeftOpen size={20} strokeWidth={1.75} />
          </button>
        ) : renderBody(true)}
      </aside>
      {/* Mobile top bar + drawer */}
      <div style={{ position: 'fixed', top: 12, left: 12, right: 12, height: 52, zIndex: 40, alignItems: 'center', gap: 12, padding: '0 14px' }} className="panel index-mobile">
        <span className="display" style={{ fontWeight: 700, fontSize: 'var(--fs-15)' }}>{content.brand}</span>
        <span style={{ flex: 1, fontSize: 'var(--fs-13)', color: 'var(--ink-soft)' }}>{content.boards.find(b => b.id === activeBoard)?.name}</span>
        <button onClick={() => setDrawer(true)} aria-label="画板列表" style={{ border: 0, background: 'transparent', display: 'flex' }}><PanelLeft size={20} strokeWidth={1.75} /></button>
      </div>
      {drawer && (
        <>
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(16,35,30,.5)', zIndex: 60 }} onClick={() => setDrawer(false)} />
          <aside className="panel" role="dialog" aria-label="索引卡" style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 70, maxHeight: '62dvh', overflow: 'auto', borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
              <span style={{ width: 36, height: 4, borderRadius: 'var(--r-paper)', background: 'rgba(16,35,30,.25)' }} />
              <button onClick={() => setDrawer(false)} aria-label="关闭"><X size={20} strokeWidth={1.75} /></button>
            </div>
            {renderBody(false, true)}
          </aside>
        </>
      )}
      {showHelp && <ShortcutsHelp onClose={() => setShowHelp(false)} />}
    </>
  )
}

export function ZoomControls({ zoom, onZoom, onFit }: { zoom: number; onZoom: (f: number) => void; onFit: () => void }) {
  const btn = { width: 40, height: 40, display: 'grid', placeItems: 'center', border: 0, background: 'transparent', color: 'var(--ink)' } as const
  return (
    <div className="panel" style={{ position: 'fixed', bottom: 16, right: 16, zIndex: 40, display: 'flex', alignItems: 'center', padding: 4, gap: 2 }}>
      <button style={btn} onClick={() => onZoom(1 / 1.25)} aria-label="缩小"><Minus size={18} strokeWidth={1.75} /></button>
      <button className="mono" onClick={onFit} style={{ border: 0, background: 'transparent', minWidth: 54, fontSize: 'var(--fs-13)', height: 40 }} title="回到 100%">{zoom}%</button>
      <button style={btn} onClick={() => onZoom(1.25)} aria-label="放大"><Plus size={18} strokeWidth={1.75} /></button>
      <button style={btn} onClick={onFit} aria-label="适配全部"><Maximize size={18} strokeWidth={1.75} /></button>
    </div>
  )
}

/** 顶部临时操作提示：轻量半透明胶囊，主动作 + 次级说明两层。
    和常驻纸片面板区分开——它是一次性提示，操作后由画布淡出。 */
export function HintPill({ visible, mobile }: { visible: boolean; mobile: boolean }) {
  return (
    <div aria-hidden={!visible} style={{
      position: 'fixed', top: mobile ? 72 : 16, left: '50%',
      transform: `translateX(-50%) translateY(${visible ? 0 : -6}px)`,
      zIndex: 35, display: 'flex', alignItems: 'center', gap: 9,
      padding: '7px 13px', borderRadius: 999, pointerEvents: 'none',
      background: 'rgba(16,35,30,.66)', border: '1px solid rgba(255,248,232,.14)',
      backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)',
      boxShadow: '0 4px 14px rgba(10,20,16,.18)',
      opacity: visible ? 1 : 0, transition: 'opacity 400ms ease, transform 400ms ease',
    }}>
      <MousePointer2 size={14} strokeWidth={1.75} style={{ color: 'var(--marigold)', flex: '0 0 auto' }} />
      <span style={{ fontSize: 'var(--fs-13)', fontWeight: 600, color: '#FFF8E8', whiteSpace: 'nowrap' }}>
        {mobile ? '拖动平移' : '拖动桌面平移'}
      </span>
      <span style={{ width: 1, height: 12, background: 'rgba(255,248,232,.28)', flex: '0 0 auto' }} />
      <span style={{ fontSize: 'var(--fs-12)', color: 'rgba(255,248,232,.66)', whiteSpace: 'nowrap' }}>
        {mobile ? '双指缩放' : '滚轮缩放 · 什么都能拖'}
      </span>
    </div>
  )
}

/* --- Mat theme picker: swaps the canvas backdrop. Self-contained — reads and
       persists to localStorage, applies a .mat-* class on <html>. --- */
const MATS = [
  { id: 'mat-green', label: '绿垫', color: '#0A5C4B' },
  { id: 'mat-indigo', label: '靛蓝', color: '#1E3A5F' },
  { id: 'mat-char', label: '炭黑', color: '#232824' },
  { id: 'mat-clay', label: '暖褐', color: '#6B4426' },
  { id: 'mat-paper', label: '纸白', color: '#F2EDE0' },
]
const MAT_KEY = 'huaban_mat'
const MAT_CUSTOM_KEY = 'huaban_mat_custom'

/** 由任意底色派生出暗角、网点与画布文字色：亮底用墨字，暗底用纸字。 */
function applyCustomMat(hex: string) {
  const el = document.documentElement
  MATS.forEach(m => el.classList.remove(m.id))
  const n = parseInt(hex.slice(1), 16)
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  const mix = (t: number, ratio: number) => Math.round(t * (1 - ratio) + (lum > .5 ? 0 : 255) * ratio)
  const css = (rr: number, gg: number, bb: number) => `#${[rr, gg, bb].map(v => v.toString(16).padStart(2, '0')).join('')}`
  el.style.setProperty('--mat', hex)
  el.style.setProperty('--mat-deep', css(mix(r, .18), mix(g, .18), mix(b, .18)))
  el.style.setProperty('--dot-minor', css(mix(r, .28), mix(g, .28), mix(b, .28)))
  el.style.setProperty('--dot-major', css(mix(r, .55), mix(g, .55), mix(b, .55)))
  el.style.setProperty('--canvas-ink', lum > .5 ? '#10231E' : '#FFF8E8')
  try { localStorage.setItem(MAT_KEY, 'mat-custom'); localStorage.setItem(MAT_CUSTOM_KEY, hex) } catch { /* private mode */ }
  window.dispatchEvent(new Event('huaban:mat'))
}

export function applyMat(id: string) {
  const el = document.documentElement
  MATS.forEach(m => el.classList.remove(m.id))
  // 清掉自定义色留下的内联变量，否则会盖住预设 class。
  ;['--mat', '--mat-deep', '--dot-minor', '--dot-major', '--canvas-ink'].forEach(v => el.style.removeProperty(v))
  if (MATS.some(m => m.id === id)) el.classList.add(id)
  try { localStorage.setItem(MAT_KEY, id) } catch { /* private mode */ }
  // Minimap reads CSS vars; tell it to repaint on theme change.
  window.dispatchEvent(new Event('huaban:mat'))
}

export function MatPicker({ value, onChange }: { value?: string; onChange?: (mat: string) => void }) {
  const [current, setCurrent] = useState(() => {
    if (value) return value
    try { return localStorage.getItem(MAT_KEY) || 'mat-green' } catch { return 'mat-green' }
  })
  const [custom, setCustom] = useState(() => {
    const v = value && value.startsWith('#') ? value : null
    if (v) return v
    try { return localStorage.getItem(MAT_CUSTOM_KEY) || '#7A5C8F' } catch { return '#7A5C8F' }
  })
  useEffect(() => {
    // 画板自带的配色优先；没有才用本机上次选的。
    const v = value || current
    if (v === 'mat-custom' || v.startsWith('#')) applyCustomMat(v.startsWith('#') ? v : custom)
    else applyMat(v)
    // 仅在挂载 / 切换画板时应用，后续切换由点击处理函数负责。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
  return (
      <div style={{ borderTop: '1px solid rgba(16,35,30,.12)', marginTop: 13, paddingTop: 13 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        <span style={{ fontSize: 'var(--fs-14)', fontWeight: 700, letterSpacing: '-.01em' }}>底板颜色</span>
        {current === 'mat-custom' && <span className="mono" style={{ fontSize: 'var(--fs-11)', color: 'var(--ink-soft)' }}>{custom.toUpperCase()}</span>}
      </div>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        {MATS.map(m => (
          <button key={m.id} title={m.label} aria-label={`底板颜色 ${m.label}`} aria-pressed={current === m.id}
            onClick={() => { applyMat(m.id); setCurrent(m.id); onChange?.(m.id) }}
            style={{
              width: 26, height: 26, borderRadius: '50%', background: m.color, cursor: 'pointer',
              border: m.id === 'mat-paper' ? '1px solid rgba(16,35,30,.25)' : 'none',
              outline: current === m.id ? '2px solid var(--vermilion)' : '1px solid rgba(16,35,30,.15)',
              outlineOffset: 2,
            }} />
        ))}
        {/* 自选色：色轮图标 + 原生取色器，选中态沿用朱红描边。 */}
        <label title="自选底板颜色" aria-label="自选底板颜色" aria-pressed={current === 'mat-custom'}
          style={{
            width: 26, height: 26, borderRadius: '50%', cursor: 'pointer', position: 'relative',
            display: 'grid', placeItems: 'center', background: current === 'mat-custom' ? custom : 'var(--paper)',
            outline: current === 'mat-custom' ? '2px solid var(--vermilion)' : '1px solid rgba(16,35,30,.15)',
            outlineOffset: 2, color: current === 'mat-custom' ? '#FFF8E8' : 'var(--ink)',
          }}>
          {current === 'mat-custom'
            ? <Palette size={14} strokeWidth={1.75} />
            : <Plus size={15} strokeWidth={1.75} />}
          <input type="color" value={custom} aria-label="自定义底板颜色"
            onChange={e => { setCustom(e.target.value); applyCustomMat(e.target.value); setCurrent('mat-custom'); onChange?.(e.target.value) }}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }} />
        </label>
      </div>
    </div>
  )
}

/* Category editor: every category can be added, renamed, recolored,
   reordered and deleted. Deleting reassigns its pieces to the first
   surviving category so no material is orphaned. */
function TagEditor({ tags, pieces, onChange, onClose }: {
  tags: TagDef[]
  pieces: Piece[]
  onChange: (tags: TagDef[]) => void
  onClose: () => void
}) {
  const update = (next: TagDef[]) => onChange(next)
  const rename = (id: string, label: string) => update(tags.map(t => t.id === id ? { ...t, label } : t))
  const recolor = (id: string, color: string) => update(tags.map(t => t.id === id ? { ...t, color } : t))
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir
    if (j < 0 || j >= tags.length) return
    const next = [...tags]
    ;[next[i], next[j]] = [next[j], next[i]]
    update(next)
  }
  const add = () => {
    const seq = tags.length + 1
    const palette = ['#C9A0FF', '#7CCDB5', '#F2A65A', '#9DC3FF', '#E38CA8']
    const next: TagDef = {
      id: `t-${Date.now().toString(36)}`,
      name: `custom-${Date.now().toString(36)}` as TagName,
      label: `新分类 ${seq}`,
      color: palette[(tags.length - 5 + palette.length) % palette.length],
    }
    update([...tags, next])
  }
  const remove = (id: string) => {
    if (tags.length <= 1) return
    const gone = tags.find(t => t.id === id)
    const target = tags.find(t => t.id !== id)
    if (!gone || !target) return
    pieces.forEach(p => { if (p.tag === gone.name) p.tag = target.name })
    update(tags.filter(t => t.id !== id))
  }
  return (
    <div style={{ border: '1px solid rgba(16,35,30,.14)', borderRadius: 'var(--r-btn)', padding: 8, marginTop: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
        <span style={{ fontSize: 'var(--fs-12)', fontWeight: 600 }}>编辑分类</span>
        <button onClick={onClose} aria-label="关闭分类编辑" className="btn btn-ghost btn-sm" style={{ height: 22, padding: '0 4px' }}><X size={14} strokeWidth={1.75} /></button>
      </div>
      <div style={{ fontSize: 'var(--fs-11)', color: 'var(--ink-soft)', marginBottom: 8 }}>改名 · 换色 · 排序 · 增删</div>
      {tags.map((t, i) => (
        <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 5 }}>
          <input type="color" value={t.color} onChange={e => recolor(t.id, e.target.value)} title="分类颜色"
            style={{ width: 26, height: 26, padding: 0, border: 0, background: 'transparent', cursor: 'pointer' }} />
          <input value={t.label} onChange={e => rename(t.id, e.target.value)} aria-label="分类名称" className="field-compact"
            style={{ flex: 1 }} />
          <button onClick={() => move(i, -1)} disabled={i === 0} title="上移" className="btn btn-ghost btn-sm" style={{ height: 26, width: 24, padding: 0 }}><ArrowUp size={14} strokeWidth={1.75} /></button>
          <button onClick={() => move(i, 1)} disabled={i === tags.length - 1} title="下移" className="btn btn-ghost btn-sm" style={{ height: 26, width: 24, padding: 0 }}><ArrowDown size={14} strokeWidth={1.75} /></button>
          <button onClick={() => remove(t.id)} disabled={tags.length <= 1} title="删除分类（素材并入首项）" className="btn btn-ghost btn-sm" style={{ height: 26, width: 24, padding: 0, color: 'var(--vermilion)' }}><X size={14} strokeWidth={1.75} /></button>
        </div>
      ))}
      <button onClick={add} className="btn btn-secondary btn-sm" style={{ width: '100%', justifyContent: 'center', gap: 5, marginTop: 3 }}>
        <Plus size={14} strokeWidth={1.75} aria-hidden="true" />新增分类
      </button>
    </div>
  )
}
