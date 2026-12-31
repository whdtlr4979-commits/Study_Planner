import { useRef, useState, type FormEvent } from 'react'
import { newId, sum, timeBySubject, type Session } from '../lib/sessions'
import { carryOver, studyTimes, type PlanEvent, type State, type Subject, type Task, type TaskStatus } from '../lib/state'
import { achievement } from '../lib/stats'
import { addDays, dayRange, dday, formatDate, formatDuration, HOUR, MIN, weekday, weekOf } from '../lib/time'
import { startTimer, stopTimer } from '../lib/timer'
import { InkLayer } from '../InkLayer'
import { update } from '../store'
import { hue, Icon, Modal, Segmented, SubjectSelect } from '../ui'
import { EventModal } from './Schedule'
import { Timetable } from './Timetable'
import { Box, HabitTracker, MiniCalendar, MoodWater, noteFor, type Go } from './widgets'

interface Props { state: State; sessions: Session[]; date: string; today: string; now: number; studied: (d: string) => number; go: Go }

export const STATUS_LABEL: Record<TaskStatus, string> = { todo: '아직', done: '완료', partial: '덜 함', missed: '안 함' }

export function Day({ state, sessions, date, today, now, studied, go }: Props) {
  const [editing, setEditing] = useState<Task | null>(null)
  const [ddayEdit, setDday] = useState<PlanEvent | 'new' | null>(null)
  const tasks = state.tasks.filter((t) => t.date === date)
  const times = studyTimes(state, sessions, [date])
  const [timing, setTiming] = useState<Subject | null>(null)
  const rate = achievement(tasks)
  const [note, setNote] = noteFor(state, date)
  const ddays = state.events.filter((e) => e.dday && e.date >= date).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3)
  const events = state.events.filter((e) => e.date === date)
  const leftover = tasks.filter((t) => t.status !== 'done' && !t.carried).length
  const carryTo = date < today ? today : addDays(date, 1)
  const carryLabel = date < today ? '오늘로 가져오기' : '다음 날로 넘기기'
  const subjects = state.subjects.filter((s) => !s.hidden || tasks.some((t) => t.subjectId === s.id))
  const open = (d: string) => go(`day/${d}`)

  return (
    <div className="day">
      <header className="day-head">
        <div className="day-title">
          <button type="button" className="ghost" onClick={() => open(addDays(date, -1))} aria-label="전날"><Icon name="prev" /></button>
          <h1 aria-label={`${formatDate(date)} ${weekday(date)}요일`}>{Number(date.slice(5, 7))}.{date.slice(8)}<span>{weekday(date)}요일</span></h1>
          <button type="button" className="ghost" onClick={() => open(addDays(date, 1))} aria-label="다음 날"><Icon name="next" /></button>
          {date !== today && <button type="button" className="text-button" onClick={() => go('day')}>오늘로</button>}
        </div>
        <div className="weekdays">
          {weekOf(date).map((d) => (
            <button type="button" key={d} aria-label={`${formatDate(d)} ${weekday(d)}요일`} aria-current={d === date ? 'date' : undefined} onClick={() => open(d)}>
              <span>{weekday(d)}</span>{Number(d.slice(8))}
            </button>
          ))}
        </div>
        <label className="goal">
          <span>오늘의 다짐</span>
          <textarea rows={1} value={note.goal} maxLength={100} placeholder="한 줄로 써 보세요" enterKeyHint="done"
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.blur() } }}
            onChange={(e) => setNote({ goal: e.target.value.replace(/\n/g, ' ') })} />
          <InkLayer id={`${date}/goal`} />
        </label>
        <dl className="day-sums">
          <div><dt>공부 시간</dt><dd>{formatDuration(sum(times))}</dd></div>
          <div><dt>달성률</dt><dd>{rate === null ? '–' : `${rate}%`}</dd></div>
        </dl>
      </header>

      <div className="side">
        <Box title="CALENDAR" label="달력" className="calendar-box">
          <MiniCalendar date={date} today={today} marked={(d) => studied(d) > 0} go={go} />
        </Box>
        <Box title="D-DAY" className="dday-box" aside={<button type="button" className="text-button" onClick={() => setDday('new')}>추가</button>}>
          {ddays.map((e) => <button type="button" key={e.id} className="dday" onClick={() => setDday(e)}><span>{e.title}</span><strong>{dday(date, e.date)}</strong></button>)}
          {!ddays.length && <p className="empty">시험 날짜를 추가해 보세요.</p>}
        </Box>
        <Box title="HABIT" label="습관" className="habit-box"><HabitTracker state={state} days={[date]} /></Box>
        <Box title="MOOD & WATER" label="기분과 물" className="mood-box"><MoodWater note={note} setNote={setNote} /></Box>
      </div>

      <Box title="TO DO LIST" label="할 일" className="todo-box" aside={leftover > 0 && (
        <button type="button" className="text-button"
          onClick={() => update((s) => carryOver(s, date, carryTo), `${leftover}개를 ${formatDate(carryTo)}로 넘겼어요`)}>
          못 한 일 {leftover}개 {carryLabel}
        </button>
      )}>
        {events.length > 0 && <p className="day-events">{events.map((e) => <span key={e.id}>{e.title}</span>)}</p>}
        {subjects.map((s) => (
          <SubjectBlock key={s.id + date} subject={s} date={date} time={times[s.id] ?? 0} tasks={tasks.filter((t) => t.subjectId === s.id)}
            running={state.timer?.subjectId === s.id && state.timer.phase === 'focus'} canTime={date === today} onEdit={setEditing} onTime={date <= today ? setTiming : undefined} />
        ))}
        <button type="button" className="text-button manage" onClick={() => go('settings')}>과목 바꾸기</button>
      </Box>

      <Box title="MEMO" label="하루 돌아보기" className="memo-box" ink={`${date}/memo`}>
        <textarea className="dotted" value={note.review} maxLength={1000} aria-label="하루 돌아보기" placeholder="잘한 점, 아쉬운 점, 내일 바꿀 점"
          onChange={(e) => setNote({ review: e.target.value })} />
      </Box>

      <Timetable key={date} state={state} sessions={sessions} date={date} now={now} />

      {editing && <TaskModal task={editing} state={state} carryLabel={carryLabel} carryTo={carryTo} onClose={() => setEditing(null)} />}
      {timing && <StudyTimeModal subject={timing} date={date} total={times[timing.id] ?? 0} onClose={() => setTiming(null)}
        painted={timeBySubject(sessions, ...dayRange(date, state.settings.dayStart))[timing.id] ?? 0} />}
      {ddayEdit && <EventModal event={ddayEdit === 'new' ? undefined : ddayEdit} date={date} dday onClose={() => setDday(null)} />}
    </div>
  )
}

function SubjectBlock({ subject, tasks, date, time, running, canTime, onEdit, onTime }: {
  subject: Subject; tasks: Task[]; date: string; time: number; running: boolean; canTime: boolean; onEdit: (t: Task) => void; onTime?: (s: Subject) => void }) {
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
        <h3 className="tag">{subject.name}</h3>
        {onTime
          ? <button type="button" className={`subject-time${time > 0 ? '' : ' none'}`} aria-label={`${subject.name} 공부 시간 쓰기`} onClick={() => onTime(subject)}>{time > 0 ? formatDuration(time) : '시간 쓰기'}</button>
          : <span className="subject-time" />}
        {canTime && (
          <button type="button" className={`round${running ? ' on' : ''}`} aria-label={running ? `${subject.name} 타이머 멈추기` : `${subject.name} 타이머 시작`}
            onClick={() => (running ? update((s) => stopTimer(s, Date.now()), '타이머를 멈췄어요') : update((s) => startTimer(s, subject.id, 'stopwatch', Date.now())))}>
            <Icon name={running ? 'stop' : 'play'} />
          </button>
        )}
      </div>
      {/* 빈 줄 어디를 눌러도 이어서 쓸 수 있다 */}
      <div className="lines" onClick={(e) => e.target === e.currentTarget && line.current!.focus()}>
        <ul>
          {tasks.map((t) => (
            <li key={t.id} className={`task ${t.status}`}>
              <button type="button" className="check" role="checkbox" aria-checked={t.status === 'done' ? true : t.status === 'partial' ? 'mixed' : false}
                aria-label={`${t.text} 완료`} title={t.carried ? '다른 날로 넘김' : STATUS_LABEL[t.status]} onClick={() => toggle(t)}>
                <StatusMark status={t.status} carried={t.carried} />
              </button>
              <button type="button" className="task-text" onClick={() => onEdit(t)}>{t.text}</button>
            </li>
          ))}
        </ul>
        <form onSubmit={(e) => { e.preventDefault(); write() }}>
          <input ref={line} maxLength={200} autoComplete="off" enterKeyHint="enter" aria-label={`${subject.name} 할 일 쓰기`}
            placeholder={tasks.length ? '' : '할 일 쓰기'} onBlur={write} />
        </form>
        <InkLayer id={`${date}/${subject.id}`} />
      </div>
    </div>
  )
}

/** 하루 합계를 받아서, 타임테이블에 칠한 시간을 뺀 나머지를 저장한다 */
function StudyTimeModal({ subject, date, total, painted, onClose }: { subject: Subject; date: string; total: number; painted: number; onClose: () => void }) {
  const [error, setError] = useState('')
  const minutes = Math.floor(total / MIN)
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const next = Number(f.get('h')) * 60 + Number(f.get('m'))
    if (next === minutes) return onClose()
    if (next > 24 * 60) return setError('하루는 24시간을 넘을 수 없어요.')
    if (next < Math.floor(painted / MIN)) return setError(`타임테이블에 ${formatDuration(painted)}이 칠해져 있어요. 줄이려면 타임테이블에서 지우개로 지워 주세요.`)
    update((s) => {
      const { [subject.id]: _, ...rest } = s.extra[date] ?? {}
      const ms = next * MIN - painted
      return { ...s, extra: { ...s.extra, [date]: ms > 0 ? { ...rest, [subject.id]: ms } : rest } }
    }, `${subject.name} 공부 시간을 적었어요`)
    onClose()
  }
  return (
    <Modal title={`${subject.name} 공부 시간`} onClose={onClose}>
      <form onSubmit={submit} className="form">
        <p>{formatDate(date)}에 공부한 시간을 모두 합쳐 적어 주세요.{painted >= MIN && ` 타임테이블에 칠한 ${formatDuration(painted)}도 들어 있어요.`}</p>
        <div className="form-row">
          <label>시간<input type="number" name="h" inputMode="numeric" min={0} max={24} step={1} defaultValue={Math.floor(total / HOUR) || ''} placeholder="0" autoFocus /></label>
          <label>분<input type="number" name="m" inputMode="numeric" min={0} max={59} step={1} defaultValue={minutes % 60 || ''} placeholder="0" /></label>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary">적기</button>
      </form>
    </Modal>
  )
}

/** 네모 칸 위에 펜으로 표시한다 */
export function StatusMark({ status, carried = false }: { status: TaskStatus; carried?: boolean }) {
  return (
    <svg className={`mark ${status}`} viewBox="0 0 28 28" aria-hidden="true">
      <path className="square" d="M7 7h14v14H7z" />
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

