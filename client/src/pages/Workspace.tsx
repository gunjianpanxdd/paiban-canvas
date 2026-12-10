import React, { useEffect, useState } from 'react'
import { ApiError, boardsApi, workspaceApi, type BoardSummary, type InsightsData, type MediaCategory, type MediaItem } from '../api'
import { useAuth } from '../auth'
import { useToast } from '../components/ui'
import { PlannerShell, type PlannerNavId } from '../components/PlannerShell'
import { navigate } from '../router'
import { CalendarView } from './workspace/CalendarView'
import { KanbanView, type BoardStatus } from './workspace/KanbanView'
import { MediaView } from './workspace/MediaView'
import { InsightsView } from './workspace/InsightsView'

export type WorkspaceView = Exclude<PlannerNavId, 'account'>

const STATUS_LABEL: Record<BoardStatus, string> = { draft: '草稿', review: '验证', final: '定稿' }

/** 工作台 = 同一批画板的四个视角（时间 / 状态 / 素材 / 结果）。 */
export function WorkspacePage({ view }: { view: WorkspaceView }) {
  const { user, loading } = useAuth()
  const { push } = useToast()
  const [boards, setBoards] = useState<BoardSummary[]>([])
  const [media, setMedia] = useState<MediaItem[] | null>(null)
  const [categories, setCategories] = useState<MediaCategory[]>([])
  const [insights, setInsights] = useState<InsightsData | null>(null)

  useEffect(() => {
    if (loading || !user) return
    let alive = true
    setMedia(null)
    setInsights(null)
    boardsApi.list().then(r => { if (alive) setBoards(r.boards) }).catch(() => {})
    if (view === 'media' || view === 'calendar') {
      workspaceApi.media().then(r => {
        if (!alive) return
        setMedia(r.media)
        setCategories(r.categories)
      }).catch(() => { if (alive) setMedia([]) })
    }
    if (view === 'insights') {
      workspaceApi.insights().then(r => { if (alive) setInsights(r) }).catch(() => { if (alive) setInsights(null) })
    }
    return () => { alive = false }
  }, [loading, user, view])

  // Redirect in an effect, never during render — calling navigate() while
  // rendering re-enters the path store and pollutes returnTo with /auth itself.
  useEffect(() => {
    if (!loading && !user) {
      const from = ({ calendar: '/calendar', board: '/board', media: '/media', insights: '/insights' } as const)[view]
      navigate(`/auth?returnTo=${encodeURIComponent(from)}`, true)
    }
  }, [loading, user, view])

  if (loading) return <div className="planner-shell" style={{ display: 'grid', placeItems: 'center', color: 'var(--ink-muted)' }}>摊开参考，定下方向…</div>
  if (!user) return null

  const changeStatus = async (board: BoardSummary, status: BoardStatus) => {
    try {
      const r = await boardsApi.setStatus(board.id, status, board.version)
      setBoards(prev => prev.map(b => b.id === board.id ? { ...b, ...r.board } : b))
      push(`「${board.title}」已移到「${STATUS_LABEL[status]}」`)
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        push('画板已在别处修改，请刷新后再试', 'error')
        boardsApi.list().then(r => setBoards(r.boards)).catch(() => {})
      } else push('状态更新失败', 'error')
    }
  }

  const deleteBoard = async (board: BoardSummary) => {
    try {
      await boardsApi.remove(board.id)
      setBoards(prev => prev.filter(b => b.id !== board.id))
      push(`「${board.title}」已删除`)
    } catch (e) {
      push(e instanceof ApiError ? e.message : '删除失败，请重试', 'error')
    }
  }

  return (
    <PlannerShell active={view}>
      {view === 'calendar' && <CalendarView boards={boards} media={media || []} />}
      {view === 'board' && <KanbanView boards={boards} onChangeStatus={changeStatus} onDelete={deleteBoard} />}
      {view === 'media' && <MediaView media={media} categories={categories} loading={media === null}
        onChanged={() => workspaceApi.media().then(r => { setMedia(r.media); setCategories(r.categories) }).catch(() => {})} />}
      {view === 'insights' && <InsightsView data={insights} loading={insights === null} />}
    </PlannerShell>
  )
}
