import { useSyncExternalStore } from 'react'
import { openStore } from './db'
import { download, goToGoogle, hasToken, dropToken, listFiles, LOGIN_REQUIRED, NeedLogin, reconnectQuietly, removeFile, returnFromGoogle, Told, upload, whoAmI, type Account, type DriveFile } from './google'
import { allInk, applyInk, onInkChange, replaceInk } from './ink'
import { parseInk } from './lib/ink'
import { inkFile, mergeInk, mergeState, same, withoutTimer, type InkMap } from './lib/merge'
import { initialState, parseState, type State } from './lib/state'
import { stopTimer } from './lib/timer'
import { applyState, getState, onStateChange, resetState, update } from './store'

const ACCOUNT = 'solplan:account'
const STATE_FILE = 'solplan.json'
/** 파일마다 드라이브와 마지막으로 맞춘 내용. 다음에 합칠 때 기준이 된다 */
interface Synced<T> { base: T; tag: string }
const db = openStore('solplan-sync', 'files')

interface Snapshot {
  account: Account | null
  /** 처음 로그인해서 기록을 불러오는 중 */
  entering: boolean
  /** 로그인하기 전에 이 기기에 있던 기록을 어떻게 할지 물어봐야 한다 */
  asking: boolean
  connected: boolean
  saving: boolean
  lastSaved: number | null
  error: string | null
}
let snap: Snapshot = { account: null, entering: false, asking: false, connected: false, saving: false, lastSaved: null, error: null }
const listeners = new Set<() => void>()
const set = (n: Partial<Snapshot>) => {
  snap = { ...snap, ...n }
  listeners.forEach((l) => l())
}
export const useSync = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l) } }, () => snap)

/** 파일 하나를 드라이브와 맞춘다. copies가 여럿이면(동시에 만들어진 경우) 하나로 합친다 */
async function syncFile<T>(name: string, copies: DriveFile[], empty: T, o: {
  parse: (raw: unknown) => T | null
  local: () => T | Promise<T>
  merge: (base: T, local: T, remote: T) => T
  apply: (before: T, after: T) => void | Promise<void>
}) {
  const known = await db<Synced<T>>('readonly', (s) => s.get(name))
  const remotes: T[] = []
  for (const f of copies) {
    if (known && copies.length === 1 && f.md5Checksum === known.tag) { remotes.push(known.base); continue }
    const text = await download(f.id)
    if (!text) continue
    const raw = JSON.parse(text)
    const parsed = raw?.version > 1 ? null : o.parse(raw)
    // 읽지 못하는 기록을 이 기기 것으로 덮어쓰지 않는다
    if (parsed === null) throw new Told('드라이브의 기록을 읽지 못했어요. 앱을 새로고침해 주세요.')
    remotes.push(parsed)
  }
  const local = (await o.local()) as T
  let merged = local
  remotes.forEach((remote, i) => { merged = i ? o.merge(empty, merged, remote) : o.merge(known?.base ?? empty, local, remote) })
  if (!same(merged, local)) await o.apply(local, merged)
  let tag = copies[0]?.md5Checksum ?? ''
  if (remotes.length ? copies.length > 1 || !same(merged, remotes[0]) : !same(merged, empty)) tag = (await upload(name, copies[0]?.id, JSON.stringify(merged))).md5Checksum
  if (tag && tag !== known?.tag) await db('readwrite', (s) => { s.put({ base: merged, tag }, name) })
  for (const f of copies.slice(1)) await removeFile(f.id)
}

async function syncAll() {
  const files = await listFiles()
  const named = (name: string) => files.filter((f) => f.name === name)
  await syncFile<State>(STATE_FILE, named(STATE_FILE), withoutTimer(initialState()), {
    parse: (raw) => { const s = parseState(raw); return s && withoutTimer(s) },
    local: () => withoutTimer(getState()),
    merge: mergeState,
    apply: (_, after) => applyState({ ...after, timer: getState().timer }),
  })
  const group = async () => {
    const out: Record<string, InkMap> = {}
    for (const [id, ink] of Object.entries(await allInk())) (out[inkFile(id)] ??= {})[id] = ink
    return out
  }
  const known = (await db('readonly', (s) => s.getAllKeys())) ?? []
  const names = new Set([...files.map((f) => f.name), ...Object.keys(await group()), ...known.map(String)].filter((n) => n.startsWith('ink-')))
  for (const name of names) {
    await syncFile<InkMap>(name, named(name), {}, { parse: parseInk, local: async () => (await group())[name] ?? {}, merge: mergeInk, apply: applyInk })
  }
}

let running: Promise<boolean> | null = null
let again = false
let timer: number | undefined
/** 드라이브와 맞춘다. 성공하면 true. 이미 하고 있으면 끝난 뒤 한 번 더 한다 */
export function sync(): Promise<boolean> {
  if (running) { again = true; return running }
  if (!snap.account && !snap.entering) return Promise.resolve(false)
  if (!hasToken()) { if (snap.connected) set({ connected: false }); return Promise.resolve(false) }
  clearTimeout(timer)
  timer = undefined
  running = (async () => {
    set({ saving: true })
    try {
      // 같은 브라우저의 여러 탭이 동시에 맞추지 않게 한다
      do { again = false; await navigator.locks.request('solplan-sync', syncAll) } while (again)
      set({ saving: false, lastSaved: Date.now(), error: null })
      return true
    } catch (e) {
      console.warn(e)
      set({ saving: false, connected: hasToken(), error: e instanceof Told ? e.message : e instanceof NeedLogin ? null : '구글에 저장하지 못했어요. 인터넷을 확인해 주세요. 기록은 이 기기에 남아 있어요.' })
      return false
    } finally { running = null }
  })()
  return running
}
const soon = () => {
  if (running) { again = true; return }
  if (snap.account) timer ??= window.setTimeout(() => { timer = undefined; sync() }, 3000)
}

const hasLocalRecords = async () => !same({ ...withoutTimer(getState()), settings: null }, { ...initialState(), settings: null }) || Object.keys(await allInk()).length > 0

let candidate: Account | null = null
async function enter() {
  set({ entering: true, asking: false, error: null })
  if (!(await sync())) return set({ entering: false, error: snap.error ?? '기록을 불러오지 못했어요. 다시 로그인해 주세요.' })
  localStorage.setItem(ACCOUNT, JSON.stringify(candidate))
  set({ account: candidate, entering: false, connected: true })
}
/** 로그인하기 전 기록을 내 기록에 합치거나, 따로 치워 두고 시작한다 */
export async function chooseLocalRecords(mine: boolean) {
  if (!mine) {
    const kept = { state: getState(), ink: await allInk() }
    await db('readwrite', (s) => { s.put(kept, `before-login-${Date.now()}`) })
    resetState()
    await replaceInk({})
  }
  await enter()
}

export async function startSync() {
  if (!LOGIN_REQUIRED) return
  try { snap = { ...snap, account: JSON.parse(localStorage.getItem(ACCOUNT) ?? 'null') } } catch { /* 다시 로그인하면 된다 */ }
  const back = returnFromGoogle()
  set({ connected: hasToken() && !!snap.account, error: back?.error ?? null, entering: !snap.account && hasToken() })
  onStateChange(soon)
  onInkChange(soon)
  const wake = () => {
    if (document.hidden) { if (timer) sync() } else if (snap.account && !snap.entering) { if (hasToken()) sync(); else { set({ connected: false }); reconnectQuietly(snap.account.email) } }
  }
  document.addEventListener('visibilitychange', wake)
  window.addEventListener('online', wake)
  setInterval(() => !document.hidden && snap.account && sync(), 60_000)

  if (!hasToken()) return wake()
  try {
    // 방금 구글에서 돌아왔으면 학교 계정인지, 이 기기에 로그인한 그 학생인지 확인한다
    if (back?.ok || !snap.account) {
      candidate = await whoAmI()
      if (snap.account && snap.account.sub !== candidate.sub) {
        dropToken()
        throw new Told(`이 기기는 ${snap.account.email} 계정으로 쓰고 있어요. 다른 계정을 쓰려면 설정에서 먼저 로그아웃하세요.`)
      }
    }
    if (snap.account) await sync()
    else if (await hasLocalRecords()) set({ asking: true, entering: false })
    else await enter()
  } catch (e) {
    console.warn(e)
    set({ entering: false, connected: hasToken() && !!snap.account, error: e instanceof Told ? e.message : '구글 계정을 확인하지 못했어요. 다시 시도해 주세요.' })
  }
}

export const login = () => goToGoogle(snap.account?.email)
/** 이 기기에서 기록을 지우고 나간다. 드라이브의 기록은 그대로 있다 */
export async function logout(force = false): Promise<boolean> {
  update((s) => (s.timer ? stopTimer(s, Date.now()) : s))
  if (!force && !(await sync())) return false
  clearTimeout(timer)
  localStorage.removeItem(ACCOUNT)
  set({ account: null, connected: false, error: null })
  dropToken()
  resetState()
  await replaceInk({})
  await db('readwrite', (s) => {
    const all = s.getAllKeys()
    all.onsuccess = () => all.result.forEach((k) => { if (!String(k).startsWith('before-login')) s.delete(k) })
  })
  location.hash = ''
  return true
}
