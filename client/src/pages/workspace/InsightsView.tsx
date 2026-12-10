import React from 'react'
import type { InsightsData } from '../../api'
import { ArrowUpRight, MessageSquare, Share2 } from '../../components/icons'

/** 结果视角：访客在分享页留下的反馈。指标与明细统一走墨色系。 */
export function InsightsView({ data, loading }: { data: InsightsData | null; loading: boolean }) {
  if (loading || data === null) return <p className="planner-note" style={{ marginTop: 20 }}>正在汇总反馈与分享…</p>

  const { summary } = data
  const metrics = [
    { label: '反馈', value: summary.feedback, icon: MessageSquare },
    { label: '分享', value: summary.shares, icon: Share2 },
  ]
  const ranked = [...data.boards].sort((a, b) => b.feedback_count - a.feedback_count)

  // 开局热力：本月每周几各开了几块画板（真实 created_at 分布）。
  const WEEKDAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
  const grid = React.useMemo(() => {
    const now = new Date()
    const offset = (new Date(now.getFullYear(), now.getMonth(), 1).getDay() + 6) % 7
    const g: number[][] = Array.from({ length: 5 }, () => Array(7).fill(0))
    for (const b of data.boards) {
      if (!b.created_at) continue
      const d = new Date(b.created_at * 1000)
      if (d.getFullYear() !== now.getFullYear() || d.getMonth() !== now.getMonth()) continue
      const idx = (d.getDate() - 1) + offset
      g[Math.min(4, Math.floor(idx / 7))][idx % 7]++
    }
    return g
  }, [data.boards])
  const max = Math.max(1, ...grid.flat())
  let hot: { week: number; day: string; v: number } | null = null
  grid.forEach((row, wi) => row.forEach((v, di) => { if (v > (hot?.v ?? 0)) hot = { week: wi + 1, day: WEEKDAYS[di], v } }))

  return (
    <>
      <div className="planner-head">
        <div>
          <h1 className="planner-title">结果洞察</h1>
          <p className="planner-sub">分享出去的方向收到什么回应 · {summary.boards} 块画板 · {summary.shares} 次分享</p>
        </div>
      </div>

      {/* 轻量指标行：数字是主角，去掉大色块 */}
      <div className="insight-metric-row">
        {metrics.map((m, i) => <React.Fragment key={m.label}>
          {i > 0 && <span className="insight-metric-sep" />}
          <div className="insight-metric-item">
            <m.icon size={16} strokeWidth={1.75} />
            <span className="insight-metric-label">{m.label}</span>
            <strong className="insight-metric-num tabular">{m.value}</strong>
          </div>
        </React.Fragment>)}
      </div>

      <div className="insights-lower">
        <section className="planner-panel">
          <div className="insight-panel-head">
            <h2 className="strip-title">开局热力</h2>
            <span className="insight-panel-meta">本月</span>
          </div>
          <p className="strip-desc">每周各天新开的画板数——看看你习惯在哪天摊参考。</p>
          <div className="heatmap" role="table" aria-label="画板创建热力">
            <span />
            {WEEKDAYS.map(w => <span key={w} className="heat-rowlabel" style={{ textAlign: 'center', padding: 0 }}>{w}</span>)}
            {grid.map((row, wi) => <React.Fragment key={wi}>
              <span className="heat-rowlabel">W{wi + 1}</span>
              {row.map((v, di) => <span key={di} className={`heat tabular ${v === 0 ? 'empty' : ''}`}
                style={v > 0
                  ? { background: `rgba(10,92,75,${(0.18 + 0.72 * (v / max)).toFixed(2)})`, color: '#FFF8E8', ...(v === max ? { boxShadow: 'inset 0 0 0 2px var(--ink)' } : {}) }
                  : undefined}>{v > 0 ? v : ''}</span>)}
            </React.Fragment>)}
          </div>
          <div className="heat-key">低 {Array.from({ length: 5 }, (_, i) =>
            <i key={i} style={{ background: `rgba(10,92,75,${(0.15 + 0.75 * (i / 4)).toFixed(2)})` }} />)} 高</div>
          {hot !== null && (hot as { week: number; day: string; v: number }).v > 0 && <p className="insight-panel-note">
            第 {(hot as { week: number; day: string; v: number }).week} 周 · {(hot as { week: number; day: string; v: number }).day} 开局最多 · {(hot as { week: number; day: string; v: number }).v} 块画板
          </p>}
        </section>

        <section className="planner-panel">
          <div className="insight-panel-head">
            <h2 className="strip-title">画板表现</h2>
            <span className="insight-panel-meta">{ranked.length} 块</span>
          </div>
          <p className="strip-desc">按访客反馈数排序。</p>
          {ranked.length === 0
            ? <p className="planner-note" style={{ marginTop: 12 }}>还没有画板数据。</p>
            : <div style={{ marginTop: 6 }}>
                {ranked.slice(0, 8).map((b, i) => <a key={b.id} href={`/?b=${b.id}`} className="rank-item">
                  <span className="rank-num">{String(i + 1).padStart(2, '0')}</span>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="rank-title">{b.title || '未命名画板'}</div>
                    <div className="rank-meta">{b.feedback_count} 条反馈</div>
                  </div>
                  <strong className="rank-score tabular">{b.feedback_count}</strong>
                  <ArrowUpRight size={15} strokeWidth={1.75} className="rank-go" />
                </a>)}
              </div>}
        </section>
      </div>

      {/* 访客反馈：分享链接收到的原话，本账号在这里逐条看。
          API 一直返回 feedback，之前只统计数量没渲染内容。 */}
      <section className="planner-panel" style={{ marginTop: 14 }}>
        <div className="insight-panel-head">
          <h2 className="strip-title">访客留言</h2>
          <span className="insight-panel-meta">{data.feedback.length} 条</span>
        </div>
        <p className="strip-desc">别人打开分享画板后留下的意见，按时间从新到旧。</p>
        {data.feedback.length === 0
          ? <p className="planner-note" style={{ marginTop: 12 }}>还没有人留言。把画板分享出去，访客点素材就能留意见。</p>
          : <div className="feedback-list">
              {data.feedback.map(f => <article key={f.id} className="feedback-item">
                <div className="feedback-top">
                  <strong>{f.nickname || '访客'}</strong>
                  <span>在「{f.board_title || '未命名画板'}」留言</span>
                  <time>{new Date(f.created_at * 1000).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</time>
                </div>
                <p className="feedback-body">{f.content}</p>
              </article>)}
            </div>}
      </section>
    </>
  )
}
