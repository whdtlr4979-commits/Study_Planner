import { useState, type CSSProperties, type FormEvent } from 'react'
import { newId, sum, timeBySubject, type Session } from '../lib/sessions'
import type { PlanEvent, State } from '../lib/state'
import { achievement } from '../lib/stats'
import { addDays, addMonths, dayOfMonth, dayRange, dday, formatDate, formatDuration, formatMonth, HOUR, monthGrid, weekday, weekOf } from '../lib/time'
import { update } from '../store'
import { hue, Icon, Modal, Segmented } from '../ui'
import { STATUS_LABEL, StatusMark } from './Today'

const col = (i: number) => ({ '--col': (i % 7) + 1, '--spread-col': (i % 7) + (i % 7 < 4 ? 1 : 2) }) as CSSProperties

interface Props { state: State; sessions: Session[]; today: string; go: (hash: string) => void }

export function Calendar({ state, sessions, today, go }: Props) {
  const [view, setView] = useState<'week' | 'month'>('week')
  const [cursor, setCursor] = useState(today)
  const [editing, setEditing] = useState<PlanEvent | 'new' | null>(null)
  const days = view === 'week' ? weekOf(cursor) : monthGrid(cursor)
  const step = (n: number) => setCursor(view === 'week' ? addDays(cursor, n * 7) : addMonths(cursor, n))
  const studied = (d: string) => sum(timeBySubject(sessions, ...dayRange(d, state.settings.dayStart)))
  const inView = (d: string) => (view === 'week' ? days.includes(d) : d.slice(0, 7) === cursor.slice(0, 7))
  const events = state.events.filter((e) => inView(e.date)).sort((a, b) => a.date.localeCompare(b.date))
  const total = days.filter(inView).reduce((n, d) => n + studied(d), 0)

  const eventList = (
    <section className="events">
      <div className="section-head">
        <h2>SCHEDULE</h2>
        <button type="button" className="text-button" onClick={() => setEditing('new')}>일정 추가</button>
      </div>
      {events.length ? (
        <ul className="event-list">
          {events.map((e) => (
            <li key={e.id}>
              <button type="button" onClick={() => setEditing(e)}>
                <span>{formatDate(e.date)} {weekday(e.date)}</span><span>{e.title}</span>{e.dday && <strong>{dday(today, e.date)}</strong>}
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="empty">시험이나 수행평가 날짜를 적어 두세요.</p>}
    </section>
  )

  return (
    <div className="calendar">
      <header className="spread page-head">
        <div className="day-title">
          <button type="button" className="ghost" onClick={() => step(-1)} aria-label={view === 'week' ? '지난주' : '지난달'}><Icon name="prev" /></button>
          <h1>{view === 'week' ? `${formatDate(days[0])}~${formatDate(days[6])}` : formatMonth(cursor)}</h1>
          <button type="button" className="ghost" onClick={() => step(1)} aria-label={view === 'week' ? '다음 주' : '다음 달'}><Icon name="next" /></button>
          {!days.includes(today) && <button type="button" className="text-button" onClick={() => setCursor(today)}>오늘로</button>}
        </div>
        <div className="page-tools">
          <p>TOTAL TIME <strong>{formatDuration(total)}</strong></p>
          <Segmented label="보기" value={view} onChange={setView} options={[['week', '주간'], ['month', '월간']]} />
        </div>
      </header>

      {view === 'week' ? (
        <div className="week">
          {days.map((d) => {
            const tasks = state.tasks.filter((t) => t.date === d)
            const rate = achievement(tasks)
            const time = studied(d)
            return (
              <section key={d} className={d === today ? 'is-today' : ''}>
                <button type="button" className="week-head" onClick={() => go(`today/${d}`)} aria-label={`${formatDate(d)} ${weekday(d)}요일 열기`}>
                  <strong>{dayOfMonth(d)}</strong><span>{weekday(d)}</span>
                  <small>{time > 0 ? formatDuration(time) : ''}{rate !== null && <span>{rate}%</span>}</small>
                </button>
                {state.events.filter((e) => e.date === d).map((e) => (
                  <button type="button" key={e.id} className="event" onClick={() => setEditing(e)}>{e.title}</button>
                ))}
                <ul>
                  {tasks.map((t) => {
                    const subject = state.subjects.find((s) => s.id === t.subjectId)!
                    return (
                      <li key={t.id} style={hue(subject.color)} title={`${subject.name}: ${t.text} (${STATUS_LABEL[t.status]})`}>
                        <span className="dot" /><span>{t.text}</span><StatusMark status={t.status} carried={t.carried} />
                      </li>
                    )
                  })}
                </ul>
              </section>
            )
          })}
          {eventList}
        </div>
      ) : (
        <>
          <div className="month">
            {days.slice(0, 7).map((d, i) => <span key={d} style={col(i)} className="month-weekday">{weekday(d)}</span>)}
            {days.map((d, i) => {
              const time = studied(d)
              const level = time === 0 ? 0 : Math.min(4, 1 + Math.floor(time / (2 * HOUR)))
              const list = state.events.filter((e) => e.date === d)
              return (
                <button type="button" key={d} style={col(i)} className={`month-day${inView(d) ? '' : ' out'}${d === today ? ' is-today' : ''}`}
                  aria-label={[formatDate(d), time > 0 && formatDuration(time), ...list.map((e) => e.title)].filter(Boolean).join(', ')}
                  onClick={() => go(`today/${d}`)}>
                  <strong>{dayOfMonth(d)}</strong>
                  {time > 0 && <small data-level={level}>{Math.floor(time / HOUR)}:{String(Math.floor(time / 60_000) % 60).padStart(2, '0')}</small>}
                  {list.slice(0, 2).map((e) => <span key={e.id} className="event">{e.title}</span>)}
                </button>
              )
            })}
          </div>
          <div className="spread month-foot">
          <p className="legend" aria-hidden="true">
            {['2시간 미만', '2~4시간', '4~6시간', '6시간 이상'].map((t, i) => <span key={t}><i data-level={i + 1} />{t}</span>)}
          </p>
          {eventList}
          </div>
        </>
      )}

      {editing && (
        <EventModal event={editing === 'new' ? undefined : editing} date={days.includes(today) ? today : inView(cursor) ? cursor : days[0]} onClose={() => setEditing(null)} />
      )}
    </div>
  )
}

export function EventModal({ event, date, dday: ddayDefault = false, onClose }: { event?: PlanEvent; date: string; dday?: boolean; onClose: () => void }) {
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const title = String(f.get('title')).trim()
    const day = String(f.get('date'))
    if (!title || !day) return
    const next: PlanEvent = { id: event?.id ?? newId(), title, date: day, dday: f.get('dday') === 'on' }
    update((s) => ({ ...s, events: event ? s.events.map((x) => (x.id === event.id ? next : x)) : [...s.events, next] }))
    onClose()
  }
  return (
    <Modal title={event ? '일정 수정' : ddayDefault ? 'D-DAY 추가' : '일정 추가'} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <label>이름<input name="title" defaultValue={event?.title} maxLength={30} required autoComplete="off" placeholder="예: 중간고사" /></label>
        <label>날짜<input type="date" name="date" defaultValue={event?.date ?? date} required /></label>
        <label className="inline"><input type="checkbox" name="dday" defaultChecked={event?.dday ?? ddayDefault} />오늘 화면에 D-DAY로 보여주기</label>
        <button className="primary">{event ? '저장' : '추가'}</button>
        {event && (
          <button type="button" className="plain danger" onClick={() => {
            update((s) => ({ ...s, events: s.events.filter((x) => x.id !== event.id) }), '일정을 삭제했어요')
            onClose()
          }}>삭제</button>
        )}
      </form>
    </Modal>
  )
}
