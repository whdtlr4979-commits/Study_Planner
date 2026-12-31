import { useState, type FormEvent, type ReactNode } from 'react'
import { newId } from '../lib/sessions'
import { EMPTY_NOTE, WATER_CUPS, type Habit, type Note, type State } from '../lib/state'
import { addMonths, dayOfMonth, formatDate, monthGrid, weekday } from '../lib/time'
import { InkLayer } from '../InkLayer'
import { update } from '../store'
import { Icon, Modal } from '../ui'

export type Go = (hash: string) => void

/** 굿노트 속지처럼 알약 모양 제목이 붙은 칸 */
export function Box({ title, label, aside, className = '', ink, children }: {
  title: string; label?: string; aside?: ReactNode; className?: string; children: ReactNode
  /** 펜으로 쓸 수 있는 칸이면 글씨를 저장할 이름 */
  ink?: string
}) {
  return (
    <section className={`box ${className}`} aria-label={label ?? title}>
      <div className="box-head"><h2>{title}</h2>{aside}</div>
      {children}
      {ink && <InkLayer id={ink} />}
    </section>
  )
}

/** 날짜와 주를 눌러 이동하는 작은 달력 */
export function MiniCalendar({ date, today, marked, go, week = false }: {
  date: string; today: string; marked: (d: string) => boolean; go: Go; week?: boolean
}) {
  const days = monthGrid(date)
  const target = (d: string) => go(week ? `week/${d}` : `day/${d}`)
  return (
    <div className="mini-cal">
      <div className="mini-cal-head">
        <button type="button" className="ghost" aria-label="지난달" onClick={() => target(addMonths(date, -1))}><Icon name="prev" /></button>
        <button type="button" onClick={() => go(`month/${date}`)}>{Number(date.slice(5, 7))}월</button>
        <button type="button" className="ghost" aria-label="다음 달" onClick={() => target(addMonths(date, 1))}><Icon name="next" /></button>
      </div>
      <div className="mini-grid">
        {days.slice(0, 7).map((d) => <span key={d}>{weekday(d)}</span>)}
        {days.map((d) => (
          <button type="button" key={d} aria-label={`${formatDate(d)}${marked(d) ? ', 공부함' : ''}`} aria-current={d === date && !week ? 'date' : undefined}
            className={`${d.slice(0, 7) === date.slice(0, 7) ? '' : 'out'}${d === today ? ' today' : ''}${marked(d) ? ' marked' : ''}`}
            onClick={() => target(d)}>{dayOfMonth(d)}</button>
        ))}
      </div>
    </div>
  )
}

const toggleHabit = (date: string, id: string) =>
  update((s) => {
    const done = s.habitLog[date] ?? []
    return { ...s, habitLog: { ...s.habitLog, [date]: done.includes(id) ? done.filter((x) => x !== id) : [...done, id] } }
  })

/** days가 하루면 체크리스트, 여러 날이면 표가 된다 */
export function HabitTracker({ state, days }: { state: State; days: string[] }) {
  const [editing, setEditing] = useState<Habit | null>(null)
  const add = (form: HTMLFormElement) => {
    const input = form.elements.namedItem('name') as HTMLInputElement
    const name = input.value.trim()
    input.value = ''
    if (name) update((s) => ({ ...s, habits: [...s.habits, { id: newId(), name }] }))
  }
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const name = String(new FormData(e.currentTarget).get('name')).trim()
    if (!name) return
    update((s) => ({ ...s, habits: s.habits.map((h) => (h.id === editing!.id ? { ...h, name } : h)) }))
    setEditing(null)
  }
  return (
    <div className="habits">
      {days.length > 1 && <div className="habit-row habit-days" aria-hidden="true"><span />{days.map((d) => <span key={d}>{weekday(d)}</span>)}</div>}
      {state.habits.map((h) => (
        <div key={h.id} className="habit-row">
          <button type="button" className="habit-name" onClick={() => setEditing(h)}>{h.name}</button>
          {days.map((d) => (
            <button type="button" key={d} role="checkbox" className="habit-check" aria-checked={!!state.habitLog[d]?.includes(h.id)}
              aria-label={`${formatDate(d)} ${h.name}`} onClick={() => toggleHabit(d, h.id)}><i /></button>
          ))}
        </div>
      ))}
      {state.habits.length < 10 && (
        <form onSubmit={(e) => { e.preventDefault(); add(e.currentTarget) }}>
          <input name="name" maxLength={20} autoComplete="off" enterKeyHint="enter" placeholder="습관 쓰기" aria-label="새 습관" onBlur={(e) => add(e.currentTarget.form!)} />
        </form>
      )}
      {editing && (
        <Modal title="습관 수정" onClose={() => setEditing(null)}>
          <form className="form" onSubmit={save}>
            <label>이름<input name="name" defaultValue={editing.name} maxLength={20} required autoComplete="off" /></label>
            <button className="primary">저장</button>
            <button type="button" className="plain danger" onClick={() => {
              update((s) => ({ ...s, habits: s.habits.filter((h) => h.id !== editing.id) }), '습관을 삭제했어요')
              setEditing(null)
            }}>삭제</button>
          </form>
        </Modal>
      )}
    </div>
  )
}

const MOODS = ['힘들었어요', '그저 그래요', '보통이에요', '좋았어요', '최고예요']
const MOUTHS = ['M8 17c2-3 6-3 8 0', 'M8.5 16.2c2-1 5-1 7 0', 'M8.5 15.5h7', 'M8.5 14.5c2 2 5 2 7 0', 'M7.5 13.5h9c-.5 5-8.5 5-9 0z']

export function MoodFace({ mood }: { mood: number }) {
  return (
    <svg className="face" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10" /><path d="M9 9v1.2M15 9v1.2" /><path d={MOUTHS[mood - 1]} />
    </svg>
  )
}

export function MoodWater({ note, setNote }: { note: Note; setNote: (n: Partial<Note>) => void }) {
  return (
    <>
      <div className="mood" role="group" aria-label="오늘 기분">
        {MOODS.map((label, i) => (
          <button type="button" key={label} aria-label={label} title={label} aria-pressed={note.mood === i + 1} onClick={() => setNote({ mood: note.mood === i + 1 ? 0 : i + 1 })}>
            <MoodFace mood={i + 1} />
          </button>
        ))}
      </div>
      <div className="water" role="group" aria-label={`물 ${note.water}잔`}>
        {Array.from({ length: WATER_CUPS }, (_, i) => (
          <button type="button" key={i} aria-label={`물 ${i + 1}잔`} aria-pressed={i < note.water} onClick={() => setNote({ water: note.water === i + 1 ? i : i + 1 })}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c4 5 6.5 8 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 11 8 8 12 3z" /></svg>
          </button>
        ))}
      </div>
    </>
  )
}

export const noteFor = (state: State, date: string) => {
  const note = state.notes[date] ?? EMPTY_NOTE
  return [note, (n: Partial<Note>) => update((s) => ({ ...s, notes: { ...s.notes, [date]: { ...(s.notes[date] ?? EMPTY_NOTE), ...n } } }))] as const
}

export function GoalText({ state, id, label, placeholder }: { state: State; id: string; label: string; placeholder: string }) {
  return (
    <textarea className="ruled" rows={3} maxLength={500} aria-label={label} placeholder={placeholder} value={state.goals[id] ?? ''}
      onChange={(e) => update((s) => ({ ...s, goals: { ...s.goals, [id]: e.target.value } }))} />
  )
}
