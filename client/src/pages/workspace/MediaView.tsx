import React, { useEffect, useMemo, useState } from 'react'
import { workspaceApi, type MediaCategory, type MediaItem } from '../../api'
import { useAsk, useToast, Select } from '../../components/ui'
import { ArrowUpRight, Plus, X } from '../../components/icons'

/** 素材视角：一张方形 contact print 对应一张图，点开反查它去过的画板。
    分类来自 media_categories：用户可自建，未归档的都在「默认素材」。 */
export function MediaView({ media, categories, loading, onChanged }: {
  media: MediaItem[] | null
  categories: MediaCategory[]
  loading: boolean
  onChanged: () => void
}) {
  const [q, setQ] = useState('')
  const [detail, setDetail] = useState<MediaItem | null>(null)
  const [cat, setCat] = useState<string | 'all'>('all')
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const { push } = useToast()
  const ask = useAsk()

  // 图片自然宽高：瀑布流按真实比例分配列高，不裁切。加载后回填，不影响筛选。
  const [ratios, setRatios] = useState<Record<string, number>>({})
  const ratioOf = (m: MediaItem) => ratios[m.src] || 1
  const onImageLoad = (m: MediaItem, e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget
    if (img.naturalWidth && img.naturalHeight) {
      const r = img.naturalWidth / img.naturalHeight
      setRatios(prev => prev[m.src] === r ? prev : { ...prev, [m.src]: r })
    }
  }

  useEffect(() => {
    if (!detail) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDetail(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [detail])

  const catName = (id: string | null) => categories.find(c => c.id === id)?.name || '默认素材'

  const filtered = useMemo(() => {
    let list = media || []
    if (cat === 'none') list = list.filter(m => !m.categoryId)
    else if (cat !== 'all') list = list.filter(m => (m.categoryId || null) === cat)
    const kw = q.trim().toLowerCase()
    if (kw) list = list.filter(m => [m.caption, m.alt, m.src].some(v => (v || '').toLowerCase().includes(kw)))
    return list
  }, [media, q, cat, categories])

  // 瀑布流分列：按当前比例估算高度，逐张放进最短的一列，列高自动均衡。
  const columns = useMemo(() => {
    const cols: MediaItem[][] = [[], [], [], []]
    const heights = [0, 0, 0, 0]
    filtered.forEach(m => {
      const min = Math.min(...heights)
      const i = heights.indexOf(min)
      cols[i].push(m)
      heights[i] += 1 / Math.max(0.4, ratioOf(m)) + 0.42 // 图高 + 信息条
    })
    return cols
  }, [filtered, ratios])

  const createCategory = async () => {
    const name = newName.trim()
    if (!name) return
    try {
      await workspaceApi.createCategory(name)
      push(`分类「${name}」已创建`)
      setNewName(''); setCreating(false)
      onChanged()
    } catch (e: any) {
      push(e?.message || '创建失败', 'error')
    }
  }

  const assign = async (src: string, categoryId: string | null) => {
    try {
      await workspaceApi.assignCategory(src, categoryId)
      onChanged()
      setDetail(d => d && d.src === src ? { ...d, categoryId } : d)
    } catch { push('归档失败', 'error') }
  }

  const removeCategory = async (id: string, name: string) => {
    const ok = await ask({
      title: '删除素材分类', eyebrow: 'Delete category', tone: 'danger',
      message: `「${name}」会被删除，其中的素材将回到默认素材。这个操作不能撤销。`,
      confirmText: '删除分类',
    })
    if (!ok) return
    try {
      await workspaceApi.removeCategory(id)
      push(`分类「${name}」已删除`)
      if (cat === id) setCat('all')
      onChanged()
    } catch { push('删除失败', 'error') }
  }

  const renderCard = (m: MediaItem, key: string) => (
    <button key={key} className="media-card is-masonry" onClick={() => setDetail(m)} aria-label={`查看素材：${m.caption || '未命名'}`}>
      <span className="media-card-photo" style={{ aspectRatio: String(Math.max(0.5, Math.min(2.4, ratioOf(m)))) }}>
        <img src={m.src} alt={m.alt || m.caption || '素材'} loading="lazy" onLoad={e => onImageLoad(m, e)} />
      </span>
      <div className="media-card-copy">
        <div style={{ minWidth: 0 }}>
          <div className="media-card-name">{m.caption || '未命名素材'}</div>
          <div className="media-card-sub">{catName(m.categoryId)} · {m.uses.length} 处引用</div>
        </div>
        <span className="media-card-go"><ArrowUpRight size={16} strokeWidth={1.75} /></span>
      </div>
    </button>
  )

  return (
    <>
      <div className="planner-head">
        <div>
          <h1 className="planner-title">媒体库</h1>
          <p className="planner-sub">所有画板的图片在这里排成一张 contact sheet。点开任意一张，看它用在哪几块板。</p>
        </div>
        <div className="head-actions">
          <a href="/?new=1" className="btn btn-ink"><Plus size={15} strokeWidth={2} />新建画板</a>
        </div>
      </div>

      <div className="planner-tools">
        <input className="field-input" style={{ maxWidth: 320 }} value={q} onChange={e => setQ(e.target.value)} placeholder="搜索名称或地址" aria-label="搜索素材" />
      </div>

      <div className="planner-tools" role="group" aria-label="素材分类筛选">
        {/* 全部 / 默认素材：与分类 chip 同构，整行统一锁高 32px */}
        <button className="media-chip-single" aria-pressed={cat === 'all'} onClick={() => setCat('all')}>
          全部 · {(media || []).length}
        </button>
        <button className="media-chip-single" aria-pressed={cat === 'none'} onClick={() => setCat('none')}>
          默认素材 · {(media || []).filter(m => !m.categoryId).length}
        </button>
        {categories.map(c => {
          const n = (media || []).filter(m => (m.categoryId || null) === c.id).length
          return (
            <span key={c.id} className={`media-chip-group${cat === c.id ? ' is-active' : ''}`}>
              <button className="media-chip-filter" aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>
                {c.name} · {n}
              </button>
              <button className="media-chip-x" aria-label={`删除分类 ${c.name}`} title="删除分类（素材回到默认）" onClick={() => removeCategory(c.id, c.name)}>
                <X size={13} strokeWidth={2} />
              </button>
            </span>
          )
        })}
        {creating
          ? <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
              <input className="field-input" style={{ width: 140, minHeight: 32 }} autoFocus value={newName}
                placeholder="分类名称" aria-label="新分类名称" maxLength={20}
                onChange={e => setNewName(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') createCategory(); if (e.key === 'Escape') setCreating(false) }} />
              <button className="btn btn-ink btn-sm" onClick={createCategory}>确定</button>
              <button className="btn btn-sm" onClick={() => setCreating(false)}>取消</button>
            </span>
          : <button className="media-chip-single" onClick={() => setCreating(true)}><Plus size={13} strokeWidth={2} />新建分类</button>}
      </div>

      {loading || media === null
        ? <p className="planner-note" style={{ marginTop: 20 }}>正在摊开 contact sheet…</p>
        : filtered.length === 0
          ? <p className="planner-note" style={{ marginTop: 20 }}>{media.length === 0 ? '还没有图片。往画板里加图，它们会自动收在这里。' : '没有匹配的素材。'}</p>
          : <div className="media-masonry">
              {columns.map((col, ci) => <div className="media-masonry-col" key={ci}>
                {col.map((m, i) => renderCard(m, `${m.src}-${i}`))}
              </div>)}
            </div>}

      {detail && <div className="sheet-scrim" onMouseDown={e => { if (e.target === e.currentTarget) setDetail(null) }}>
        <div className="detail-modal" role="dialog" aria-modal="true" aria-label={`素材：${detail.caption || '未命名'}`} style={{ padding: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, padding: '18px 20px 12px', borderBottom: '1px solid var(--rule)' }}>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 17, fontWeight: 800, margin: 0, lineHeight: 1.3, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{detail.caption || '未命名素材'}</h2>
            <button className="btn btn-sm" aria-label="关闭" onClick={() => setDetail(null)} style={{ flex: '0 0 auto' }}><X size={16} strokeWidth={1.75} /></button>
          </div>
          <div style={{ padding: '16px 20px 20px' }}>
            <img src={detail.src} alt={detail.alt || detail.caption || '素材'} style={{ width: '100%', maxHeight: 280, objectFit: 'contain', border: '1px solid var(--rule)', borderRadius: 8, background: 'var(--head)' }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '14px 0 16px', flexWrap: 'wrap' }}>
              <span className="media-detail-label">归属分类</span>
              <div style={{ width: 160 }}>
                <Select ariaLabel="选择素材分类" value={detail.categoryId || ''}
                  onChange={v => assign(detail.src, v || null)}
                  options={[{ value: '', label: '默认素材' }, ...categories.map(c => ({ value: c.id, label: c.name }))]} />
              </div>
              <span className="media-detail-label" style={{ marginLeft: 'auto' }}>被 {detail.uses.length} 处引用</span>
            </div>
            {detail.uses.length === 0
              ? <p className="planner-note" style={{ margin: 0 }}>还没有画板使用这张图。</p>
              : <div style={{ display: 'grid', gap: 8 }}>
                  {detail.uses.map(u => <div key={`${u.boardId}-${u.pieceId}`} className="media-use-row">
                    <div style={{ minWidth: 0, flex: '1 1 180px' }}>
                      <div className="media-use-title">{u.boardTitle || '未命名画板'}</div>
                      <div className="media-use-meta">分类：{u.tag || '未分类'} · {u.kind}</div>
                    </div>
                    <a href={`/?b=${u.boardId}`} className="btn btn-sm">打开画板</a>
                  </div>)}
                </div>}
          </div>
        </div>
      </div>}
    </>
  )
}
