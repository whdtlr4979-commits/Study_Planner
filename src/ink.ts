import { useEffect, useSyncExternalStore } from 'react'
import { openStore } from './db'
import type { Ink } from './lib/ink'
import { mergeInk, same, type InkMap } from './lib/merge'
import { notify } from './store'

// 펜 글씨는 용량이 커서 localStorage 대신 IndexedDB에 칸마다 따로 저장한다
const run = openStore('solplan', 'ink')

export interface Tool { on: boolean; pen: number; eraser: boolean; thick: boolean; finger: boolean }
const PEN_SEEN = 'solplan:pen'
const penSeen = () => { try { return localStorage.getItem(PEN_SEEN) === '1' } catch { return false } }

const cache = new Map<string, Ink | null>()
// 펜을 한 번도 안 쓴 기기에서는 손가락으로도 쓸 수 있게 시작한다
let tool: Tool = { on: false, pen: 0, eraser: false, thick: false, finger: !penSeen() }
let history: [string, Ink | null][] = []
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => { listeners.delete(l) }
}

async function load(id: string) {
  if (cache.has(id)) return
  const found = await run<Ink>('readonly', (s) => s.get(id)).catch(() => undefined)
  if (cache.has(id)) return
  cache.set(id, found ?? null)
  if (found) emit()
}
let changed = () => {}
/** 펜 글씨가 바뀔 때마다 부른다 */
export const onInkChange = (fn: () => void) => { changed = fn }
function save(id: string, ink: Ink | null) {
  cache.set(id, ink)
  emit()
  changed()
  run('readwrite', (s) => { if (ink) s.put(ink, id); else s.delete(id) }).catch(() => notify('펜 글씨를 저장하지 못했어요. 저장 공간을 비우거나 시크릿 모드를 꺼 주세요.'))
}

export function useInk(id: string): Ink | null {
  useEffect(() => { load(id) }, [id])
  return useSyncExternalStore(subscribe, () => cache.get(id) ?? null)
}
export const useTool = () => useSyncExternalStore(subscribe, () => tool)
export const useCanUndo = () => useSyncExternalStore(subscribe, () => history.length > 0)
export const getTool = () => tool
export function setTool(n: Partial<Tool>) {
  tool = { ...tool, ...n }
  emit()
}
/** 펜이 처음 닿으면 그때부터 손바닥이나 손가락은 글씨로 치지 않는다 */
export function sawPen() {
  if (penSeen()) return
  try { localStorage.setItem(PEN_SEEN, '1') } catch { /* 저장 못 해도 이번에는 적용된다 */ }
  setTool({ finger: false })
}

/** 불러오기가 끝난 칸만 바꾼다. 그래야 저장된 글씨를 빈 칸으로 덮어쓰지 않는다 */
export const inkReady = (id: string) => cache.has(id)
export function setInk(id: string, ink: Ink | null) {
  history = [...history.slice(-49), [id, cache.get(id) ?? null]]
  save(id, ink?.strokes.length ? ink : null)
}
export function undoInk() {
  const last = history.at(-1)
  if (!last) return
  history = history.slice(0, -1)
  save(...last)
}

export async function allInk(): Promise<Record<string, Ink>> {
  const [keys, values] = await Promise.all([run('readonly', (s) => s.getAllKeys()), run<Ink[]>('readonly', (s) => s.getAll())])
  return Object.fromEntries((keys ?? []).map((k, i) => [String(k), values![i]]))
}
export async function replaceInk(all: Record<string, Ink>) {
  await run('readwrite', (s) => {
    s.clear()
    for (const [id, ink] of Object.entries(all)) s.put(ink, id)
  })
  cache.clear()
  for (const [id, ink] of Object.entries(all)) cache.set(id, ink)
  history = []
  emit()
  changed()
}
/** 드라이브에서 온 글씨를 반영한다. 그 사이에 새로 쓴 획은 지키면서 합친다 */
export async function applyInk(before: InkMap, after: InkMap) {
  const next: [string, Ink | null][] = []
  for (const id of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (same(before[id], after[id])) continue
    const now: InkMap = {}
    const current = cache.has(id) ? cache.get(id) : before[id]
    if (current) now[id] = current
    const pick = (m: InkMap): InkMap => (m[id] ? { [id]: m[id] } : {})
    next.push([id, mergeInk(pick(before), now, pick(after))[id] ?? null])
  }
  for (const [id, ink] of next) cache.set(id, ink)
  history = history.filter(([id]) => !next.some(([n]) => n === id))
  emit()
  await run('readwrite', (s) => { for (const [id, ink] of next) if (ink) s.put(ink, id); else s.delete(id) })
}
