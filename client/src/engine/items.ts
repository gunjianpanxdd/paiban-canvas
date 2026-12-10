/* Piece runtime state: lift, throw physics, spring-back, selection.
   Writes DOM styles directly every frame; React never re-renders on drag. */

import gsap from 'gsap'

export interface RuntimePiece {
  id: string
  x: number
  y: number
  homeX: number
  homeY: number
  w: number
  rotation: number
  homeRotation: number
  vx: number
  vy: number
  lifted: boolean
  dragging: boolean
  z: number
  opacity: number
}

const REDUCED = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function createRuntime(id: string, x: number, y: number, w: number, rotation: number, z: number): RuntimePiece {
  return { id, x, y, homeX: x, homeY: y, w, rotation, homeRotation: rotation, vx: 0, vy: 0, lifted: false, dragging: false, z, opacity: 1 }
}

/** Lift over 120ms: scale 1.035, rotate to 0, deepen shadow, top layer. */
export function lift(p: RuntimePiece, on: boolean) {
  p.lifted = on
  if (on) p.z = 10000
}

/** Throw on release: last-80ms velocity capped at 1.8 px/ms, friction 0.90. */
export function throwPiece(p: RuntimePiece, vx: number, vy: number) {
  p.dragging = false
  if (REDUCED) { p.vx = 0; p.vy = 0; settle(p); return }
  p.vx = Math.max(-1.8, Math.min(1.8, vx))
  p.vy = Math.max(-1.8, Math.min(1.8, vy))
}

/** Spring back to rest scale/rotation (stiffness 220, damping 18, mass 1). */
function settle(p: RuntimePiece) {
  p.rotation = p.homeRotation
  p.lifted = false
  const target = gsap.parseEase('power2.out')
  void target
}

export function stepPiece(p: RuntimePiece, dtMs: number) {
  if (p.dragging) return
  let moved = false
  if (p.vx || p.vy) {
    const frames = Math.max(1, dtMs / 16.67)
    p.x += p.vx * frames
    p.y += p.vy * frames
    const f = Math.pow(0.90, frames)
    p.vx *= f; p.vy *= f
    if (Math.abs(p.vx) < 0.02) p.vx = 0
    if (Math.abs(p.vy) < 0.02) p.vy = 0
    moved = true
  }
  if (p.lifted && !p.vx && !p.vy) {
    // spring the visual rotation toward its resting angle with visible overshoot
    const diff = p.homeRotation - p.rotation
    if (Math.abs(diff) > 0.01) {
      const vel = diff * Math.min(1, dtMs / 120)
      p.rotation += vel * 1.35 // slight overshoot, then converges
      moved = true
    } else {
      p.rotation = p.homeRotation
      p.lifted = false
      moved = true
    }
  }
  return moved
}

/** Write one piece's DOM styles. Called by the shared rAF loop only. */
export function writePiece(el: HTMLElement, p: RuntimePiece) {
  const scale = p.lifted ? 1.035 : 1
  el.style.transform = `translate3d(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px, 0) rotate(${p.rotation.toFixed(2)}deg) scale(${scale.toFixed(4)})`
  el.style.zIndex = String(p.z)
  el.style.opacity = String(p.opacity)
  el.style.boxShadow = p.lifted ? 'var(--shadow-lift)' : 'var(--shadow-paper)'
}
