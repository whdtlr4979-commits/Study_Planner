import type { Ink } from './ink'
import { paint, type Session } from './sessions'
import type { State } from './state'

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)

/** 키 순서와 상관없이 내용이 같은지 */
export function same(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => same(v, b[i]))
  if (isObj(a) && isObj(b)) return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => same(a[k], b[k]))
  return false
}

const byKey = (list: unknown): Map<string, unknown> =>
  new Map(Array.isArray(list) ? list.map((v) => [isObj(v) && typeof v.id === 'string' ? v.id : JSON.stringify(v), v]) : [])

/**
 * 마지막으로 맞춘 내용(base)을 기준으로 이 기기(local)와 드라이브(remote)에서 바뀐 것을 합친다.
 * 같은 것을 양쪽에서 다르게 고쳤으면 이 기기 것을, 한쪽에서 지우고 한쪽에서 고쳤으면 고친 것을 남긴다.
 */
export function merge3(base: unknown, local: unknown, remote: unknown): unknown {
  if (same(local, remote) || same(local, base)) return remote
  if (same(remote, base) || remote === undefined) return local
  if (local === undefined) return remote
  if (Array.isArray(local) && Array.isArray(remote)) {
    const [b, l, r] = [byKey(base), byKey(local), byKey(remote)]
    // 드라이브 순서를 먼저 따라야 기기끼리 순서를 두고 계속 고쳐 쓰지 않는다
    return [...new Set([...r.keys(), ...l.keys()])].map((k) => merge3(b.get(k), l.get(k), r.get(k))).filter((v) => v !== undefined)
  }
  if (isObj(local) && isObj(remote)) {
    const b = isObj(base) ? base : {}
    const out: Obj = {}
    for (const k of new Set([...Object.keys(remote), ...Object.keys(local)])) {
      const v = merge3(b[k], local[k], remote[k])
      if (v !== undefined) out[k] = v
    }
    return out
  }
  return local
}

/** 두 기기의 기록을 합치다 겹친 시간은 나중에 시작한 것으로 덮어 겹치지 않게 만든다 */
export function untangle(sessions: Session[]): Session[] {
  const sorted = sessions.filter((s) => s.end > s.start).sort((a, b) => a.start - b.start)
  if (sorted.every((s, i) => !i || sorted[i - 1].end <= s.start)) return sorted
  return sorted.reduce<Session[]>((list, s) => paint(list, s.start, s.end, s.subjectId), [])
}

/** 재고 있는 타이머는 기기마다 따로 둔다 */
export const withoutTimer = (s: State): State => ({ ...s, timer: null })
export function mergeState(base: State, local: State, remote: State): State {
  const merged = merge3(base, local, remote) as State
  return { ...merged, sessions: untangle(merged.sessions) }
}

export type InkMap = Record<string, Ink>
export const mergeInk = (base: InkMap, local: InkMap, remote: InkMap): InkMap =>
  Object.fromEntries(Object.entries(merge3(base, local, remote) as InkMap).filter(([, ink]) => ink.strokes.length))

/** 펜 글씨는 커서 달마다 파일을 나눈다 */
export const inkFile = (id: string) => `ink-${id.match(/\d{4}-\d{2}/)?.[0] ?? 'etc'}.json`
