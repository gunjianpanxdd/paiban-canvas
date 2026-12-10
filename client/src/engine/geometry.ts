/* Line overlay geometry: anchor points, SVG path, hit testing.
   Solid = causal relation, dashed = reference. */

export interface LineData {
  id: string
  from: string
  to: string
  style: 'solid' | 'dashed'
  fromAnchor?: Anchor
  toAnchor?: Anchor
  label?: string
}

export const lineId = (from: string, to: string) => `line-${from}-${to}`

/** Midpoint of a cubic bezier at t=0.5, for the label badge. */
export function lineMidpoint(
  a: { x: number; y: number }, ca: { x: number; y: number },
  cb: { x: number; y: number }, b: { x: number; y: number },
): { x: number; y: number } {
  return {
    x: (a.x + 3 * ca.x + 3 * cb.x + b.x) / 8,
    y: (a.y + 3 * ca.y + 3 * cb.y + b.y) / 8,
  }
}

/** Control points of the same cubic, so callers can place labels/handles. */
export function lineControls(
  a: { x: number; y: number }, anchorA: Anchor,
  b: { x: number; y: number }, anchorB: Anchor,
): { c1: { x: number; y: number }; c2: { x: number; y: number } } {
  const pull = Math.max(60, Math.min(240, Math.hypot(b.x - a.x, b.y - a.y) * .35))
  const dir = (s: Anchor) => ({ top: [0, -1], right: [1, 0], bottom: [0, 1], left: [-1, 0] }[s] as [number, number])
  const da = dir(anchorA), db = dir(anchorB)
  return { c1: { x: a.x + da[0] * pull, y: a.y + da[1] * pull }, c2: { x: b.x + db[0] * pull, y: b.y + db[1] * pull } } }

export const ANCHORS = ['top', 'right', 'bottom', 'left'] as const
export type Anchor = typeof ANCHORS[number]

export function anchorPoint(
  piece: { x: number; y: number; w: number; h: number },
  anchor: Anchor,
): { x: number; y: number } {
  switch (anchor) {
    case 'top': return { x: piece.x + piece.w / 2, y: piece.y }
    case 'right': return { x: piece.x + piece.w, y: piece.y + piece.h / 2 }
    case 'bottom': return { x: piece.x + piece.w / 2, y: piece.y + piece.h }
    case 'left': return { x: piece.x, y: piece.y + piece.h / 2 }
  }
}

export function nearestAnchor(
  piece: { x: number; y: number; w: number; h: number },
  world: { x: number; y: number },
): Anchor {
  let best: Anchor = 'top'
  let bestD = Infinity
  ANCHORS.forEach(a => {
    const p = anchorPoint(piece, a)
    const d = Math.hypot(p.x - world.x, p.y - world.y)
    if (d < bestD) { bestD = d; best = a }
  })
  return best
}

/** Smooth cubic between two anchors, bulging outward from each piece. */
export function linePath(
  a: { x: number; y: number }, anchorA: Anchor,
  b: { x: number; y: number }, anchorB: Anchor,
): string {
  const { c1, c2 } = lineControls(a, anchorA, b, anchorB)
  return `M ${a.x} ${a.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${b.x} ${b.y}`
}
