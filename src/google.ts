// 구글 로그인과 드라이브. 서버가 없으므로 브라우저가 구글과 직접 주고받는다.
const CLIENT_ID: string = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? ''
export const DOMAIN: string = import.meta.env.VITE_LOGIN_DOMAIN ?? ''
/** 클라이언트 ID를 넣기 전에는 로그인 없이 이 기기에만 저장한다 */
export const LOGIN_REQUIRED = CLIENT_ID !== ''

// 앱 전용 공간만 쓴다. 학생의 다른 드라이브 파일은 볼 수 없다
const DRIVE = 'https://www.googleapis.com/auth/drive.appdata'
const PENDING = 'solplan:auth'
const TOKEN = 'solplan:token'

export interface Account { sub: string; email: string; name: string }
interface Token { value: string; until: number }
interface Pending { nonce: string; hash: string; silent: boolean; at: number }

const read = <T>(store: Storage, key: string): T | null => {
  try { return JSON.parse(store.getItem(key) ?? 'null') } catch { return null }
}
let token = LOGIN_REQUIRED ? read<Token>(sessionStorage, TOKEN) : null
export const hasToken = () => !!token && Date.now() < token.until
export function dropToken() {
  token = null
  sessionStorage.removeItem(TOKEN)
}

/** 구글 화면으로 간다. hint가 있으면 묻지 않고 바로 돌아오는 방식으로 다시 연결한다 */
export function goToGoogle(hint?: string, silent = false) {
  const pending: Pending = { nonce: crypto.randomUUID(), hash: location.hash, silent, at: Date.now() }
  localStorage.setItem(PENDING, JSON.stringify(pending))
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  url.search = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: location.origin + location.pathname,
    response_type: 'token',
    scope: `openid email profile ${DRIVE}`,
    hd: DOMAIN,
    state: pending.nonce,
    ...(hint && { login_hint: hint }),
    ...(silent ? { prompt: 'none' } : hint ? {} : { prompt: 'select_account' }),
  }).toString()
  location.assign(url)
}

/** 조용히 다시 연결해도 되는지. 방금 실패했으면 되풀이하지 않는다 */
export async function reconnectQuietly(hint: string) {
  const last = read<Pending>(localStorage, PENDING)
  if (!navigator.onLine || (last && Date.now() - last.at < 10 * 60_000)) return
  // 구글에 닿지 않는 인터넷이면 오류 화면으로 나가지 않도록 먼저 확인한다
  try { await fetch('https://accounts.google.com/generate_204', { mode: 'no-cors', cache: 'no-store', signal: AbortSignal.timeout(4000) }) } catch { return }
  if (!document.hidden && !busyTyping()) goToGoogle(hint, true)
}
const busyTyping = () => !!document.querySelector('dialog[open], .ink-bar') || !!document.activeElement?.matches('input, textarea, select')

const ERRORS: Record<string, string> = {
  access_denied: '구글에서 허용하지 않아 로그인하지 못했어요.',
}
/** 구글에서 돌아온 주소를 읽고 정리한다. 앱을 그리기 전에 한 번 부른다 */
export function returnFromGoogle(): { ok: boolean; error?: string } | null {
  const p = new URLSearchParams(location.hash.slice(1))
  const state = p.get('state')
  if (!LOGIN_REQUIRED || !state || !(p.has('access_token') || p.has('error'))) return null
  const pending = read<Pending>(localStorage, PENDING)
  const mine = pending?.nonce === state
  history.replaceState(null, '', location.pathname + (mine ? pending.hash : ''))
  // 이 기기에서 시작한 로그인이 아니면 받지 않는다
  if (!mine) return { ok: false, error: '로그인을 다시 시도해 주세요.' }
  const value = p.get('access_token')
  if (!value) return { ok: false, error: pending.silent ? undefined : ERRORS[p.get('error')!] ?? '로그인하지 못했어요. 다시 시도해 주세요.' }
  localStorage.removeItem(PENDING)
  if (!p.get('scope')?.split(' ').includes(DRIVE)) return { ok: false, error: '기록을 저장하려면 구글 화면에서 드라이브 저장을 체크해 주세요.' }
  token = { value, until: Date.now() + (Number(p.get('expires_in')) - 60) * 1000 }
  sessionStorage.setItem(TOKEN, JSON.stringify(token))
  return { ok: true }
}

export class NeedLogin extends Error {}
export class Told extends Error {}

async function call(url: string, init: RequestInit = {}): Promise<Response> {
  if (!hasToken()) throw new NeedLogin()
  const res = await fetch(url, { ...init, cache: 'no-store', headers: { ...init.headers, Authorization: `Bearer ${token!.value}` } })
  if (res.ok) return res
  if (res.status === 401) { dropToken(); throw new NeedLogin() }
  const reason = await res.json().then((j) => j?.error?.errors?.[0]?.reason, () => '')
  if (reason === 'storageQuotaExceeded') throw new Told('구글 드라이브 용량이 가득 차서 저장하지 못했어요.')
  if (reason === 'domainPolicy') throw new Told('학교에서 드라이브 앱 사용을 막아 두어 저장하지 못했어요. 선생님께 알려 주세요.')
  throw new Error(`구글 응답 ${res.status} ${reason}`)
}

export async function whoAmI(): Promise<Account> {
  const u = await (await call('https://www.googleapis.com/oauth2/v3/userinfo')).json()
  const email = String(u.email ?? '').toLowerCase()
  if (u.email_verified !== true || !email.endsWith(`@${DOMAIN}`)) {
    dropToken()
    throw new Told(`@${DOMAIN}로 끝나는 학교 계정으로만 로그인할 수 있어요.`)
  }
  return { sub: String(u.sub), email, name: String(u.name ?? email) }
}

const FILES = 'https://www.googleapis.com/drive/v3/files'
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files'
export interface DriveFile { id: string; name: string; md5Checksum: string }

export async function listFiles(): Promise<DriveFile[]> {
  const files: DriveFile[] = []
  let page = ''
  do {
    const q = new URLSearchParams({ spaces: 'appDataFolder', orderBy: 'createdTime', pageSize: '1000', fields: 'nextPageToken,files(id,name,md5Checksum)', ...(page && { pageToken: page }) })
    const r = await (await call(`${FILES}?${q}`)).json()
    files.push(...r.files)
    page = r.nextPageToken ?? ''
  } while (page)
  return files
}
export const download = async (id: string) => (await call(`${FILES}/${id}?alt=media`)).text()
export async function upload(name: string, id: string | undefined, json: string): Promise<DriveFile> {
  const fields = 'fields=id,name,md5Checksum'
  if (id) return (await call(`${UPLOAD}/${id}?uploadType=media&${fields}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: json })).json()
  const edge = `solplan-${crypto.randomUUID()}`
  const part = (body: string) => `--${edge}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${body}\r\n`
  return (await call(`${UPLOAD}?uploadType=multipart&${fields}`, {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${edge}` },
    body: `${part(JSON.stringify({ name, parents: ['appDataFolder'] }))}${part(json)}--${edge}--`,
  })).json()
}
export const removeFile = (id: string) => call(`${FILES}/${id}`, { method: 'DELETE' })
