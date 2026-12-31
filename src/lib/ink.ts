import { getStroke } from 'perfect-freehand'

/** p는 [x, y, 필압(0~100)]을 이어 붙인 것 */
export interface Stroke { pen: number; size: number; p: number[] }
/** w: 처음 썼을 때 칸의 폭. 더 좁은 화면에서는 이 비율로 줄여 그린다 */
export interface Ink { w: number; strokes: Stroke[] }

export const PENS = ['검정', '빨강', '파랑', '노랑 형광펜', '분홍 형광펜', '초록 형광펜']
export const isMarker = (pen: number) => pen >= 3

/** 점이 너무 촘촘하면 버려서 저장 용량을 줄인다 */
export function addPoint(p: number[], x: number, y: number, pressure: number) {
  const n = p.length
  if (n && Math.hypot(p[n - 3] - x, p[n - 2] - y) < 1.2) return
  p.push(Math.round(x * 10) / 10, Math.round(y * 10) / 10, Math.round(pressure * 100))
}

export function outline({ pen, size, p }: Stroke): string {
  const points: number[][] = []
  for (let i = 0; i < p.length; i += 3) points.push([p[i], p[i + 1], p[i + 2] / 100])
  const poly = getStroke(points, { size, thinning: isMarker(pen) ? 0 : 0.55, smoothing: 0.5, streamline: 0.35, simulatePressure: false, last: true })
  if (poly.length < 3) return ''
  const f = (v: number) => v.toFixed(1)
  let d = `M${f(poly[0][0])} ${f(poly[0][1])}Q`
  poly.forEach(([x, y], i) => {
    const [nx, ny] = poly[(i + 1) % poly.length]
    d += `${f(x)} ${f(y)} ${f((x + nx) / 2)} ${f((y + ny) / 2)} `
  })
  return d + 'Z'
}

/** 획의 어느 부분이든 (x, y)에서 r 안에 들어오는지 */
export function touches({ p, size }: Stroke, x: number, y: number, r: number): boolean {
  const reach = r + size / 2
  for (let i = 0; i < p.length; i += 3) {
    const j = Math.max(0, i - 3)
    const dx = p[i] - p[j]
    const dy = p[i + 1] - p[j + 1]
    const len = dx * dx + dy * dy
    const t = len ? Math.max(0, Math.min(1, ((x - p[j]) * dx + (y - p[j + 1]) * dy) / len)) : 0
    if (Math.hypot(p[j] + t * dx - x, p[j + 1] + t * dy - y) <= reach) return true
  }
  return false
}

export function bottom(ink: Ink | null): number {
  let y = 0
  for (const s of ink?.strokes ?? []) for (let i = 1; i < s.p.length; i += 3) if (s.p[i] > y) y = s.p[i]
  return y
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** 백업 파일의 펜 글씨를 검사한다. 깨진 획은 버린다. 펜 글씨가 없는 예전 백업이면 null */
export function parseInk(raw: unknown): Record<string, Ink> | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  const out: Record<string, Ink> = {}
  for (const [id, v] of Object.entries(raw)) {
    if (!isNum(v?.w) || v.w <= 0 || !Array.isArray(v.strokes)) continue
    const strokes = (v.strokes as Partial<Stroke>[]).filter((s): s is Stroke =>
      Number.isInteger(s?.pen) && s.pen! >= 0 && s.pen! < PENS.length && isNum(s.size) && s.size > 0 && Array.isArray(s.p) && s.p.length > 0 && s.p.length % 3 === 0 && s.p.every(isNum))
    if (strokes.length) out[id] = { w: v.w, strokes: strokes.map(({ pen, size, p }) => ({ pen, size, p })) }
  }
  return out
}
