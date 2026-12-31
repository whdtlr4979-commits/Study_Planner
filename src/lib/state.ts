import { newId, paint, timeBySubject, type Session } from './sessions'
import { dayRange, HOUR, isDateKey } from './time'
import type { Timer } from './timer'

export type TaskStatus = 'todo' | 'done' | 'partial' | 'missed'
export const STATUSES: TaskStatus[] = ['todo', 'done', 'partial', 'missed']
export type Theme = 'auto' | 'light' | 'dark'
export const COLOR_COUNT = 8

export interface Subject { id: string; name: string; color: number; hidden: boolean }
export interface Task {
  id: string
  date: string
  subjectId: string
  text: string
  status: TaskStatus
  /** 다른 날로 이미 넘긴 할 일 */
  carried: boolean
}
export interface PlanEvent { id: string; date: string; title: string; dday: boolean }
/** mood: 1(힘듦)~5(최고), 0은 안 고름 */
export interface Note { goal: string; review: string; mood: number; water: number }
export const EMPTY_NOTE: Note = { goal: '', review: '', mood: 0, water: 0 }
export const WATER_CUPS = 8
export const TONE_COUNT = 5
/** 직접 쓴 글자의 글씨체. 이름은 styles.css의 data-font와 같다 */
export const FONTS = ['melody', 'pen', 'gaegu', 'gamja', 'poor', 'jua', 'dodum', 'gothic'] as const
export type Font = (typeof FONTS)[number]
export interface Habit { id: string; name: string }
export interface Settings { dayStart: number; focusMin: number; breakMin: number; theme: Theme; tone: number; font: Font }
export interface State {
  app: 'solplan'
  version: 1
  subjects: Subject[]
  tasks: Task[]
  sessions: Session[]
  events: PlanEvent[]
  notes: Record<string, Note>
  habits: Habit[]
  /** 날짜별로 해낸 습관 id */
  habitLog: Record<string, string[]>
  /** 주간·월간 목표와 월말 평가. 키는 goalKey()로 만든다 */
  goals: Record<string, string>
  /** 날짜별·과목별로 직접 쓴 공부 시간(ms). 타임테이블 기록에 더한다 */
  extra: Record<string, Record<string, number>>
  settings: Settings
  timer: Timer | null
}

export function initialState(): State {
  return {
    app: 'solplan',
    version: 1,
    subjects: ['국어', '수학', '영어', '탐구', '한국사'].map((name, i) => ({ id: `s${i + 1}`, name, color: i, hidden: false })),
    tasks: [],
    sessions: [],
    events: [],
    notes: {},
    habits: ['영단어 외우기', '스트레칭', '12시 전에 자기'].map((name, i) => ({ id: `h${i + 1}`, name })),
    habitLog: {},
    goals: {},
    extra: {},
    settings: { dayStart: 6, focusMin: 25, breakMin: 5, theme: 'light', tone: 0, font: 'melody' },
    timer: null,
  }
}

/** 못 한 일(미완료·덜 함·안 함)을 다른 날로 복사한다. 원래 날에는 기록이 남는다. */
export function carryOver(state: State, from: string, to: string, onlyId?: string): State {
  const moving = state.tasks.filter((t) => t.date === from && t.status !== 'done' && !t.carried && (!onlyId || t.id === onlyId))
  if (!moving.length) return state
  const ids = new Set(moving.map((t) => t.id))
  return {
    ...state,
    tasks: [
      ...state.tasks.map((t) => (ids.has(t.id) ? { ...t, carried: true } : t)),
      ...moving.map((t): Task => ({ ...t, id: newId(), date: to, status: 'todo', carried: false })),
    ],
  }
}

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const isStr = (v: unknown): v is string => typeof v === 'string'
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const inRange = (v: unknown, min: number, max: number, fallback: number) =>
  Number.isInteger(v) && (v as number) >= min && (v as number) <= max ? (v as number) : fallback

/** 저장소나 백업 파일에서 읽은 값을 검사한다. 플래너 데이터가 아니면 null, 깨진 항목은 버린다. */
export function parseState(raw: unknown): State | null {
  if (!isObj(raw) || raw.app !== 'solplan' || !Array.isArray(raw.subjects)) return null
  const base = initialState()
  const list = (v: unknown) => (Array.isArray(v) ? v.filter(isObj) : [])

  const subjects = list(raw.subjects)
    .filter((s) => isStr(s.id) && isStr(s.name))
    .map((s): Subject => ({ id: s.id as string, name: s.name as string, color: inRange(s.color, 0, COLOR_COUNT - 1, 0), hidden: s.hidden === true }))
  if (!subjects.length) return null
  const known = new Set(subjects.map((s) => s.id))

  const settings = isObj(raw.settings) ? raw.settings : {}
  const notes: Record<string, Note> = {}
  if (isObj(raw.notes)) {
    for (const [k, v] of Object.entries(raw.notes)) {
      if (isDateKey(k) && isObj(v)) notes[k] = { goal: isStr(v.goal) ? v.goal : '', review: isStr(v.review) ? v.review : '', mood: inRange(v.mood, 0, 5, 0), water: inRange(v.water, 0, WATER_CUPS, 0) }
    }
  }
  const habitLog: Record<string, string[]> = {}
  if (isObj(raw.habitLog)) {
    for (const [k, v] of Object.entries(raw.habitLog)) if (isDateKey(k) && Array.isArray(v)) habitLog[k] = v.filter(isStr)
  }
  const goals = isObj(raw.goals) ? Object.fromEntries(Object.entries(raw.goals).filter((e): e is [string, string] => isStr(e[1]))) : {}
  const extra: State['extra'] = {}
  if (isObj(raw.extra)) {
    for (const [k, v] of Object.entries(raw.extra)) {
      if (isDateKey(k) && isObj(v)) extra[k] = Object.fromEntries(Object.entries(v).filter((e): e is [string, number] => known.has(e[0]) && isNum(e[1]) && e[1] > 0 && e[1] <= 24 * HOUR))
    }
  }
  const t = raw.timer
  const timerOk =
    isObj(t) && known.has(t.subjectId as string) && isNum(t.startedAt) && (t.mode === 'stopwatch' || t.mode === 'pomodoro') &&
    (t.phase === 'focus' || t.phase === 'break') && isNum(t.focusMs) && isNum(t.breakMs) && t.focusMs > 0 && t.breakMs > 0

  return {
    app: 'solplan',
    version: 1,
    subjects,
    tasks: list(raw.tasks)
      .filter((x) => isStr(x.id) && isDateKey(x.date) && isStr(x.text) && known.has(x.subjectId as string) && STATUSES.includes(x.status as TaskStatus))
      .map((x) => ({ id: x.id, date: x.date, subjectId: x.subjectId, text: x.text, status: x.status, carried: x.carried === true }) as Task),
    sessions: list(raw.sessions)
      .filter((x) => isStr(x.id) && known.has(x.subjectId as string) && isNum(x.start) && isNum(x.end) && x.end > x.start)
      .map((x) => ({ id: x.id, subjectId: x.subjectId, start: x.start, end: x.end }) as Session)
      .sort((a, b) => a.start - b.start),
    events: list(raw.events)
      .filter((x) => isStr(x.id) && isDateKey(x.date) && isStr(x.title))
      .map((x) => ({ id: x.id, date: x.date, title: x.title, dday: x.dday === true }) as PlanEvent),
    notes,
    habits: Array.isArray(raw.habits)
      ? list(raw.habits).filter((h) => isStr(h.id) && isStr(h.name)).map((h) => ({ id: h.id, name: h.name }) as Habit)
      : base.habits,
    habitLog,
    goals,
    extra,
    settings: {
      dayStart: inRange(settings.dayStart, 0, 12, base.settings.dayStart),
      focusMin: inRange(settings.focusMin, 1, 180, base.settings.focusMin),
      breakMin: inRange(settings.breakMin, 1, 60, base.settings.breakMin),
      theme: settings.theme === 'auto' || settings.theme === 'dark' ? settings.theme : 'light',
      tone: inRange(settings.tone, 0, TONE_COUNT - 1, 0),
      font: FONTS.find((f) => f === settings.font) ?? 'melody',
    },
    timer: timerOk ? (t as unknown as Timer) : null,
  }
}

type GoalKind = 'week' | 'month' | 'good' | 'bad' | 'next'
export const goalKey = (kind: GoalKind, date: string) => `${kind}:${kind === 'week' ? date : date.slice(0, 7)}`

/** 지금 재고 있는 시간까지 포함한 기록 */
export function liveSessions(state: State, now: number): Session[] {
  const t = state.timer
  if (!t || t.phase !== 'focus') return state.sessions
  const end = t.mode === 'pomodoro' ? Math.min(now, t.startedAt + t.focusMs) : now
  return paint(state.sessions, t.startedAt, end, t.subjectId)
}

/** 그 날짜들의 과목별 공부 시간: 타임테이블 기록 + 직접 쓴 시간 */
export function studyTimes(state: State, sessions: Session[], dates: string[]): Record<string, number> {
  const { dayStart } = state.settings
  const out = timeBySubject(sessions, dayRange(dates[0], dayStart)[0], dayRange(dates.at(-1)!, dayStart)[1])
  for (const d of dates) for (const [id, ms] of Object.entries(state.extra[d] ?? {})) out[id] = (out[id] ?? 0) + ms
  return out
}
