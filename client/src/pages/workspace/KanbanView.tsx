import React from 'react'
import type { BoardStatusValue, BoardSummary } from '../../api'
import { useAsk, Select } from '../../components/ui'
import { Check, Lightbulb, Plus, Share2, Trash2 } from '../../components/icons'

/** 状态视角：同三色票在泳道里移动，落列即改画板状态。 */
export type BoardStatus = BoardStatusValue

const LANES: { status: BoardStatus; title: string; fill: string; icon: typeof Lightbulb }[] = [
  { status: 'draft', title: '草稿', fill: 'var(--butter)', icon: Lightbulb },
  { status: 'review', title: '验证', fill: 'var(--sky)', icon: Share2 },
  { status: 'final', title: '定稿', fill: 'var(--pink)', icon: Check },
]

export function KanbanView({ boards, onChangeStatus, onDelete }: {
  boards: BoardSummary[]
  onChangeStatus: (board: BoardSummary, status: BoardStatus) => void
  onDelete: (board: BoardSummary) => void
}) {
  const ask = useAsk()
  const [drop, setDrop] = React.useState<BoardStatus | null>(null)
  const [dragId, setDragId] = React.useState<string | null>(null)
  const [mobileLane, setMobileLane] = React.useState<BoardStatus>('draft')

  const confirmDelete = (b: BoardSummary) => {
    void ask({
      title: '删除这块画板？',
      eyebrow: '删除画板',
      tone: 'danger',
      message: <>「{b.title || '未命名画板'}」及其中的素材会被永久删除，访客分享链接也会失效。此操作无法撤销。</>,
      confirmText: '删除画板',
    }).then(ok => { if (ok) onDelete(b) })
  }

  return (
    <>
      <div className="planner-head">
        <div>
          <h1 className="planner-title">状态看板</h1>
          <p className="planner-sub">把卡拖过泳道，或用卡片上的状态框切换——落列即改画板状态。 · 共 {boards.length} 块</p>
        </div>
        <div className="head-actions">
          <a href="/?new=1" className="btn btn-ink"><Plus size={15} strokeWidth={2} />新建画板</a>
        </div>
      </div>

      <div className="board-mobile-tabs" role="group" aria-label="选状态列">
        {LANES.map(l => <button key={l.status} className={`btn ${mobileLane === l.status ? 'btn-ink' : ''}`}
          aria-pressed={mobileLane === l.status} onClick={() => setMobileLane(l.status)}>
          {l.title} ({boards.filter(b => b.status === l.status).length})
        </button>)}
      </div>

      <div className="board-lanes">
        {LANES.map(lane => {
          const list = boards.filter(b => b.status === lane.status)
          return <section key={lane.status} aria-label={`${lane.title}列`}
            className={`lane ${drop === lane.status ? 'is-drop' : ''} ${mobileLane !== lane.status ? 'board-lane-hidden-mobile' : ''}`}
            onDragOver={e => { e.preventDefault(); setDrop(lane.status) }}
            onDragLeave={() => setDrop(null)}
            onDrop={e => {
              e.preventDefault()
              setDrop(null)
              const id = e.dataTransfer.getData('text/plain') || dragId
              const board = boards.find(b => b.id === id)
              if (board && board.status !== lane.status) onChangeStatus(board, lane.status)
            }}>
            <div className="lane-head">
              <lane.icon size={15} strokeWidth={1.75} />
              <h2 className="lane-title">{lane.title}</h2>
              <span className="lane-count tabular">{list.length}</span>
              <a href="/?new=1" className="lane-head-add" aria-label="新建画板"><Plus size={15} strokeWidth={2} /></a>
            </div>
            <div className="lane-stack">
              {list.length === 0 && <p className="planner-note" style={{ margin: '4px 2px' }}>把画板拖到这里。</p>}
              {list.map(b => <article key={b.id} className={`lane-card ${dragId === b.id ? 'is-dragging' : ''}`}
                style={{ '--lane-fill': lane.fill } as React.CSSProperties} draggable
                onDragStart={e => { setDragId(b.id); e.dataTransfer.setData('text/plain', b.id); e.dataTransfer.effectAllowed = 'move' }}
                onDragEnd={() => { setDragId(null); setDrop(null) }}>
                <a href={`/?b=${b.id}`} className="ticket-title">{b.title || '未命名画板'}</a>
                <div className="ticket-meta" style={{ justifyContent: 'flex-start' }}>
                  {b.created_at ? new Date(b.created_at * 1000).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' }) : '—'}
                  {' · '}{b.piece_count ?? 0} 项素材
                </div>
                <div className="lane-card-foot">
                  <Select ariaLabel={`「${b.title}」的状态`} value={b.status}
                    onChange={v => onChangeStatus(b, v as BoardStatus)}
                    options={LANES.map(c => ({ value: c.status, label: c.title }))} />
                </div>
                <button className="lane-card-delete" aria-label={`删除「${b.title}」`} title="删除画板"
                  onClick={e => { e.stopPropagation(); confirmDelete(b) }}><Trash2 size={14} strokeWidth={1.75} /></button>
              </article>)}
              <a href="/?new=1" className="lane-add"><Plus size={14} strokeWidth={2} />新建画板</a>
            </div>
          </section>
        })}
      </div>
    </>
  )
}
