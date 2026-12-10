import React, { useEffect, useRef } from 'react'
import type { Content } from '../../content'
import type { Camera } from '../../engine/camera'
import type { RuntimePiece } from '../../engine/items'

/* D0: no hardcoded palette — the minimap follows the live .mat-* tokens. */
const FALLBACK = {
  mat: '#0A5C4B', paper: '#FFF8E8', vermilion: '#FF4A1C',
  marigold: '#FFC21F', bubblegum: '#FF9CC7', sky: '#86D2FF', ink: '#10231E',
}
const cssVar = (name: string, fallback: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback

/** DPR-aware minimap. Redrawn only when camera or pieces changed, inside the shared rAF. */
export const Minimap = React.forwardRef<{ draw: () => void }, {
  camera: Camera
  content: Content
  runtime: React.MutableRefObject<Map<string, RuntimePiece>>
  onJump: (wx: number, wy: number) => void
  compact: boolean
}>(function Minimap({
  camera, content, runtime, onJump, compact,
}, ref) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const boxRef = useRef<{ x: number; y: number; w: number; h: number; vx: number; vy: number; vw: number; vh: number; screen?: { ox: number; oy: number; s: number } }>({ x: 0, y: 0, w: 1, h: 1, vx: 0, vy: 0, vw: 0, vh: 0 })
  const dragging = useRef(false)

  const W = compact ? 128 : 232
  const H = compact ? 88 : 150
  const pad = 6

  const draw = React.useCallback(() => {
    const cv = canvasRef.current
    if (!cv) return
    const dpr = window.devicePixelRatio || 1
    if (cv.width !== W * dpr || cv.height !== H * dpr) { cv.width = W * dpr; cv.height = H * dpr }
    const ctx = cv.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, W, H)

    // target bounds = all pieces + boards + 200
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
    content.boards.forEach(b => { minX = Math.min(minX, b.x); minY = Math.min(minY, b.y); maxX = Math.max(maxX, b.x + b.w); maxY = Math.max(maxY, b.y + b.h) })
    runtime.current.forEach(p => { minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x + p.w); maxY = Math.max(maxY, p.y + p.w * .8) })
    const target = { x: minX - 200, y: minY - 200, w: maxX - minX + 400, h: maxY - minY + 400 }
    const b = boxRef.current
    if (!b.w || b.w === 1) Object.assign(b, { ...target, vx: target.x, vy: target.y, vw: target.w, vh: target.h })
    // ease bounds 12% per frame during cluster changes
    b.vx += (target.x - b.vx) * .12; b.vy += (target.y - b.vy) * .12
    b.vw += (target.w - b.vw) * .12; b.vh += (target.h - b.vh) * .12
    const s = Math.min((W - pad * 2) / b.vw, (H - pad * 2) / b.vh)
    const ox = pad + ((W - pad * 2) - b.vw * s) / 2
    const oy = pad + ((H - pad * 2) - b.vh * s) / 2
    const tx = (x: number) => ox + (x - b.vx) * s
    const ty = (y: number) => oy + (y - b.vy) * s

    const C = {
      mat: cssVar('--mat', FALLBACK.mat),
      paper: cssVar('--paper', FALLBACK.paper),
      vermilion: cssVar('--vermilion', FALLBACK.vermilion),
      marigold: cssVar('--marigold', FALLBACK.marigold),
      bubblegum: cssVar('--bubblegum', FALLBACK.bubblegum),
      sky: cssVar('--sky', FALLBACK.sky),
    }
    ctx.fillStyle = C.mat
    ctx.beginPath(); ctx.roundRect(pad, pad, W - pad * 2, H - pad * 2, 6); ctx.fill()

    runtime.current.forEach(p => {
      const piece = content.pieces.find(q => q.id === p.id)
      if (!piece) return
      ctx.fillStyle = piece.kind === 'note'
        ? ({ marigold: C.marigold, pink: C.bubblegum, sky: C.sky }[piece.data.color || ''] || C.marigold)
        : piece.kind === 'swatch' ? (piece.data.hex || C.paper) : C.paper
      ctx.fillRect(tx(p.x), ty(p.y), Math.max(2, p.w * s), Math.max(2, (piece.kind === 'note' ? p.w : p.w * .72) * s))
    })

    // viewport rect
    const vw = window.innerWidth / camera.k, vh = window.innerHeight / camera.k
    const vx = tx(camera.x), vy = ty(camera.y)
    ctx.strokeStyle = 'rgba(255,248,232,.9)'; ctx.lineWidth = 3
    ctx.strokeRect(vx - 1, vy - 1, vw * s + 2, vh * s + 2)
    ctx.strokeStyle = C.vermilion; ctx.lineWidth = 1.5
    ctx.strokeRect(vx, vy, vw * s, vh * s)
    ctx.fillStyle = 'rgba(255,74,28,.14)'
    ctx.fillRect(vx, vy, vw * s, vh * s)

    boxRef.current.screen = { ox, oy, s }
  }, [W, H, camera, content, runtime])

  useEffect(() => {
    draw()
    const onMat = () => draw()
    window.addEventListener('huaban:mat', onMat)
    return () => window.removeEventListener('huaban:mat', onMat)
  }, [draw])
  React.useImperativeHandle(ref, () => ({ draw }), [draw])

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const sx = e.clientX - r.left, sy = e.clientY - r.top
    const b = boxRef.current
    if (!b.screen) return { x: 0, y: 0 }
    return { x: b.vx + (sx - b.screen.ox) / b.screen.s, y: b.vy + (sy - b.screen.oy) / b.screen.s }
  }

  return (
    <canvas
      ref={canvasRef}
      data-minimap
      width={W} height={H}
      style={{ width: W, height: H, borderRadius: 8, cursor: 'crosshair', touchAction: 'none' }}
      aria-label="小地图，点击可跳转"
      onPointerDown={e => {
        e.currentTarget.setPointerCapture(e.pointerId)
        dragging.current = true
        const p = point(e); onJump(p.x, p.y)
      }}
      onPointerMove={e => { if (dragging.current) { const p = point(e); onJump(p.x, p.y) } }}
      onPointerUp={() => { dragging.current = false }}
      onPointerCancel={() => { dragging.current = false }}
    />
  )
})
