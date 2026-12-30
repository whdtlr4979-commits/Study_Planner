import { useState, type FormEvent } from 'react'
import { newId, sum, timeBySubject, type Session } from '../lib/sessions'
import { carryOver, type Note, type State, type Subject, type Task, type TaskStatus } from '../lib/state'
import { achievement } from '../lib/stats'
import { addDays, dayRange, dday, formatDate, formatDuration, weekday } from '../lib/time'
import { startTimer, stopTimer } from '../lib/timer'
import { update } from '../store'
import { hue, Icon, Modal, Segmented, SubjectSelect } from '../ui'
import { EventModal } from './Calendar'
import { Timetable } from './Timetable'

interface Props { state: State; sessions: Session[]; date: string; today: string; now: number; go: (hash: string) => void }

export const STATUS_LABEL: Record<TaskStatus, string> = { todo: '아직', done: '완료', partial: '덜 함', missed: '안 함' }

export function Today({ state, sessions, date, today, now, go }: Props) {
  const [editing, setEditing] = useState<Task | null>(null)
  const [addingDday, setAddingDday] = useState(false)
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
    <div className="today">
      <header className="day-head">
        <div className="day-title">
          <button type="button" className="ghost" onClick={() => day(addDays(date, -1))} aria-label="전날"><Icon name="prev" /></button>
          <h1>{formatDate(date)} <span>{weekday(date)}요일</span></h1>
          <button type="button" className="ghost" onClick={() => day(addDays(date, 1))} aria-label="다음 날"><Icon name="next" /></button>
          {date !== today && <button type="button" className="text-button" onClick={() => day(today)}>오늘로</button>}
        </div>
        <div className="ddays">
          {ddays.map((e) => <span key={e.id}>{e.title} <strong>{dday(date, e.date)}</strong></span>)}
          {!ddays.length && <button type="button" className="text-button" onClick={() => setAddingDday(true)}>D-DAY 추가</button>}
        </div>
        <dl className="day-sums">
          <div><dt>공부 시간</dt><dd>{formatDuration(sum(times))}</dd></div>
          <div><dt>달성률</dt><dd>{rate === null ? '–' : `${rate}%`}</dd></div>
        </dl>
      </header>

      <label className="goal">
        <span>오늘의 다짐</span>
        <input value={note.goal} maxLength={100} placeholder="한 줄로 적어 보세요" onChange={(e) => setNote({ goal: e.target.value })} />
      </label>

      <div className="columns">
        <section className="tasks" aria-label="할 일">
          <div className="section-head">
            <h2>할 일</h2>
            {leftover > 0 && (
              <button type="button" className="text-button"
                onClick={() => update((s) => carryOver(s, date, carryTo), `${leftover}개를 ${formatDate(carryTo)}로 넘겼어요`)}>
                못 한 일 {leftover}개 {carryLabel}
              </button>
            )}
          </div>
          {events.length > 0 && <p className="day-events">{events.map((e) => e.title).join(', ')}</p>}
          {subjects.map((s) => (
            <SubjectBlock key={s.id} subject={s} date={date} time={times[s.id] ?? 0} tasks={tasks.filter((t) => t.subjectId === s.id)}
              running={state.timer?.subjectId === s.id && state.timer.phase === 'focus'} canTime={date === today} onEdit={setEditing} />
          ))}
          <button type="button" className="text-button manage" onClick={() => go('settings')}>과목 관리</button>
        </section>

        <Timetable key={date} state={state} sessions={sessions} date={date} now={now} />

        <label className="review">
          <span>하루 돌아보기</span>
          <textarea rows={4} value={note.review} maxLength={1000} placeholder="잘한 점, 아쉬운 점, 내일 바꿀 점"
            onChange={(e) => setNote({ review: e.target.value })} />
        </label>
      </div>

      {editing && <TaskModal task={editing} state={state} carryLabel={carryLabel} carryTo={carryTo} onClose={() => setEditing(null)} />}
      {addingDday && <EventModal date={date} dday onClose={() => setAddingDday(false)} />}
    </div>
  )
}

function SubjectBlock({ subject, tasks, date, time, running, canTime, onEdit }: {
  subject: Subject; tasks: Task[]; date: string; time: number; running: boolean; canTime: boolean; onEdit: (t: Task) => void
}) {
  const [adding, setAdding] = useState(false)
  const add = (form: HTMLFormElement) => {
    const input = form.elements.namedItem('text') as HTMLInputElement
    const text = input.value.trim()
    if (!text) return false
    input.value = ''
    update((s) => ({ ...s, tasks: [...s.tasks, { id: newId(), date, subjectId: subject.id, text, status: 'todo', carried: false }] }))
    return true
  }
  const toggle = (t: Task) =>
    update((s) => ({ ...s, tasks: s.tasks.map((x) => (x.id === t.id ? { ...x, status: x.status === 'done' ? 'todo' : 'done' } : x)) }))

  return (
    <div className="subject" style={hue(subject.color)}>
      <div className="subject-head">
        <h3>{subject.name}</h3>
        <button type="button" className="ghost" aria-label={`${subject.name} 할 일 추가`} onClick={() => setAdding(true)}><Icon name="plus" /></button>
        <span className="subject-time">{time > 0 && formatDuration(time)}</span>
        {canTime && (
          <button type="button" className={`round${running ? ' on' : ''}`} aria-label={running ? `${subject.name} 타이머 멈추기` : `${subject.name} 타이머 시작`}
            onClick={() => (running ? update((s) => stopTimer(s, Date.now()), '타이머를 멈췄어요') : update((s) => startTimer(s, subject.id, 'stopwatch', Date.now())))}>
            <Icon name={running ? 'stop' : 'play'} />
          </button>
        )}
      </div>
      <ul>
        {tasks.map((t) => (
          <li key={t.id} className={`task ${t.status}`}>
            <button type="button" className="check" role="checkbox" aria-checked={t.status === 'done' ? true : t.status === 'partial' ? 'mixed' : false}
              aria-label={`${t.text} 완료`} onClick={() => toggle(t)}><StatusMark status={t.status} /></button>
            <button type="button" className="task-text" onClick={() => onEdit(t)}>
              <span>{t.text}</span>
              {(t.carried || t.status === 'partial' || t.status === 'missed') && (
                <small>{[t.status !== 'todo' && STATUS_LABEL[t.status], t.carried && '넘김'].filter(Boolean).join(', ')}</small>
              )}
            </button>
          </li>
        ))}
      </ul>
      {adding && (
        <form className="add-task" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); if (!add(e.currentTarget)) setAdding(false) }}>
          <input name="text" autoFocus maxLength={200} autoComplete="off" enterKeyHint="done" placeholder="할 일을 적고 Enter"
            aria-label={`${subject.name} 할 일`}
            onKeyDown={(e) => e.key === 'Escape' && setAdding(false)}
            onBlur={(e) => { add(e.currentTarget.form!); setAdding(false) }} />
        </form>
      )}
    </div>
  )
}

export function StatusMark({ status }: { status: TaskStatus }) {
  return (
    <svg className={`mark ${status}`} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      {status === 'done' && <path d="M7 12.5l3.5 3.5 6.5-8" />}
      {status === 'partial' && <path d="M12 7.5l5 8.5H7z" />}
      {status === 'missed' && <path d="M8 8l8 8M16 8l-8 8" />}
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

