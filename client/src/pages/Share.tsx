import React, { useEffect, useState } from 'react'
import { shareApi, ApiError, type PieceFeedback } from '../api'
import { migrate, type Content, type Piece } from '../content'
import { BoardCanvas } from '../components/canvas/BoardCanvas'
import { Avatar, Button, Input, Modal, useToast } from '../components/ui'
import { MessageSquare, UserPlus } from '../components/icons'
import { navigate } from '../router'

export function SharePage({ token }: { token: string }) {
  const { push } = useToast()
  const [content, setContent] = useState<Content | null>(null)
  const [creator, setCreator] = useState('')
  const [feedback, setFeedback] = useState<PieceFeedback[]>([])
  const [password, setPassword] = useState('')
  const [needPassword, setNeedPassword] = useState(false)
  const [error, setError] = useState('')
  const [commentFor, setCommentFor] = useState<Piece | null>(null)
  const [comment, setComment] = useState('')
  const [nickname, setNickname] = useState('')

  const load = (pw?: string) => {
    shareApi.get(token, pw).then(r => {
      setContent(migrate((r.board as any).content || (r.pieces?.length ? { pieces: r.pieces } : null)))
      setCreator(r.creator?.nickname || '一位设计师')
      setNeedPassword(false)
    }).catch((e: unknown) => {
      if (e instanceof ApiError && e.code === 'PASSWORD_REQUIRED') setNeedPassword(true)
      else setError(e instanceof ApiError ? e.message : '打不开这个链接')
    })
    shareApi.feedbackList(token).then(r => setFeedback(r.feedback.map(f => ({ ...f, is_read: true })))).catch(() => setFeedback([]))
  }
  useEffect(() => { load() }, [token])

  const doComment = async () => {
    if (!commentFor || !comment.trim()) return
    try {
      await shareApi.feedback(token, { pieceId: commentFor.id, nickname: nickname || '访客', content: comment })
      push('意见已留下')
      const r = await shareApi.feedbackList(token)
      setFeedback(r.feedback.map(f => ({ ...f, is_read: true })))
      setComment(''); setCommentFor(null)
    } catch { push('提交失败', 'error') }
  }

  if (error) return <div className="app-shell" style={{ display: 'grid', placeItems: 'center' }}><div className="panel">{error}</div></div>

  if (needPassword) return <Modal title="这份提案需要密码" onClose={() => navigate('/')}>
    <Input label="密码" type="password" value={password} onChange={e => setPassword(e.target.value)} />
    <div style={{ marginTop: 12 }}><Button onClick={() => load(password)} style={{ width: '100%' }}>进入提案</Button></div>
  </Modal>

  if (!content) return <div style={{ height: '100dvh', display: 'grid', placeItems: 'center', background: 'var(--mat)', color: 'var(--paper)' }}>摊开参考，定下方向…</div>

  const toolbar = (
    <Button size="sm" onClick={() => navigate(`/auth?returnTo=${encodeURIComponent(`/s/${token}`)}&clone=1`)}>
      <UserPlus size={16} strokeWidth={1.75} />做我的板
    </Button>
  )

  return (
    <>
      <BoardCanvas
        content={content}
        readOnly
        toolbarExtra={toolbar}
        onReadOnlyPieceClick={setCommentFor}
        indexShowMine={false}
        feedback={feedback}
      />
      <div className="panel" style={{ position: 'fixed', bottom: 16, left: '50%', transform: 'translateX(-50%)', zIndex: 50, display: 'flex', alignItems: 'center', gap: 12, padding: '8px 14px', maxWidth: 'calc(100vw - 32px)' }}>
        <Avatar name={creator} />
        <div style={{ fontSize: 13 }}>
          <strong>{creator}</strong> 的提案 · 拖动看看，点素材就能留言；素材角上的气泡可以看到别人留下的意见
        </div>
        <span className="mono" style={{ fontSize: 12, color: 'var(--ink-soft)', whiteSpace: 'nowrap' }}>体验模式 · 改动不会保存</span>
      </div>
      {commentFor && <Modal title="给这张素材留意见" eyebrow="Feedback" subtitle="你的留言会显示在这张素材上，作者能在画板里看到。"
        onClose={() => setCommentFor(null)}>
        <p style={{ fontSize: 13, color: 'var(--ink-soft)' }}>{commentFor.data.caption || commentFor.data.text || commentFor.data.name}</p>
        <Input label="昵称（选填）" value={nickname} onChange={e => setNickname(e.target.value)} placeholder="访客" />
        <div style={{ marginTop: 12 }}>
          <textarea className="field" style={{ height: 90, paddingTop: 10 }} value={comment} onChange={e => setComment(e.target.value)} placeholder="比如：这一张的色调我想要更暖一点" />
        </div>
        <div style={{ marginTop: 12 }}><Button onClick={doComment} style={{ width: '100%' }}><MessageSquare size={16} strokeWidth={1.75} />留下意见</Button></div>
      </Modal>}
    </>
  )
}
