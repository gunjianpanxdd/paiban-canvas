import React, { useState, type ReactNode } from 'react'
import { ArrowLeft, BarChart3, CalendarDays, Columns3, Gift, Images, Menu, PanelLeftClose, ShieldCheck } from './icons'
import { BrandWordmark } from './BrandWordmark'
import { useAuth } from '../auth'

export type PlannerNavId = 'calendar' | 'board' | 'media' | 'insights' | 'account'

/**
 * 工作台统一外壳（对标 social-media-content-calendar 模板）：
 * 左轨导航 + 内容区。画板 / 账户设置共用同一套壳，不再另起炉灶。
 */
export function PlannerShell({ active, children }: {
  active: PlannerNavId
  children: ReactNode
}) {
  const { user } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)

  const rail = (inDrawer = false) => (
    <>
      <div className="planner-brand"><BrandWordmark width={158} />
        {inDrawer && <button className="btn btn-sm" style={{ marginLeft: 'auto', padding: 0, width: 32 }} aria-label="关闭菜单" onClick={() => setMenuOpen(false)}><PanelLeftClose size={16} strokeWidth={1.75} /></button>}
      </div>
      <nav aria-label="工作台导航">
        {(['calendar', 'board', 'media', 'insights'] as const).map(id => {
          const meta = {
            calendar: { label: '日程日历', path: '/calendar', icon: CalendarDays },
            board: { label: '状态看板', path: '/board', icon: Columns3 },
            media: { label: '媒体库', path: '/media', icon: Images },
            insights: { label: '结果洞察', path: '/insights', icon: BarChart3 },
          }[id]
          return <a key={id} href={meta.path} aria-current={active === id ? 'page' : undefined}
            className={`rail-link ${active === id ? 'is-active' : ''}`}><meta.icon size={18} strokeWidth={1.75} />{meta.label}</a>
        })}
      </nav>
      <div className="rail-rule" />
      <a href="/account" className={`rail-link ${active === 'account' ? 'is-active' : ''}`}><Gift size={18} strokeWidth={1.75} />账户设置</a>
      {user?.is_admin && <a href="/admin" className="rail-link"><ShieldCheck size={18} strokeWidth={1.75} />管理后台</a>}
      <a href="/" className="rail-link" style={{ marginTop: 'auto' }}><ArrowLeft size={18} strokeWidth={1.75} />回到画板</a>
    </>
  )

  return (
    <div className="planner-shell">
      <aside className="left-rail">{rail()}</aside>
      {menuOpen && <div className="sheet-scrim" style={{ justifyContent: 'flex-start' }} onMouseDown={e => { if (e.target === e.currentTarget) setMenuOpen(false) }}>
        <aside className="rail-drawer sheet-drawer" aria-label="工作台菜单">{rail(true)}</aside>
      </div>}
      <div className="mobile-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button className="btn btn-sm" style={{ width: 40, padding: 0 }} aria-label="打开工作台菜单" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}><Menu size={18} strokeWidth={1.75} /></button>
          <BrandWordmark width={132} />
        </div>
        <a href="/" className="btn btn-sm">回到画板</a>
      </div>
      <main className="planner-main">{children}</main>
    </div>
  )
}
