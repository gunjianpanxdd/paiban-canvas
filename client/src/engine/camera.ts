/* Camera state, screen/world transforms, fit, inertia, and GSAP fly.
   Hand-written per prompt.zh-CN.md — no camera / gesture library.
   Fast state mutates here; React only sees rounded zoom %. */

import gsap from 'gsap'

export interface Vec { x: number; y: number }
export interface Rect { x: number; y: number; w: number; h: number }
export interface SafeRect { left: number; right: number; top: number; bottom: number }

export const MIN_K = 0.08
export const MAX_K = 2.5
const REDUCED = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export class Camera {
  /** World coordinate shown at screen origin (0,0). */
  x = 0
  y = 0
  k = 1

  private vx = 0
  private vy = 0
  private tween: gsap.core.Tween | null = null
  private bounds: Rect = { x: -1200, y: -1200, w: 6200, h: 4600 }

  setBounds(r: Rect) { this.bounds = r }

  screenToWorld(sx: number, sy: number): Vec {
    return { x: sx / this.k + this.x, y: sy / this.k + this.y }
  }
  worldToScreen(wx: number, wy: number): Vec {
    return { x: (wx - this.x) * this.k, y: (wy - this.y) * this.k }
  }
  center(): Vec {
    return { x: this.x + window.innerWidth / (2 * this.k), y: this.y + window.innerHeight / (2 * this.k) }
  }

  /** Zoom keeping the world point under a screen position fixed. */
  zoomAt(sx: number, sy: number, factor: number) {
    this.stopTween()
    const before = this.screenToWorld(sx, sy)
    this.k = Math.min(MAX_K, Math.max(MIN_K, this.k * factor))
    this.x = before.x - sx / this.k
    this.y = before.y - sy / this.k
    this.clamp()
  }

  zoomCenter(factor: number) { this.zoomAt(window.innerWidth / 2, window.innerHeight / 2, factor) }

  /** Pan in screen pixels. */
  pan(dx: number, dy: number) {
    this.stopTween()
    this.x -= dx / this.k
    this.y -= dy / this.k
    this.clamp()
  }

  /** Pan in world units (minimap, keyboard). */
  panWorld(dx: number, dy: number) {
    this.stopTween()
    this.x += dx
    this.y += dy
    this.clamp()
  }

  /** Release velocity in px/ms, capped at 3 px/ms; friction 0.94 / frame. */
  fling(vx: number, vy: number) {
    if (REDUCED) return
    this.vx = Math.max(-3, Math.min(3, vx))
    this.vy = Math.max(-3, Math.min(3, vy))
  }

  step(dtMs: number) {
    if (this.vx || this.vy) {
      const frames = Math.max(1, dtMs / 16.67)
      this.x -= (this.vx * frames) / this.k
      this.y -= (this.vy * frames) / this.k
      const f = Math.pow(0.94, frames)
      this.vx *= f
      this.vy *= f
      if (Math.abs(this.vx) < 0.02) this.vx = 0
      if (Math.abs(this.vy) < 0.02) this.vy = 0
      this.clamp()
    }
  }

  stopTween() {
    this.tween?.kill()
    this.tween = null
  }

  stop() { this.stopTween(); this.vx = 0; this.vy = 0 }

  clamp() {
    const pad = 1200
    const b = this.bounds
    const c = this.center()
    const minX = b.x - pad, maxX = b.x + b.w + pad
    const minY = b.y - pad, maxY = b.y + b.h + pad
    const cx = Math.min(maxX, Math.max(minX, c.x))
    const cy = Math.min(maxY, Math.max(minY, c.y))
    this.x += cx - c.x
    this.y += cy - c.y
  }

  /** Fit a world rect into a safe screen rectangle. */
  fit(rect: Rect, safe: SafeRect, animate = true) {
    const availW = Math.max(120, window.innerWidth - safe.left - safe.right)
    const availH = Math.max(120, window.innerHeight - safe.top - safe.bottom)
    const k = Math.min(MAX_K, Math.max(MIN_K, Math.min(availW / rect.w, availH / rect.h)))
    const cx = rect.x + rect.w / 2
    const cy = rect.y + rect.h / 2
    const sx = safe.left + availW / 2
    const sy = safe.top + availH / 2
    const target: CameraState = {
      x: cx - sx / k,
      y: cy - sy / k,
      k,
    }
    if (animate && !REDUCED) this.fly(target, Math.hypot(rect.w, rect.h))
    else { this.stop(); this.x = target.x; this.y = target.y; this.k = target.k }
  }

  centerOn(wx: number, wy: number, k = this.k, animate = true) {
    const target: CameraState = { x: wx - window.innerWidth / (2 * k), y: wy - window.innerHeight / (2 * k), k }
    if (animate && !REDUCED) this.fly(target, Math.hypot(wx - this.center().x, wy - this.center().y))
    else { this.stop(); this.x = target.x; this.y = target.y; this.k = k }
  }

  /** GSAP power2.inOut on t; lerp center linearly, lerp log(k), add mid-flight dip. */
  fly(target: CameraState, distance: number) {
    this.stopTween()
    this.vx = 0; this.vy = 0
    const start: CameraState = { x: this.x, y: this.y, k: this.k }
    const startCenter = { x: start.x + window.innerWidth / (2 * start.k), y: start.y + window.innerHeight / (2 * start.k) }
    const endCenter = { x: target.x + window.innerWidth / (2 * target.k), y: target.y + window.innerHeight / (2 * target.k) }
    const logK0 = Math.log(start.k), logK1 = Math.log(target.k)
    const dip = Math.min(0.35, distance / 8000)
    const duration = 0.6 + 0.5 * Math.min(1, distance / 2500)
    const p = { t: 0 }
    this.tween = gsap.to(p, {
      t: 1, duration, ease: 'power2.inOut',
      onUpdate: () => {
        const t = p.t
        const cxp = startCenter.x + (endCenter.x - startCenter.x) * t
        const cyp = startCenter.y + (endCenter.y - startCenter.y) * t
        const k = Math.exp(logK0 + (logK1 - logK0) * t) * (1 - dip * Math.sin(Math.PI * t))
        this.k = Math.min(MAX_K, Math.max(MIN_K, k))
        this.x = cxp - window.innerWidth / (2 * this.k)
        this.y = cyp - window.innerHeight / (2 * this.k)
        this.clamp()
      },
      onComplete: () => { this.tween = null },
    })
  }

  writeTo(el: HTMLElement | null) {
    if (!el) return
    el.style.transform = `translate3d(${(-this.x * this.k).toFixed(2)}px, ${(-this.y * this.k).toFixed(2)}px, 0) scale(${this.k.toFixed(5)})`
  }
}

export interface CameraState { x: number; y: number; k: number }

/** Velocity from the last 80ms of pointer samples (px/ms). */
export function sampleVelocity(samples: { x: number; y: number; t: number }[]): Vec {
  if (samples.length < 2) return { x: 0, y: 0 }
  const now = samples[samples.length - 1].t
  const recent = samples.filter(s => now - s.t <= 80)
  const first = recent[0] ?? samples[0]
  const last = samples[samples.length - 1]
  const dt = Math.max(1, last.t - first.t)
  return { x: (last.x - first.x) / dt, y: (last.y - first.y) / dt }
}
