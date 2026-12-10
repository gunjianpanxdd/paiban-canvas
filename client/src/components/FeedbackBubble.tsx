import React, { useState } from 'react'
import { feedbackApi, uploadApi, ApiError } from '../api'
import { useAuth } from '../auth'
import { Button, Modal, DialogFoot, ImageDropzone, useToast } from './ui'
import { MessageSquare } from './icons'
import { usePath } from '../router'

/** Floating feedback bubble: a paper pill pinned to the bottom-right corner.
    Renders the page content as-is and adds itself on top. Hidden on the auth
    page (focused form). */
export function FeedbackBubble({ children }: { children: React.ReactNode }) {
  const path = usePath()
  const { user } = useAuth()
  const { push } = useToast()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [expanded, setExpanded] = useState(false)

  // 只在 auth 页隐藏气泡本身，页面内容必须照常渲染。
  if (path.startsWith('/auth')) return <>{children}</>

  const clearFile = () => setFile(null)

  const submit = async () => {
    if (!text.trim() || busy) return
    setBusy(true)
    try {
      let imageUrl: string | null = null
      if (file) {
        push('正在上传图片…')
        imageUrl = await uploadApi.image(file)
      }
      await feedbackApi.submit({ content: text.trim(), page: path || '/', image_url: imageUrl })
      push('已收到，谢谢反馈')
      setText(''); clearFile(); setOpen(false); setExpanded(false)
    } catch (e) {
      push(e instanceof ApiError ? e.message : '提交失败', 'error')
    } finally { setBusy(false) }
  }

  // Canvas pages stack the mini-map + zoom cluster in the bottom-right corner;
  // paper pages leave it free.
  const onCanvas = path === '/' || path.startsWith('/s/')

  return (
    <>
      {children}
      <button
        aria-label="反馈问题"
        title="反馈问题或优化建议"
        onClick={() => setOpen(true)}
        onMouseEnter={() => setExpanded(true)}
        onMouseLeave={() => setExpanded(false)}
        className="panel"
        style={{
          position: 'fixed', right: 20, bottom: onCanvas ? 190 : 24, zIndex: 90,
          display: 'inline-flex', alignItems: 'center', gap: 8,
          height: 44, padding: expanded ? '0 16px' : '0 12px',
          borderRadius: 'var(--r-pill)', cursor: 'pointer',
          border: 0, transition: 'padding 150ms var(--ease)', overflow: 'hidden',
        }}
      >
        <MessageSquare size={18} strokeWidth={1.75} style={{ color: 'var(--vermilion)', flex: '0 0 18px' }} aria-hidden="true" />
        <span style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', maxWidth: expanded ? 60 : 0, transition: 'max-width 150ms var(--ease)', overflow: 'hidden' }}>反馈</span>
      </button>
      {open && <Modal title="反馈问题或建议" eyebrow="Feedback" subtitle="功能缺失、体验不顺、看不懂的地方，都可以写在这里。"
        onClose={() => { setOpen(false); clearFile() }}>
        <div style={{ display: 'grid', gap: 14 }}>
          <label style={{ display: 'block' }}>
            <span className="field-label">你的想法</span>
            <textarea
              className="field" style={{ height: 104, paddingTop: 10, resize: 'none' }}
              placeholder="比如：连线的标注想支持换行…"
              value={text} maxLength={2000}
              onChange={e => setText(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void submit() }}
              autoFocus
            />
            <span className="field-hint">{user ? `将以 ${user.email} 身份提交` : '匿名提交 · Ctrl+Enter 发送'}</span>
          </label>
          <div>
            <span className="field-label">附图（选填）</span>
            <ImageDropzone file={file} onFile={f => setFile(f)} />
          </div>
        </div>
        <DialogFoot>
          <Button variant="ghost" onClick={() => { setOpen(false); clearFile() }} disabled={busy}>取消</Button>
          <Button onClick={submit} disabled={!text.trim()} loading={busy}>发送反馈</Button>
        </DialogFoot>
      </Modal>}
    </>
  )
}
