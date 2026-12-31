import { useSyncExternalStore } from 'react'
import { initialState, parseState, type State } from './lib/state'

const KEY = 'solplan'
const BROKEN_KEY = 'solplan:broken'

export interface Toast { text: string; undo?: () => void }
interface Snapshot { state: State; toast: Toast | null; saveFailed: boolean }

let snap: Snapshot = { state: load(), toast: null, saveFailed: false }
const listeners = new Set<() => void>()
let saveTimer: number | undefined
let toastTimer: number | undefined

function load(): State {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(KEY)
    if (raw) {
      const state = parseState(JSON.parse(raw))
      if (state) return state
    }
  } catch { /* 아래에서 새로 시작한다 */ }
  // 읽지 못한 기록은 덮어쓰지 않고 따로 남겨 둔다
  if (raw) try { localStorage.setItem(BROKEN_KEY, raw) } catch { /* 공간 부족 */ }
  return initialState()
}

function set(next: Partial<Snapshot>) {
  snap = { ...snap, ...next }
  listeners.forEach((l) => l())
}

function flush() {
  if (saveTimer === undefined) return
  clearTimeout(saveTimer)
  saveTimer = undefined
  try {
    localStorage.setItem(KEY, JSON.stringify(snap.state))
    if (snap.saveFailed) set({ saveFailed: false })
  } catch {
    set({ saveFailed: true })
  }
}

let changed = () => {}
/** 이 기기에서 기록이 바뀔 때마다 부른다 */
export const onStateChange = (fn: () => void) => { changed = fn }

function commit(state: State, toast: Toast | null) {
  clearTimeout(toastTimer)
  clearTimeout(saveTimer)
  saveTimer = window.setTimeout(flush, 200)
  set({ state, toast })
  changed()
  if (toast) toastTimer = window.setTimeout(() => set({ toast: null }), 6000)
}

/** 상태를 바꾼다. message를 주면 되돌리기 버튼이 있는 알림을 띄운다. onUndo는 상태 밖의 것을 함께 되돌릴 때 쓴다. */
export function update(fn: (s: State) => State, message?: string, onUndo?: () => void) {
  const before = snap.state
  const next = fn(before)
  if (next === before) return
  commit(next, message ? { text: message, undo: () => { commit(before, null); onUndo?.() } } : null)
}

/** 드라이브에서 온 기록을 반영한다. 되돌리기가 방금 온 기록까지 지우지 않게 알림은 닫는다 */
export function applyState(state: State) {
  clearTimeout(saveTimer)
  saveTimer = window.setTimeout(flush, 200)
  set({ state, toast: null })
}
export function resetState() {
  applyState(initialState())
  flush()
}

export function notify(text: string) {
  clearTimeout(toastTimer)
  set({ toast: { text } })
  toastTimer = window.setTimeout(() => set({ toast: null }), 6000)
}

// 같은 브라우저의 다른 탭에서 바뀐 내용을 반영한다
window.addEventListener('storage', (e) => {
  if (e.key !== KEY || !e.newValue) return
  try {
    const state = parseState(JSON.parse(e.newValue))
    if (!state) return
    clearTimeout(saveTimer)
    saveTimer = undefined
    set({ state, toast: null })
  } catch { /* 다른 탭의 값이 깨졌으면 무시 */ }
})
window.addEventListener('pagehide', flush)
document.addEventListener('visibilitychange', () => document.hidden && flush())

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => { listeners.delete(l) }
}
export const useStore = () => useSyncExternalStore(subscribe, () => snap)
export const getState = () => snap.state
