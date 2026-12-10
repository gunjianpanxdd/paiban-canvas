import React, { useState } from 'react'
import { authApi, ApiError } from '../api'
import { useAuth } from '../auth'
import { Button, Input, useToast } from '../components/ui'
import { BrandMark } from '../components/BrandMark'
import { navigate } from '../router'

export function AuthPage() {
  const { signIn } = useAuth()
  const { push } = useToast()
  const params = new URLSearchParams(window.location.search)
  const returnTo = params.get('returnTo') || '/'
  const inviteFromUrl = params.get('invite') || ''
  const [mode, setMode] = useState<'register' | 'login'>('register')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [inviteCode, setInviteCode] = useState(inviteFromUrl)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!/^\S+@\S+\.\S+$/.test(email)) errs.email = '请输入有效邮箱'
    if (password.length < 8) errs.password = '密码至少 8 位'
    setErrors(errs)
    if (Object.keys(errs).length) return
    setBusy(true)
    try {
      const result = mode === 'register'
        ? await authApi.register(email, password, inviteCode || undefined)
        : await authApi.login(email, password)
      signIn(result.token, result.user)
      push(mode === 'register' ? '注册成功，送你 3 块画板' : '欢迎回来')
      navigate(returnTo, true)
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'EMAIL_EXISTS') { setErrors({ email: '该邮箱已注册，请直接登录' }); setMode('login') }
        else push(err.message, 'error')
      } else push('网络异常', 'error')
    } finally { setBusy(false) }
  }

  return (
    <div className="app-shell" style={{ display: 'grid', placeItems: 'center', padding: 24 }}>
      <div className="auth-split" style={{ width: 'min(980px, 100%)', display: 'grid', gridTemplateColumns: '55% 45%', background: 'var(--card)', borderRadius: 'var(--r-panel)', boxShadow: 'var(--shadow-paper)', overflow: 'hidden' }}>
        <div style={{ padding: 40, background: 'var(--paper)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <BrandMark size={36} />
            <span className="display" style={{ fontSize: 'var(--fs-22)', fontWeight: 800 }}>拍板</span>
          </div>
          <h1 className="display" style={{ fontSize: 'var(--fs-30)', fontWeight: 800, lineHeight: 1.4, margin: '28px 0 12px', whiteSpace: 'nowrap' }}>
            摊开参考，<span style={{ background: 'var(--marigold)', borderRadius: 4, padding: '0 8px' }}>定下方向。</span>
          </h1>
          <p style={{ color: 'var(--ink-soft)', fontSize: 'var(--fs-15)', lineHeight: 1.7, maxWidth: 380 }}>
            把散落的参考变成客户看得懂、点得动、签得了字的方向。
          </p>
          <ul style={{ marginTop: 28, padding: 0, listStyle: 'none', fontSize: 'var(--fs-14)', lineHeight: 2.2, color: 'var(--ink-soft)' }}>
            <li>邮箱即账号，无需验证码</li>
            <li>注册送 3 张画板，素材数量无限</li>
            <li>邀请好友，双方各 +1 张画板</li>
          </ul>
        </div>
        <div style={{ padding: 40 }}>
          <div className="tabs" role="tablist" aria-label="注册或登录">
            {(['register', 'login'] as const).map(m => (
              <button key={m} role="tab" aria-selected={mode === m} className="tab"
                onClick={() => { setMode(m); setErrors({}) }}>
                {m === 'register' ? '注册' : '登录'}
              </button>
            ))}
          </div>
          <form onSubmit={submit} style={{ display: 'grid', gap: 16 }}>
            <Input label="邮箱" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" error={errors.email} autoComplete="email" />
            <Input label="密码" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="至少 8 位" error={errors.password} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} />
            {mode === 'register' && (
              <Input label="邀请码（选填）" value={inviteCode} onChange={e => setInviteCode(e.target.value)} placeholder="填了给邀请人 +1 张画板" hint="无效邀请码不会阻断注册" />
            )}
            <Button type="submit" loading={busy} style={{ width: '100%', marginTop: 4 }}>
              {mode === 'register' ? '免费开始' : '登录'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}
