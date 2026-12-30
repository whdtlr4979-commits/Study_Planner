import { useRef, useState, type FormEvent, type PointerEvent } from 'react'
import { paint, type Session } from '../lib/sessions'
import type { State } from '../lib/state'
import { dayRange, formatDuration, formatTime, HOUR, MIN } from '../lib/time'
import { update } from '../store'
import { hue, Icon, Modal, SubjectSelect } from '../ui'

const CELL = 10 * MIN
const ERASER = 'eraser'

/** 한 시간(10분 칸 6개)에 걸친 기록을 형광펜처럼 그린다 */
export function HourRow({ start, sessions, subjects }: { start: number; sessions: Session[]; subjects: State['subjects'] }) {
  return (
    <div className="hour-cells">
      {sessions.filter((s) => s.start < start + HOUR && s.end > start).map((s) => {
        const subject = subjects.find((x) => x.id === s.subjectId)
        if (!subject) return null
        const from = Math.max(s.start, start)
        const to = Math.min(s.end, start + HOUR)
        const first = s.start >= start
        const last = s.end <= start + HOUR
        // 이름은 첫 줄에 쓰고, 첫 줄이 너무 짧으면 다음 줄에 쓴다
        const labelled = to - from >= 20 * MIN && (first || start - s.start < 20 * MIN)
        return (
          <span key={s.id} className={`band${first ? ' first' : ''}${last ? ' last' : ''}`}
            style={{ ...hue(subject.color), left: `${((from - start) / HOUR) * 100}%`, width: `${((to - from) / HOUR) * 100}%` }}
            title={`${subject.name} ${formatTime(s.start)}~${formatTime(s.end)} (${formatDuration(s.end - s.start)})`}>
            {labelled ? subject.name : ''}
          </span>
        )
      })}
    </div>
  )
}

export function Timetable({ state, sessions, date, now }: { state: State; sessions: Session[]; date: string; now: number }) {
  const [pen, setPen] = useState<string | null>(null)
  const [drag, setDrag] = useState<[number, number] | null>(null)
  const [typing, setTyping] = useState(false)
  const grid = useRef<HTMLDivElement>(null)
  const [dayStart, dayEnd] = dayRange(date, state.settings.dayStart)
  const rows = Math.round((dayEnd - dayStart) / HOUR)
  // 아직 오지 않은 시간은 칠할 수 없다
  const limit = Math.min(dayEnd, dayStart + Math.ceil((now - dayStart) / CELL) * CELL)
  const penSubject = state.subjects.find((s) => s.id === pen)

  const cellAt = (e: PointerEvent) => {
    const r = grid.current!.getBoundingClientRect()
    const clamp = (v: number, max: number) => Math.max(0, Math.min(max, Math.floor(v)))
    return clamp(((e.clientY - r.top) / r.height) * rows, rows - 1) * 6 + clamp(((e.clientX - r.left) / r.width) * 6, 5)
  }
  const range = (d: [number, number]) =>
    [dayStart + Math.min(...d) * CELL, Math.min(limit, dayStart + (Math.max(...d) + 1) * CELL)] as const

  const finish = () => {
    if (!drag || !pen) return
    const [a, b] = range(drag)
    setDrag(null)
    if (b <= a) return
    update((s) => ({ ...s, sessions: paint(s.sessions, a, b, pen === ERASER ? null : pen) }), pen === ERASER ? '기록을 지웠어요' : '기록을 칠했어요')
  }

  let shown = sessions
  if (drag && penSubject) shown = paint(sessions, ...range(drag), penSubject.id)
  if (drag && pen === ERASER) shown = paint(sessions, ...range(drag), null)

  return (
    <section className="timetable" aria-label="타임테이블">
      <div className="section-head">
        <h2>타임테이블</h2>
        <button type="button" className="text-button" onClick={() => setTyping(true)}>시간 입력</button>
      </div>
      <div className="pens" role="group" aria-label="펜 고르기">
        {state.subjects.filter((s) => !s.hidden).map((s) => (
          <button type="button" key={s.id} className="pen" style={hue(s.color)} aria-pressed={pen === s.id}
            onClick={() => setPen(pen === s.id ? null : s.id)}>{s.name}</button>
        ))}
        <button type="button" className="pen eraser" aria-pressed={pen === ERASER}
          onClick={() => setPen(pen === ERASER ? null : ERASER)}><Icon name="eraser" />지우개</button>
      </div>
      <p className="hint">{pen ? '칸을 누르거나 드래그하세요. 다시 누르면 펜을 내려놓아요.' : '과목 펜을 고르면 칸을 칠할 수 있어요.'}</p>
      <div className="hours">
        <div className="hour-labels" aria-hidden="true">
          {Array.from({ length: rows }, (_, i) => <span key={i}>{new Date(dayStart + i * HOUR).getHours()}</span>)}
        </div>
        <div ref={grid} className={`hour-grid${pen ? ' painting' : ''}`}
          onPointerDown={(e) => {
            if (!pen || e.button !== 0) return
            e.currentTarget.setPointerCapture(e.pointerId)
            const c = cellAt(e)
            setDrag([c, c])
          }}
          onPointerMove={(e) => drag && setDrag([drag[0], cellAt(e)])}
          onPointerUp={finish} onPointerCancel={() => setDrag(null)}>
          {Array.from({ length: rows }, (_, i) => (
            <HourRow key={i} start={dayStart + i * HOUR} sessions={shown} subjects={state.subjects} />
          ))}
        </div>
      </div>
      {typing && <TimeEntry state={state} dayStart={dayStart} dayEnd={dayEnd} now={now} onClose={() => setTyping(false)} />}
    </section>
  )
}

function TimeEntry({ state, dayStart, dayEnd, now, onClose }: { state: State; dayStart: number; dayEnd: number; now: number; onClose: () => void }) {
  const [error, setError] = useState('')
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const toMs = (v: string) => {
      const [h, m] = v.split(':').map(Number)
      return dayStart + ((h * 60 + m - state.settings.dayStart * 60 + 1440) % 1440) * MIN
    }
    const start = toMs(String(f.get('start')))
    let end = toMs(String(f.get('end')))
    if (end === dayStart) end = dayEnd
    if (end <= start) return setError('끝난 시각이 시작한 시각보다 늦어야 해요.')
    if (end > now) return setError('아직 지나지 않은 시간은 기록할 수 없어요.')
    update((s) => ({ ...s, sessions: paint(s.sessions, start, end, String(f.get('subject'))) }), '공부 시간을 기록했어요')
    onClose()
  }
  return (
    <Modal title="공부 시간 입력" onClose={onClose}>
      <form onSubmit={submit} className="form">
        <label>과목<SubjectSelect name="subject" subjects={state.subjects} /></label>
        <div className="form-row">
          <label>시작<input type="time" name="start" required /></label>
          <label>끝<input type="time" name="end" required /></label>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary">기록하기</button>
      </form>
    </Modal>
  )
}
