import React, { useMemo, useState } from 'react'
import type { BoardSummary, MediaItem } from '../../api'
import { ArrowUpRight, CalendarDays, ChevronDown, ImageOff, Plus } from '../../components/icons'
import { RecentBoardDoodle } from '../../components/RecentBoardDoodle'
import { OpenBoardDoodle } from '../../components/OpenBoardDoodle'

/** 时间视角：画板开局那天落进印刷周期网格（Week × 周一到周日）。 */
const STATUS: Record<string, { label: string; fill: string; dot: string }> = {
  draft: { label: '草稿', fill: 'var(--butter)', dot: 'var(--ink)' },
  review: { label: '验证', fill: 'var(--sky)', dot: 'var(--ink)' },
  final: { label: '定稿', fill: 'var(--pink)', dot: 'var(--ink)' },
}
const WEEKDAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']

/** boardId → 它引用的第一张图。参考里每张有图的票都带照片条，这里同样。 */
function coverMapOf(media: MediaItem[]): Map<string, string> {
  const map = new Map<string, string>()
  for (const m of media) for (const u of m.uses) if (m.src && !map.has(u.boardId)) map.set(u.boardId, m.src)
  return map
}

function fmtDate(ts?: number): string {
  return ts ? new Date(ts * 1000).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' }) : '—'
}

function BoardTicket({ board, cover }: { board: BoardSummary; cover?: string | null }) {
  const s = STATUS[board.status] || STATUS.draft
  return <a href={`/?b=${board.id}`} className="ticket-card" style={{ background: s.fill }} title={`打开画板：${board.title}`}>
    {cover
      ? <img src={cover} alt="" className="ticket-thumb" loading="lazy" />
      : null}
    <span className="ticket-copy">
      <span className="ticket-title">{board.title || '未命名画板'}</span>
      <span className="ticket-meta">
        <span>{fmtDate(board.created_at)} · {board.piece_count ?? 0} 素材</span>
        <span className="status-chip"><i style={{ background: s.dot }} />{s.label}</span>
      </span>
    </span>
  </a>
}

/** 参考粉色带右下的玫瑰线稿装饰（demo .feature-loop 的 path 原样转录）。 */
function RoseLoop() {
  return <svg className="feature-loop" aria-hidden="true" viewBox="0 0 200 130" fill="none">
    <path d="M1 131c40-56 74-24 54-2C21 166 30 44 77 57c40 14-35 76-22 34 16-53 97-65 89-22-6 27-62 31-44-2 21-37 71-51 106-46" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
  </svg>
}

export function CalendarView({ boards, media }: { boards: BoardSummary[]; media: MediaItem[] }) {
  const [mode, setMode] = useState<'month' | 'week'>('month')
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const coverMap = useMemo(() => coverMapOf(media), [media])
  const latest = boards[0] || null
  const latestCover = latest ? coverMap.get(latest.id) || null : null

  // 按创建日期排进本月 Week 1–5 × 周一到周日。没有日期的画板落在第 1 周周一。
  const cells = useMemo(() => {
    const now = new Date()
    const first = new Date(now.getFullYear(), now.getMonth(), 1)
    const offset = (first.getDay() + 6) % 7 // 周一=0
    const grid: (BoardSummary[] | null)[][] = Array.from({ length: 5 }, () => Array(7).fill(null))
    for (const b of boards) {
      const d = b.created_at ? new Date(b.created_at * 1000) : first
      if (d.getFullYear() !== now.getFullYear() || d.getMonth() !== now.getMonth()) continue
      const dayIndex = (d.getDate() - 1) + offset
      const row = Math.floor(dayIndex / 7)
      const col = dayIndex % 7
      if (row < 5) (grid[row][col] ||= []).push(b)
    }
    return grid
  }, [boards])

  // 周视图只看今天所在的那一行。
  const currentWeek = useMemo(() => {
    const now = new Date()
    const offset = (new Date(now.getFullYear(), now.getMonth(), 1).getDay() + 6) % 7
    return Math.min(4, Math.floor(((now.getDate() - 1) + offset) / 7))
  }, [])
  const rows = mode === 'month' ? cells : [cells[currentWeek]]

  const exportCsv = () => {
    const head = '画板,状态,创建日期,素材数\n'
    const rowsCsv = boards.map(b => [b.title, STATUS[b.status]?.label || b.status,
      b.created_at ? new Date(b.created_at * 1000).toLocaleDateString('zh-CN') : '', b.piece_count ?? 0]
      .map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob(['\ufeff' + head + rowsCsv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url; a.download = '拍板-画板排期.csv'; a.click()
    URL.revokeObjectURL(url)
  }

  const toggleCell = (key: string) => setExpanded(prev => {
    const next = new Set(prev)
    if (next.has(key)) next.delete(key); else next.add(key)
    return next
  })

  const latestDate = latest?.created_at ? new Date(latest.created_at * 1000) : null
  const latestWeek = latestDate
    ? Math.min(5, Math.floor(((latestDate.getDate() - 1) + ((new Date(latestDate.getFullYear(), latestDate.getMonth(), 1).getDay() + 6) % 7)) / 7) + 1)
    : null

  return (
    <>
      <div className="planner-head">
        <div>
          <h1 className="planner-title">日程日历</h1>
          <p className="planner-sub">画板开局那天落进排期本。点一张票，回到那块画板。</p>
        </div>
        <div className="head-actions">
          <button className="btn" onClick={exportCsv} disabled={boards.length === 0}>导出排期 CSV</button>
          <a href="/?new=1" className="btn btn-ink"><Plus size={15} strokeWidth={2} />新建画板</a>
        </div>
      </div>

      <section className="next-feature-band" aria-label="最近画板">
        {latestCover
          ? <img src={latestCover} alt="" className="next-feature-photo" />
          : <div className="next-feature-photo-fallback"><ImageOff size={26} strokeWidth={1.75} /></div>}
        <div className="next-feature-copy">
          <div className="feature-heading">
            <RecentBoardDoodle />
            <h2 className="feature-title">{latest ? latest.title : '还没有画板'}</h2>
          </div>
          <div className="feature-detail">
            <div className="feature-time">
              {latestDate && <span className="feature-date"><CalendarDays size={15} strokeWidth={1.75} /> {latestDate.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' })}{latestWeek ? ` · 第 ${latestWeek} 周` : ''}</span>}
              <span>{latest ? `${latest.piece_count ?? 0} 项素材` : '去画布摊开第一块参考'}</span>
            </div>
            {latest?.direction && <div className="feature-desc">{latest.direction}</div>}
          </div>
        </div>
        {latest && <a href={`/?b=${latest.id}`} className="feature-action" aria-label="打开画板">
          <OpenBoardDoodle />
          <span className="feature-action-text">打开画板<ArrowUpRight size={13} strokeWidth={2.2} /></span>
        </a>}
        <RoseLoop />
      </section>

      <div className="cal-sub">
        <div className="cal-sub-name">
          <span className="cal-sub-icon"><CalendarDays size={17} strokeWidth={1.75} /></span>
          <div>
            <div className="cal-sub-title">全部画板</div>
            <div className="cal-sub-count">本月 {boards.length} 块进入排期</div>
          </div>
        </div>
        <div className="view-toggle" role="group" aria-label="视图切换">
          <button aria-pressed={mode === 'month'} onClick={() => setMode('month')}>月</button>
          <button aria-pressed={mode === 'week'} onClick={() => setMode('week')}>周</button>
        </div>
      </div>

      <div className="desktop-cal-only cal-frame">
        <div className="cal-grid-row">
          <div className="cal-head-cell">周</div>
          {WEEKDAYS.map(w => <div key={w} className="cal-head-cell">{w}</div>)}
        </div>
        {rows.map((row, ri) => {
          const weekNo = mode === 'month' ? ri + 1 : currentWeek + 1
          return <div className="cal-grid-row" key={`${mode}-${weekNo}`}>
            <div className="cal-week-label"><span className="wk">WEEK</span><span className="n tabular">{String(weekNo).padStart(2, '0')}</span></div>
            {row.map((list, ci) => {
              const key = `${weekNo}-${ci}`
              const shown = expanded.has(key) ? (list || []) : (list || []).slice(0, 2)
              return <div key={ci} className="cal-day-cell">
                {shown.map(b => <BoardTicket key={b.id} board={b} cover={coverMap.get(b.id)} />)}
                {(list?.length || 0) > 2 && !expanded.has(key) &&
                  <button className="cell-more" onClick={() => toggleCell(key)}>+{list!.length - 2} 更多</button>}
                {(list?.length || 0) > 2 && expanded.has(key) &&
                  <button className="cell-more" onClick={() => toggleCell(key)}><ChevronDown size={12} style={{ transform: 'rotate(180deg)' }} /> 收起</button>}
              </div>
            })}
          </div>
        })}
      </div>

      <div className="mobile-agenda">
        {boards.length === 0
          ? <p className="planner-note" style={{ padding: '12px 0' }}>这个月还没有画板。</p>
          : boards.map(b => <div key={b.id} style={{ borderBottom: '1px solid var(--rule)', padding: '10px 0' }}>
              <div className="ticket-meta" style={{ marginBottom: 6 }}>
                <span>{fmtDate(b.created_at)} · {WEEKDAYS[(new Date((b.created_at || 0) * 1000).getDay() + 6) % 7]}</span>
                <span className="status-chip"><i style={{ background: 'var(--ink)' }} />{STATUS[b.status]?.label || b.status}</span>
              </div>
              <BoardTicket board={b} cover={coverMap.get(b.id)} />
            </div>)}
      </div>
    </>
  )
}
