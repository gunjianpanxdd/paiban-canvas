import React, { useEffect, useState } from 'react'
import { adminApi, type User } from '../api'
import { useAuth } from '../auth'
import { Button, Drawer, Input, Modal, Panel, useAsk, useToast } from '../components/ui'
import { Ban, Crown, Download, MessageSquare, MoreHorizontal, ShieldCheck, SlidersHorizontal, Users, type AppIcon } from '../components/icons'
import { navigate } from '../router'

type View = 'overview' | 'users' | 'boards' | 'feedback' | 'settings'

/* Raw DB values -> Chinese chip labels, one mapping per column kind. */
const PLAN_LABEL: Record<string, { text: string; cls: string }> = {
  free: { text: '免费', cls: 'status-neutral' },
  pro: { text: 'Pro', cls: 'status-pro' },
}
const USER_STATUS: Record<string, { text: string; cls: string }> = {
  active: { text: '正常', cls: 'status-ok' },
  banned: { text: '已封禁', cls: 'status-bad' },
}
const BOARD_STATUS: Record<string, { text: string; cls: string }> = {
  draft: { text: '草稿', cls: 'status-neutral' },
  review: { text: '验证', cls: 'status-info' },
  final: { text: '定稿', cls: 'status-ok' },
}
function StatusChip({ map, value }: { map: Record<string, { text: string; cls: string }>; value: string }) {
  const s = map[value] || { text: value, cls: 'status-neutral' }
  return <span className={`status-chip ${s.cls}`}>{s.text}</span>
}

export function AdminPage() {
  const { user, loading } = useAuth()
  const { push } = useToast()
  const ask = useAsk()
  const [view, setView] = useState<View>('overview')
  const [stats, setStats] = useState({ users: 0, boards: 0, shares: 0, invites: 0 })
  const [users, setUsers] = useState<any[]>([])
  const [boards, setBoards] = useState<any[]>([])
  const [feedback, setFeedback] = useState<any[]>([])
  const [q, setQ] = useState('')
  const [detail, setDetail] = useState<User | null>(null)
  const [auditLogs, setAuditLogs] = useState<any[] | null>(null)

  const load = () => {
    adminApi.stats().then(setStats).catch(() => {})
    adminApi.users(q).then(r => setUsers(r.users)).catch(() => {})
    adminApi.boards().then(r => setBoards(r.boards)).catch(() => {})
    adminApi.feedback().then(r => setFeedback(r.feedback)).catch(() => {})
  }
  useEffect(() => { if (!loading && user?.is_admin) load() }, [loading, user, q])

  if (loading) return null
  if (!user?.is_admin) {
    return <div className="app-shell" style={{ display: 'grid', placeItems: 'center' }}><div className="panel">无权限访问（403）</div></div>
  }

  const patch = async (id: string, body: Record<string, unknown>) => {
    try { const r = await adminApi.patchUser(id, body as any); setDetail(r.user); load(); push('已更新') }
    catch { push('操作失败', 'error') }
  }

  const nav: { id: View; label: string; icon: AppIcon }[] = [
    { id: 'overview', label: '总览', icon: ShieldCheck },
    { id: 'users', label: '用户', icon: Users },
    { id: 'boards', label: '画板', icon: SlidersHorizontal },
    { id: 'feedback', label: '用户反馈', icon: MessageSquare },
    { id: 'settings', label: '设置', icon: MoreHorizontal },
  ]

  return (
    <div className="app-shell">
      <div className="app-topbar">
        <button className="btn btn-ghost btn-sm" onClick={() => navigate('/')}>← 回到画板</button>
        <span className="app-title">管理后台</span>
        <span className="mono" style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--ink-soft)' }}>{user.email}</span>
      </div>
      <div className="app-container" style={{ display: 'grid', gridTemplateColumns: '200px 1fr', gap: 24, maxWidth: 1240 }}>
        <nav className="app-nav">
          {nav.map(n => <button key={n.id} onClick={() => setView(n.id)} aria-current={view === n.id} className="nav-item"><n.icon size={18} strokeWidth={1.75} />{n.label}</button>)}
        </nav>
        <div style={{ display: 'grid', gap: 20, minWidth: 0 }}>
          {view === 'overview' && <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
              {([['用户数', stats.users], ['画板数', stats.boards], ['分享数', stats.shares], ['邀请成功', stats.invites]] as const).map(([label, value]) => (
                <div key={label} className="metric"><div className="metric-label">{label}</div><div className="metric-value">{value}</div></div>
              ))}
            </div>
            <Panel title="最近用户">
              <table className="table"><thead><tr><th>邮箱</th><th>额度</th><th>订阅</th><th>状态</th></tr></thead>
                <tbody>{users.slice(0, 8).map(u => <tr key={u.id}><td className="mono">{u.email}</td><td className="mono">{u.board_quota}</td><td><StatusChip map={PLAN_LABEL} value={u.plan} /></td><td><StatusChip map={USER_STATUS} value={u.status} /></td></tr>)}</tbody>
              </table>
            </Panel>
          </>}
          {view === 'users' && <Panel title={`用户（${users.length}）`}>
            <div style={{ marginBottom: 12, maxWidth: 320 }}><Input value={q} onChange={e => setQ(e.target.value)} placeholder="搜索邮箱" /></div>
            <div style={{ overflowX: 'auto' }}>
              <table className="table"><thead><tr><th>邮箱</th><th>板数</th><th>素材</th><th>邀请</th><th>额度</th><th>订阅</th><th>状态</th><th /></tr></thead>
                <tbody>{users.map(u => <tr key={u.id} onClick={() => setDetail(u)} style={{ cursor: 'pointer' }}>
                  <td className="mono">{u.email}</td><td className="mono">{u.board_count ?? 0}</td><td className="mono">{u.piece_count ?? 0}</td>
                  <td className="mono">{u.invite_count ?? 0}</td><td className="mono">{u.board_quota}</td><td><StatusChip map={PLAN_LABEL} value={u.plan} /></td><td><StatusChip map={USER_STATUS} value={u.status} /></td>
                  <td><MoreHorizontal size={16} strokeWidth={1.75} /></td>
                </tr>)}</tbody>
              </table>
            </div>
          </Panel>}
          {view === 'boards' && <Panel title={`画板（${boards.length}）`}>
            <div style={{ overflowX: 'auto' }}>
              <table className="table"><thead><tr><th>标题</th><th>作者</th><th>素材</th><th>状态</th><th>更新</th><th /></tr></thead>
                <tbody>{boards.map(b => <tr key={b.id}>
                  <td>{b.title}</td><td className="mono">{b.owner_email || b.owner_id}</td><td className="mono">{b.piece_count ?? 0}</td><td><StatusChip map={BOARD_STATUS} value={b.status} /></td>
                  <td className="mono">{new Date(b.updated_at * 1000).toLocaleDateString()}</td>
                  <td><Button variant="ghost" size="sm" onClick={async () => {
                    if (!await ask({
                      title: '删除画板', eyebrow: 'Delete board', tone: 'danger',
                      message: `确认删除「${b.title}」？画板里的素材与分享链接会一并移除，不能撤销。`,
                      confirmText: '删除画板',
                    })) return
                    try { await adminApi.removeBoard(b.id); load(); push('已删除') } catch { push('删除失败', 'error') }
                  }}>删除</Button></td>
                </tr>)}</tbody>
              </table>
            </div>
          </Panel>}
          {view === 'feedback' && <Panel title={`用户反馈（${feedback.length}）`}>
            {feedback.length === 0
              ? <p style={{ fontSize: 13, color: 'var(--ink-soft)', margin: 0 }}>还没有反馈。画布右下角的气泡是入口。</p>
              : <div style={{ display: 'grid', gap: 10 }}>
                  {feedback.map(f => (
                    <div key={f.id} className="paper-card" style={{ padding: 14 }}>
                      <div style={{ display: 'flex', gap: 10, alignItems: 'baseline', marginBottom: 6 }}>
                        <span className="mono" style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{f.email || '游客'}</span>
                        {f.page && <span className="mono" style={{ fontSize: 12, color: 'var(--ink-soft)' }}>· {f.page}</span>}
                        <span className="mono" style={{ fontSize: 12, color: 'var(--ink-soft)', marginLeft: 'auto' }}>{new Date(f.created_at * 1000).toLocaleString()}</span>
                      </div>
                      <div style={{ fontSize: 13, lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>{f.content}</div>
                      {f.image_url && <a href={f.image_url} target="_blank" rel="noreferrer" title="查看原图" style={{ display: 'inline-block', marginTop: 10 }}>
                        <img src={f.image_url} alt="反馈附图" style={{ width: 120, height: 88, objectFit: 'cover', borderRadius: 6, border: '1px solid var(--rule)' }} />
                      </a>}
                    </div>
                  ))}
                </div>}
          </Panel>}
          {view === 'settings' && <Panel title="系统设置">
            <p style={{ fontSize: 13, color: 'var(--ink-soft)', lineHeight: 1.8 }}>
              管理员白名单由服务端 <code className="mono">.env</code> 的 <code className="mono">ADMIN_EMAILS</code> 决定，前端不显示明文。<br />
              所有管理接口均独立校验邮箱白名单，不信任前端状态。每次额度/套餐/状态调整都会写入审计日志。
            </p>
            <Button variant="secondary" onClick={async () => {
              try { const r = await adminApi.audit(); setAuditLogs(r.entries || []) }
              catch { push('读取审计失败', 'error') }
            }}><Download size={16} strokeWidth={1.75} />查看审计日志</Button>
          </Panel>}
        </div>
      </div>
      {detail && <Drawer title="用户详情" onClose={() => setDetail(null)}>
        <div className="mono" style={{ fontSize: 13, marginBottom: 20 }}>{detail.email}</div>
        <div style={{ display: 'grid', gap: 8 }}>
          <div className="metric"><div className="metric-label">画板额度</div><div className="metric-value">{detail.board_quota}</div></div>
          <Button variant="secondary" onClick={() => patch(detail.id, { quotaDelta: 1 })}>+1 张画板</Button>
          <Button variant="secondary" onClick={() => patch(detail.id, { quotaDelta: -1 })}>-1 张画板</Button>
          <Button variant="secondary" onClick={() => patch(detail.id, { plan: detail.plan === 'pro' ? 'free' : 'pro' })}>
            <Crown size={16} strokeWidth={1.75} />{detail.plan === 'pro' ? '取消 Pro' : '设为 Pro'}
          </Button>
          <Button variant="secondary" onClick={() => patch(detail.id, { status: detail.status === 'banned' ? 'active' : 'banned' })}>
            <Ban size={16} strokeWidth={1.75} />{detail.status === 'banned' ? '解封' : '封禁'}
          </Button>
        </div>
      </Drawer>}
      {auditLogs && <Modal title="审计日志" eyebrow="Audit" subtitle="最近 10 条操作记录" onClose={() => setAuditLogs(null)}>
        {auditLogs.length === 0
          ? <p style={{ fontSize: 13, color: 'var(--ink-soft)', margin: 0 }}>暂无记录</p>
          : <table className="table"><tbody>
              {auditLogs.slice(0, 10).map((l, i) => <tr key={i}>
                <td className="mono" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{new Date(l.created_at * 1000).toLocaleString()}</td>
                <td className="mono" style={{ fontSize: 12 }}>{l.admin_email}</td>
                <td style={{ fontSize: 13 }}>{l.action}</td>
              </tr>)}
            </tbody></table>}
      </Modal>}
      <style>{`@media (max-width:767px){ div[style*="grid-template-columns: 200px"]{grid-template-columns:1fr !important} div[style*="repeat(4, 1fr)"]{grid-template-columns:repeat(2,1fr) !important} }`}</style>
    </div>
  )
}
