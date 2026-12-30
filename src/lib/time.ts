export const MIN = 60_000
export const HOUR = 60 * MIN
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

const pad = (n: number) => String(n).padStart(2, '0')
const toDate = (key: string) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** 하루 시작 시각을 기준으로 이 순간이 속한 플래너 날짜 */
export function plannerDate(ms: number, dayStart: number): string {
  const d = new Date(ms)
  if (d.getHours() < dayStart) d.setDate(d.getDate() - 1)
  return toKey(d)
}

export function dayRange(key: string, dayStart: number): [number, number] {
  const start = toDate(key)
  start.setHours(dayStart)
  const end = toDate(addDays(key, 1))
  end.setHours(dayStart)
  return [start.getTime(), end.getTime()]
}

export function addDays(key: string, n: number): string {
  const d = toDate(key)
  d.setDate(d.getDate() + n)
  return toKey(d)
}

export function addMonths(key: string, n: number): string {
  const d = toDate(key)
  return toKey(new Date(d.getFullYear(), d.getMonth() + n, 1))
}

export function isDateKey(v: unknown): v is string {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && toKey(toDate(v)) === v
}

export function dday(from: string, to: string): string {
  const diff = Math.round((toDate(to).getTime() - toDate(from).getTime()) / (24 * HOUR))
  return diff === 0 ? 'D-DAY' : diff > 0 ? `D-${diff}` : `D+${-diff}`
}

export const weekday = (key: string) => WEEKDAYS[toDate(key).getDay()]
export const dayOfMonth = (key: string) => toDate(key).getDate()

export function weekOf(key: string): string[] {
  const monday = addDays(key, -((toDate(key).getDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
}

/** 이 달을 모두 덮는 주들의 날짜 */
export function monthGrid(key: string): string[] {
  const days: string[] = []
  let week = weekOf(key.slice(0, 7) + '-01')
  while (week[0].slice(0, 7) <= key.slice(0, 7)) {
    days.push(...week)
    week = weekOf(addDays(week[6], 1))
  }
  return days
}

export function lastDays(today: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => addDays(today, i - n + 1))
}

export function formatDate(key: string): string {
  const d = toDate(key)
  return `${d.getMonth() + 1}월 ${d.getDate()}일`
}
export function formatMonth(key: string): string {
  const d = toDate(key)
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월`
}

export function formatDuration(ms: number): string {
  const m = Math.floor(ms / MIN)
  const h = Math.floor(m / 60)
  if (!h) return `${m}분`
  return m % 60 ? `${h}시간 ${m % 60}분` : `${h}시간`
}

export function formatClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`
}

export function formatTime(ms: number): string {
  const d = new Date(ms)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
