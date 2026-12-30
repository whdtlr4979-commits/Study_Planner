import { useRef, useState, type FormEvent } from 'react'
import { newId, sum, timeBySubject, type Session } from '../lib/sessions'
import { carryOver, type Note, type PlanEvent, type State, type Subject, type Task, type TaskStatus } from '../lib/state'
import { achievement } from '../lib/stats'
import { addDays, dayRange, dday, formatDate, formatDuration, weekday, weekOf } from '../lib/time'
import { startTimer, stopTimer } from '../lib/timer'
import { update } from '../store'
import { hue, Icon, Modal, Segmented, SubjectSelect } from '../ui'
import { EventModal } from './Calendar'
import { Timetable } from './Timetable'

interface Props { state: State; sessions: Session[]; date: string; today: string; now: number; go: (hash: string) => void }

export const STATUS_LABEL: Record<TaskStatus, string> = { todo: '아직', done: '완료', partial: '덜 함', missed: '안 함' }

export function Today({ state, sessions, date, today, now, go }: Props) {
  const [editing, setEditing] = useState<Task | null>(null)
  const [ddayEdit, setDday] = useState<PlanEvent | 'new' | null>(null)
  const tasks = state.tasks.filter((t) => t.date === date)
  const times = timeBySubject(sessions, ...dayRange(date, state.settings.dayStart))
  const rate = achievement(tasks)
  const note: Note = state.notes[date] ?? { goal: '', review: '' }
  const setNote = (n: Partial<Note>) => update((s) => ({ ...s, notes: { ...s.notes, [date]: { ...note, ...n } } }))
  const ddays = state.events.filter((e) => e.dday && e.date >= date).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3)
  const events = state.events.filter((e) => e.date === date)
  const leftover = tasks.filter((t) => t.status !== 'done' && !t.carried).length
  const carryTo = date < today ? today : addDays(date, 1)
  const carryLabel = date < today ? '오늘로 가져오기' : '다음 날로 넘기기'
  const subjects = state.subjects.filter((s) => !s.hidden || tasks.some((t) => t.subjectId === s.id))
  const day = (d: string) => go(d === today ? 'today' : `today/${d}`)

  return (
    <div className="today spread">
      <div className="page-left">
        <header className="date-box">
          <div className="day-title">
            <span className="label">DATE</span>
            <button type="button" className="ghost" onClick={() => day(addDays(date, -1))} aria-label="전날"><Icon name="prev" /></button>
            <h1 aria-label={`${formatDate(date)} ${weekday(date)}요일`}>{Number(date.slice(5, 7))} / {Number(date.slice(8))}</h1>
            <button type="button" className="ghost" onClick={() => day(addDays(date, 1))} aria-label="다음 날"><Icon name="next" /></button>
            {date !== today && <button type="button" className="text-button" onClick={() => day(today)}>오늘로</button>}
          </div>
          <div className="weekdays">
            {weekOf(date).map((d) => (
              <button type="button" key={d} aria-label={`${formatDate(d)} ${weekday(d)}요일`} aria-current={d === date ? 'date' : undefined} onClick={() => day(d)}>
                {weekday(d)}
                {d === date && <svg viewBox="0 0 40 40" aria-hidden="true"><path d="M27 7C16 2 5 10 5 21c0 9 8 14 17 13 9-1 14-8 13-16C34 9 26 5 15 8" /></svg>}
              </button>
            ))}
          </div>
        </header>

        <label className="goal">
          <span className="label">COMMENT</span>
          <textarea rows={1} value={note.goal} maxLength={100} placeholder="오늘의 다짐" enterKeyHint="done"
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.blur() } }}
            onChange={(e) => setNote({ goal: e.target.value.replace(/\n/g, ' ') })} />
        </label>

        <section className="tasks" aria-label="할 일">
          <div className="section-head">
            <h2 aria-label="할 일">TASKS</h2>
            {leftover > 0 && (
              <button type="button" className="text-button"
                onClick={() => update((s) => carryOver(s, date, carryTo), `${leftover}개를 ${formatDate(carryTo)}로 넘겼어요`)}>
                못 한 일 {leftover}개 {carryLabel}
              </button>
            )}
          </div>
          {events.length > 0 && <p className="day-events">{events.map((e) => e.title).join(', ')}</p>}
          <div className="task-table">
            {subjects.map((s) => (
              <SubjectBlock key={s.id + date} subject={s} date={date} time={times[s.id] ?? 0} tasks={tasks.filter((t) => t.subjectId === s.id)}
                running={state.timer?.subjectId === s.id && state.timer.phase === 'focus'} canTime={date === today} onEdit={setEditing} />
            ))}
          </div>
          <button type="button" className="text-button manage" onClick={() => go('settings')}>과목 바꾸기</button>
        </section>
      </div>

      <div className="page-right">
        <div className="day-sums">
          <div className="ddays">
            <span className="label">D-DAY</span>
            {ddays.map((e) => <button type="button" key={e.id} onClick={() => setDday(e)}>{e.title} <strong>{dday(date, e.date)}</strong></button>)}
            {!ddays.length && <button type="button" className="faint" onClick={() => setDday('new')}>시험 날짜 쓰기</button>}
          </div>
          <div><span className="label">TOTAL TIME</span><p>{formatDuration(sum(times))}</p></div>
          <div><span className="label">달성률</span><p>{rate === null ? '' : `${rate}%`}</p></div>
        </div>
        <Timetable key={date} state={state} sessions={sessions} date={date} now={now} />
        <label className="review">
          <span className="label">MEMO</span>
          <textarea rows={4} value={note.review} maxLength={1000} placeholder="잘한 점, 아쉬운 점, 내일 바꿀 점"
            onChange={(e) => setNote({ review: e.target.value })} />
        </label>
      </div>

      {editing && <TaskModal task={editing} state={state} carryLabel={carryLabel} carryTo={carryTo} onClose={() => setEditing(null)} />}
      {ddayEdit && <EventModal event={ddayEdit === 'new' ? undefined : ddayEdit} date={date} dday onClose={() => setDday(null)} />}
    </div>
  )
}

function SubjectBlock({ subject, tasks, date, time, running, canTime, onEdit }: {
  subject: Subject; tasks: Task[]; date: string; time: number; running: boolean; canTime: boolean; onEdit: (t: Task) => void
}) {
  const line = useRef<HTMLInputElement>(null)
  const write = () => {
    const input = line.current!
    const text = input.value.trim()
    input.value = ''
    if (text) update((s) => ({ ...s, tasks: [...s.tasks, { id: newId(), date, subjectId: subject.id, text, status: 'todo', carried: false }] }))
  }
  const toggle = (t: Task) =>
    update((s) => ({ ...s, tasks: s.tasks.map((x) => (x.id === t.id ? { ...x, status: x.status === 'done' ? 'todo' : 'done' } : x)) }))

  return (
    <div className="subject" style={hue(subject.color)}>
      <div className="subject-head">
        <h3 className="marker-text">{subject.name}</h3>
        <div>
          <span className="subject-time">{time > 0 && formatDuration(time)}</span>
          {canTime && (
            <button type="button" className={`round${running ? ' on' : ''}`} aria-label={running ? `${subject.name} 타이머 멈추기` : `${subject.name} 타이머 시작`}
              onClick={() => (running ? update((s) => stopTimer(s, Date.now()), '타이머를 멈췄어요') : update((s) => startTimer(s, subject.id, 'stopwatch', Date.now())))}>
              <Icon name={running ? 'stop' : 'play'} />
            </button>
          )}
        </div>
      </div>
      {/* 빈 줄 어디를 눌러도 이어서 쓸 수 있다 */}
      <div className="lines" onClick={(e) => e.target === e.currentTarget && line.current!.focus()}>
        <ul>
          {tasks.map((t) => (
            <li key={t.id} className={`task ${t.status}`}>
              <button type="button" className="task-text" onClick={() => onEdit(t)}>{t.text}</button>
              <button type="button" className="check" role="checkbox" aria-checked={t.status === 'done' ? true : t.status === 'partial' ? 'mixed' : false}
                aria-label={`${t.text} 완료`} title={t.carried ? '다른 날로 넘김' : STATUS_LABEL[t.status]} onClick={() => toggle(t)}>
                <StatusMark status={t.status} carried={t.carried} />
              </button>
            </li>
          ))}
        </ul>
        <form onSubmit={(e) => { e.preventDefault(); write() }}>
          <input ref={line} maxLength={200} autoComplete="off" enterKeyHint="enter" aria-label={`${subject.name} 할 일 쓰기`}
            placeholder={tasks.length ? '' : '여기에 쓰기'} onBlur={write} />
        </form>
      </div>
    </div>
  )
}

/** 인쇄된 네모 칸 위에 빨간 펜으로 표시한다 */
export function StatusMark({ status, carried = false }: { status: TaskStatus; carried?: boolean }) {
  return (
    <svg className={`mark ${status}`} viewBox="0 0 28 28" aria-hidden="true">
      <path className="box" d="M7 7h14v14H7z" />
      {status === 'done' && <path d="M6 13c3 2 4 5 6 9C14 15 18 9 25 4" />}
      {status === 'partial' && <path d="M14 6C11 11 9 16 6 21c5 0 11-1 17-1C20 15 17 11 14 5" />}
      {status === 'missed' && <path d="M6 6c5 5 10 11 17 16M22 5C17 11 11 16 6 23" />}
      {status === 'todo' && carried && <path d="M4 14c7-1 13 0 20 0M18 8c2 3 4 4 7 6-3 1-5 3-7 6" />}
    </svg>
  )
}

function TaskModal({ task, state, carryLabel, carryTo, onClose }: { task: Task; state: State; carryLabel: string; carryTo: string; onClose: () => void }) {
  const [status, setStatus] = useState(task.status)
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const text = String(f.get('text')).trim()
    const date = String(f.get('date'))
    if (!text || !date) return
    update((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === task.id ? { ...t, text, date, subjectId: String(f.get('subject')), status } : t)) }))
    onClose()
  }
  return (
    <Modal title="할 일 수정" onClose={onClose}>
      <form onSubmit={submit} className="form">
        <Segmented label="상태" value={status} onChange={setStatus} options={[['todo', '아직'], ['done', '완료'], ['partial', '덜 함'], ['missed', '안 함']]} />
        <label>내용<input name="text" defaultValue={task.text} maxLength={200} required autoComplete="off" /></label>
        <div className="form-row">
          <label>과목<SubjectSelect name="subject" subjects={state.subjects} value={task.subjectId} /></label>
          <label>날짜<input type="date" name="date" defaultValue={task.date} required /></label>
        </div>
        <button className="primary">저장</button>
        <div className="form-row">
          {task.status !== 'done' && !task.carried && (
            <button type="button" className="plain" onClick={() => {
              update((s) => carryOver(s, task.date, carryTo, task.id), `${formatDate(carryTo)}로 넘겼어요`)
              onClose()
            }}>{carryLabel}</button>
          )}
          <button type="button" className="plain danger" onClick={() => {
            update((s) => ({ ...s, tasks: s.tasks.filter((t) => t.id !== task.id) }), '할 일을 삭제했어요')
            onClose()
          }}>삭제</button>
        </div>
      </form>
    </Modal>
  )
}

