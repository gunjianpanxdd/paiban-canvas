import React from 'react'
import type { Piece } from '../../content'

const NOTE_COLORS: Record<string, string> = {
  marigold: 'var(--marigold)', pink: 'var(--bubblegum)', sky: 'var(--sky)',
}

/** One paper fragment. The wrapper's transform is written by the rAF loop;
    React only renders its content and never re-renders during drag. */
export const PieceView = React.memo(function PieceView({
  piece, selected, onPointerDown, onDoubleClick, registerRef,
}: {
  piece: Piece
  selected: boolean
  onPointerDown: (e: React.PointerEvent<HTMLDivElement>, p: Piece) => void
  onDoubleClick: (e: React.MouseEvent<HTMLDivElement>, p: Piece) => void
  registerRef: (id: string, el: HTMLDivElement | null) => void
}) {
  const d = piece.data
  const label = d.caption || d.text || d.name || piece.id
  const common: React.CSSProperties = {
    position: 'absolute', left: 0, top: 0, width: piece.w,
    transform: `translate3d(${piece.x}px, ${piece.y}px, 0) rotate(${piece.rotation}deg)`,
    transformOrigin: 'center center',
    boxShadow: 'var(--shadow-paper)',
    border: selected ? '3px solid var(--vermilion)' : undefined,
    outline: selected ? '1px solid var(--paper)' : undefined,
    outlineOffset: selected ? 4 : undefined,
    cursor: 'grab',
    touchAction: 'none',
    userSelect: 'none',
    WebkitUserSelect: 'none',
  }
  const tagColor = `var(--tag-${piece.tag.toLowerCase()})`

  if (piece.kind === 'photo') {
    return (
      <div
        ref={el => registerRef(piece.id, el)}
        data-piece-id={piece.id}
        style={{ ...common, background: 'var(--paper)', borderRadius: 'var(--r-paper)', padding: 10, paddingBottom: 0 }}
        onPointerDown={e => onPointerDown(e, piece)}
        onDoubleClick={e => onDoubleClick(e, piece)}
        role="button" tabIndex={0} aria-label={label}
      >
        {(piece.id === 'p-marsh' || piece.id === 'p-rising' || piece.id === 'p-bar' || piece.id === 'p-jacket' || piece.id === 'p-smallwaves') &&
          <span aria-hidden="true" style={{
            position: 'absolute', top: -10, left: '50%', width: 96, height: 28,
            transform: 'translateX(-50%) rotate(-3deg)', background: 'var(--marigold)',
            opacity: .7, zIndex: 2,
          }} />}
        <img src={d.src} alt={d.alt || ''} draggable={false}
          style={{ display: 'block', width: '100%', height: 'auto', pointerEvents: 'none' }} />
        <div className="mono" style={{
          height: 34, display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, color: 'var(--ink)',
          whiteSpace: 'nowrap', overflow: 'hidden',
        }}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{d.caption}</span>
          <i style={{ width: 9, height: 9, borderRadius: '50%', background: tagColor, flex: '0 0 9px', marginLeft: 'auto' }} />
        </div>
      </div>
    )
  }

  if (piece.kind === 'note') {
    return (
      <div
        ref={el => registerRef(piece.id, el)}
        data-piece-id={piece.id}
        style={{ ...common, height: piece.w, background: NOTE_COLORS[d.color || 'marigold'] || 'var(--marigold)', borderRadius: 'var(--r-note)', padding: 20 }}
        onPointerDown={e => onPointerDown(e, piece)}
        onDoubleClick={e => onDoubleClick(e, piece)}
        role="button" tabIndex={0} aria-label={d.text || ''}
      >
        <div className="display" style={{ fontSize: 20, fontWeight: 500, lineHeight: 1.2, color: 'var(--ink)' }}>{d.text}</div>
        {d.author && <div className="mono" style={{ position: 'absolute', bottom: 16, right: 18, fontSize: 15, color: 'var(--ink)' }}>— {d.author}</div>}
        <span aria-hidden="true" style={{
          position: 'absolute', bottom: 0, right: 0, width: 26, height: 26,
          background: 'linear-gradient(135deg, transparent 50%, rgba(16,35,30,.16) 50%)',
        }} />
      </div>
    )
  }

  if (piece.kind === 'swatch') {
    return (
      <div
        ref={el => registerRef(piece.id, el)}
        data-piece-id={piece.id}
        style={{ ...common, width: 150, height: 190, background: 'var(--paper)', borderRadius: 'var(--r-paper)', padding: 8 }}
        onPointerDown={e => onPointerDown(e, piece)}
        onDoubleClick={e => onDoubleClick(e, piece)}
        role="button" tabIndex={0} aria-label={`${d.name} ${d.hex}`}
      >
        <div style={{ height: 124, background: d.hex, borderRadius: 2 }} />
        <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 15, marginTop: 8 }}>{d.name}</div>
        <div className="mono" style={{ fontSize: 13, color: 'var(--ink-soft)' }}>{d.hex}</div>
      </div>
    )
  }

  if (piece.kind === 'card') {
    return (
      <div
        ref={el => registerRef(piece.id, el)}
        data-piece-id={piece.id}
        style={{ ...common, width: piece.w || 360, background: 'var(--card)', borderRadius: 'var(--r-paper)', overflow: 'hidden' }}
        onPointerDown={e => onPointerDown(e, piece)}
        onDoubleClick={e => onDoubleClick(e, piece)}
        role="button" tabIndex={0} aria-label={d.caption || '嵌图卡片'}
      >
        {d.src && <img src={d.src} alt={d.alt || ''} draggable={false} style={{ width: '100%', aspectRatio: '3 / 2', objectFit: 'cover', display: 'block', pointerEvents: 'none' }} />}
        <div style={{ padding: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 14, flex: 1 }}>{d.caption}</span>
          <i style={{ width: 9, height: 9, borderRadius: '50%', background: tagColor }} />
        </div>
      </div>
    )
  }

  // emoji 贴纸：透明底，直接贴在桌面上；选中时只加一圈虚线帮助定位。
  if (piece.kind === 'emoji') {
    return (
      <div
        ref={el => registerRef(piece.id, el)}
        data-piece-id={piece.id}
        style={{
          ...common, width: piece.w, height: piece.w, background: 'transparent',
          boxShadow: 'none', borderRadius: 8,
          outline: selected ? '2px dashed var(--vermilion)' : 'none', outlineOffset: 2,
          border: 0, display: 'grid', placeItems: 'center', padding: 0,
        }}
        onPointerDown={e => onPointerDown(e, piece)}
        onDoubleClick={e => onDoubleClick(e, piece)}
        role="button" tabIndex={0} aria-label={`表情 ${d.emoji || ''}`}
      >
        <span style={{ fontSize: piece.w * 0.82, lineHeight: 1 }}>{d.emoji}</span>
      </div>
    )
  }

  // line pieces are rendered by LineLayer, not here.
  return null
})
