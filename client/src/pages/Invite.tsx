import React from 'react'
import { useAuth } from '../auth'
import { Avatar, Button } from '../components/ui'
import { Gift } from '../components/icons'
import { navigate } from '../router'

export function InvitePage({ code }: { code: string }) {
  const { user } = useAuth()
  const target = `/auth?invite=${encodeURIComponent(code)}&returnTo=%2F`
  return (
    <div className="app-shell" style={{ display: 'grid', placeItems: 'center', padding: 24 }}>
      <div className="panel" style={{ width: 'min(560px, 100%)', transform: 'rotate(-1deg)', padding: 32, textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}><Avatar name="好友" size={56} /></div>
        <h1 className="display" style={{ fontSize: 26, fontWeight: 800, margin: '0 0 12px' }}>好友邀请你来一起摊参考、定方向</h1>
        <div style={{ background: 'var(--marigold)', borderRadius: 'var(--r-paper)', padding: '14px 16px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, margin: '20px 0 24px' }}>
          <Gift size={20} strokeWidth={1.75} />
          <span style={{ fontWeight: 600 }}>你注册得 3 张画板，TA 也 +1 块</span>
        </div>
        {user
          ? <Button onClick={() => navigate('/')} style={{ width: '100%' }}>去建你的第一张画板</Button>
          : <Button onClick={() => navigate(target)} style={{ width: '100%' }}>领我的画板</Button>}
        <div style={{ marginTop: 10 }}><Button variant="ghost" onClick={() => navigate('/')}>先看看是什么</Button></div>
      </div>
    </div>
  )
}
