import type { State } from '../lib/state'
import { goalKey } from '../lib/state'
import { achievement } from '../lib/stats'
import { addDays, dayOfMonth, formatDate, formatDuration, weekday, weekOf } from '../lib/time'
import { InkLayer } from '../InkLayer'
import { hue, Icon } from '../ui'
import { STATUS_LABEL, StatusMark } from './Day'
import { Schedule } from './Schedule'
import { Box, GoalText, HabitTracker, MiniCalendar, MoodFace, type Go } from './widgets'

export function Week({ state, date, today, studied, go }: { state: State; date: string; today: string; studied: (d: string) => number; go: Go }) {
  const days = weekOf(date)
  const total = days.reduce((n, d) => n + studied(d), 0)
  const rate = achievement(state.tasks.filter((t) => days.includes(t.date)))
  const events = state.events.filter((e) => days.includes(e.date)).sort((a, b) => a.date.localeCompare(b.date))

  return (
    <div className="week-page">
      <header className="page-head">
        <div className="day-title">
          <button type="button" className="ghost" onClick={() => go(`week/${addDays(date, -7)}`)} aria-label="지난주"><Icon name="prev" /></button>
          <h1>{formatDate(days[0])}~{formatDate(days[6])}</h1>
          <button type="button" className="ghost" onClick={() => go(`week/${addDays(date, 7)}`)} aria-label="다음 주"><Icon name="next" /></button>
          {!days.includes(today) && <button type="button" className="text-button" onClick={() => go('week')}>이번 주로</button>}
        </div>
        <dl className="day-sums">
          <div><dt>공부 시간</dt><dd>{formatDuration(total)}</dd></div>
          <div><dt>달성률</dt><dd>{rate === null ? '–' : `${rate}%`}</dd></div>
        </dl>
      </header>
      <div className="side">
        <Box title="CALENDAR" label="달력" className="calendar-box"><MiniCalendar date={date} today={today} marked={(d) => days.includes(d)} go={go} week /></Box>
        <Box title="WEEKLY GOAL" label="이번 주 목표" ink={`week/${days[0]}/goal`}><GoalText state={state} id={goalKey('week', days[0])} label="이번 주 목표" placeholder="이번 주에 꼭 끝낼 것" /></Box>
        <Schedule events={events} today={today} date={days.includes(today) ? today : days[0]} />
      </div>
      <div className="week">
        {days.map((d) => {
          const tasks = state.tasks.filter((t) => t.date === d)
          const mood = state.notes[d]?.mood ?? 0
          return (
            <section key={d} className={`box${d === today ? ' is-today' : ''}`}>
              <button type="button" className="week-head" onClick={() => go(`day/${d}`)} aria-label={`${formatDate(d)} ${weekday(d)}요일 열기`}>
                <strong>{dayOfMonth(d)}</strong><span>{weekday(d)}</span>
                {studied(d) > 0 && <small>{formatDuration(studied(d))}</small>}
                {mood > 0 && <MoodFace mood={mood} />}
              </button>
              {events.filter((e) => e.date === d).map((e) => <p key={e.id} className="event">{e.title}</p>)}
              <ul>
                {tasks.map((t) => {
                  const subject = state.subjects.find((s) => s.id === t.subjectId)!
                  return (
                    <li key={t.id} style={hue(subject.color)} title={`${subject.name}: ${t.text} (${STATUS_LABEL[t.status]})`}>
                      <StatusMark status={t.status} carried={t.carried} /><span>{t.text}</span>
                    </li>
                  )
                })}
              </ul>
              <InkLayer id={`week/${d}`} />
            </section>
          )
        })}
        <Box title="HABIT" label="습관" className="habit-box"><HabitTracker state={state} days={days} /></Box>
      </div>
    </div>
  )
}
