import React, { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { accountApi } from '../api'
import { useAuth } from '../auth'
import { Button, Modal, DialogFoot, useAsk, useToast } from '../components/ui'
import { generateSharePoster } from '../components/sharePoster'
import { PlannerShell } from '../components/PlannerShell'
import { Copy, LogOut, Download, Gift } from '../components/icons'
import { navigate } from '../router'

/** 账户设置 —— 与工作台共用 PlannerShell 外壳与视觉体系：
    白底纸面、Bricolage 标题 + DM Sans 正文、墨绿/朱红/粉强调、8px 圆角、方角细边框。 */
export function AccountPage() {
  const { user, loading, signOut } = useAuth()
  const { push } = useToast()
  const ask = useAsk()
  const [invite, setInvite] = useState<{ code: string; url: string } | null>(null)
  const [selectedPlan, setSelectedPlan] = useState<'free' | 'pro'>(user?.plan === 'pro' ? 'pro' : 'free')
  const [invitePoster, setInvitePoster] = useState('')
  const [posterOpen, setPosterOpen] = useState(false)
  const [posterBusy, setPosterBusy] = useState(false)

  useEffect(() => {
    accountApi.invite().then(setInvite).catch(() => {})
  }, [])

  // 邀请链接按当前访问地址生成：本地 localhost、部署后正式域名，动态自适应。
  const inviteUrl = invite?.url || `${window.location.origin}/i/${invite?.code || ''}`

  const makeInvitePoster = async () => {
    if (!invite || posterBusy) return
    setPosterBusy(true)
    setPosterOpen(true)
    try {
      const qr = await QRCode.toDataURL(inviteUrl, {
        margin: 1, width: 300,
        color: { dark: '#10231E', light: '#FFF8E8' },
      })
      const data = await generateSharePoster({
        kind: 'invite',
        title: '一起摊开参考',
        direction: '',
        url: inviteUrl,
        qrDataUrl: qr,
        creator: user?.nickname,
      })
      setInvitePoster(data)
    } catch { push('海报生成失败', 'error') }
    finally { setPosterBusy(false) }
  }

  useEffect(() => {
    if (!loading && !user) navigate('/auth?returnTo=/account', true)
  }, [loading, user])

  if (loading) return <div className="planner-shell" style={{ display: 'grid', placeItems: 'center', color: 'var(--ink-muted)' }}>摊开参考，定下方向…</div>
  if (!user) return null

  const isPro = user.plan === 'pro'
  const displayName = user.nickname || user.email.split('@')[0]

  return (
    <PlannerShell active="account">
      <div className="account-page">
        <header className="planner-head">
          <div>
            <h1 className="planner-title">账户设置</h1>
            <p className="planner-sub">画板额度、订阅与个人资料，都在这里。</p>
          </div>
        </header>

        {/* 个人资料 */}
        <section className="tp-card" style={{ display: 'flex', alignItems: 'center', gap: 22, flexWrap: 'wrap' }}>
          <div className="tp-avatar" aria-hidden="true">{displayName.slice(0, 1).toUpperCase()}</div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="tp-name">{displayName}</div>
            <div className="tp-caption">{user.email}</div>
          </div>
          <button className="tp-btn-quiet" onClick={signOut}><LogOut size={16} strokeWidth={1.75} />退出登录</button>
        </section>

        {/* 额度 + 邀请：两栏并列 */}
        <div className="tp-grid">
          <section className="tp-card">
            <h2 className="tp-card-title">画板额度</h2>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginTop: 12 }}>
              <span className="tp-value">{isPro ? '∞' : user.board_quota}</span>
              <span className="tp-caption">张画板 · 素材不限</span>
            </div>
            <div className="tp-rule" />
            <p className="tp-caption" style={{ margin: 0 }}>注册送 3 张。每次成功邀请，双方各得 1 张。</p>
          </section>

          <section className="tp-card">
            <h2 className="tp-card-title">邀请好友</h2>
            <h3 className="tp-section-title">一起摊开参考</h3>
            <p className="tp-caption" style={{ marginTop: 6 }}>好友通过你的链接注册，你俩各得一块板。</p>
            <div style={{ display: 'flex', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
              <input readOnly className="tp-field" style={{ flex: '1 1 220px', fontSize: 13 }}
                value={inviteUrl}
                onFocus={e => e.currentTarget.select()} aria-label="邀请链接" />
              <button className="tp-btn" onClick={async () => {
                try { await navigator.clipboard.writeText(inviteUrl); push('邀请链接已复制') } catch { push('复制失败', 'error') }
              }}><Copy size={16} strokeWidth={1.75} />复制</button>
              <button className="tp-btn-quiet" onClick={() => void makeInvitePoster()} disabled={!invite}><Gift size={16} strokeWidth={1.75} />生成海报</button>
            </div>
          </section>
        </div>

        {/* 订阅 */}
        <section className="tp-card">
          <h2 className="tp-card-title">订阅</h2>
          <h3 className="tp-section-title tp-section-title-lg">选择适合你的节奏</h3>
          <p className="tp-caption" style={{ marginTop: 6, maxWidth: '54ch' }}>现在所有功能都免费开放，无需升级。方案会在支付接入后启用。</p>

          <div className="tp-grid" style={{ marginTop: 22 }} role="radiogroup" aria-label="选择方案">
            {(['free', 'pro'] as const).map(plan => {
              const current = plan === 'free' ? !isPro : isPro
              const selected = selectedPlan === plan
              const name = plan === 'free' ? '免费' : 'Pro'
              const features = plan === 'free'
                ? ['3 块画板', '素材无限', '基础分享链接', '免注册反馈']
                : ['无限画板', '密码保护分享', '导出 PDF / 长图', '品牌署名', '签核记录']
              return (
                <button key={plan} type="button" role="radio" aria-checked={selected}
                  onClick={() => {
                    setSelectedPlan(plan)
                    if (plan === 'pro') void ask({
                      kind: 'notice', title: 'Pro 方案筹备中', eyebrow: 'Subscription',
                      message: '无限画板、密码保护分享与导出会在支付接入后开放。现在选择不会产生费用，也无需任何操作。',
                      confirmText: '知道了',
                    })
                  }}
                  className={`tp-plan${selected ? ' is-selected' : ''}${current ? ' is-current' : ''}`}>
                  <span className="tp-plan-radio" aria-hidden="true" />
                  {current && <span className="tp-plan-badge">当前方案</span>}
                  <h4 className="tp-plan-name">{name}</h4>
                  <div className="tp-plan-price">{plan === 'free' ? '¥0' : <>¥10 <small>/ 月</small></>}</div>
                  <ul className="tp-features">
                    {features.map(f => <li key={f}>{f}</li>)}
                  </ul>
                </button>
              )
            })}
          </div>

          <div className="tp-plan-note" role="status">
            {selectedPlan === 'free'
              ? <>已选 <strong>免费</strong>：3 块画板、素材不限。这是你当前的方案，无需任何操作。</>
              : <>已选 <strong>Pro</strong>：无限画板、密码分享与导出。订阅与支付尚未接入，服务筹备中，即将开放——现阶段无需任何操作。</>}
          </div>
        </section>
      </div>

      {posterOpen && <Modal title="邀请海报" eyebrow="Invite" subtitle="保存海报发给好友，扫码注册后你俩各得一块画板。" onClose={() => setPosterOpen(false)} wide>
        <div className="share-poster-wrap">
          {invitePoster
            ? <img className="share-poster" src={invitePoster} alt="邀请海报预览" />
            : <div className="share-poster-placeholder">{posterBusy ? '正在绘制海报…' : '海报准备中…'}</div>}
        </div>
        <DialogFoot>
          <Button variant="secondary" icon={Download} disabled={!invitePoster} onClick={() => {
            const a = document.createElement('a')
            a.href = invitePoster
            a.download = '拍板-邀请海报.png'
            a.click()
            push('海报已下载')
          }}>下载海报</Button>
        </DialogFoot>
      </Modal>}
    </PlannerShell>
  )
}
