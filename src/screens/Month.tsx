import { goalKey, type State } from '../lib/state'
import { addMonths, dayOfMonth, formatDate, formatDuration, formatMonth, HOUR, monthDays, monthGrid, weekday } from '../lib/time'
import { InkLayer } from '../InkLayer'
import { Icon } from '../ui'
import { Schedule } from './Schedule'
import { Box, GoalText, type Go } from './widgets'

export function Month({ state, date, today, studied, go }: { state: State; date: string; today: string; studied: (d: string) => number; go: Go }) {
  const days = monthGrid(date)
  const month = date.slice(0, 7)
  const weeks = Array.from({ length: days.length / 7 }, (_, i) => days.slice(i * 7, i * 7 + 7))
  const total = monthDays(date).reduce((n, d) => n + studied(d), 0)
  const events = state.events.filter((e) => e.date.startsWith(month)).sort((a, b) => a.date.localeCompare(b.date))

  return (
    <div className="month-page">
      <header className="page-head">
        <div className="day-title">
          <button type="button" className="ghost" onClick={() => go(`month/${addMonths(date, -1)}`)} aria-label="지난달"><Icon name="prev" /></button>
          <h1>{formatMonth(date)}</h1>
          <button type="button" className="ghost" onClick={() => go(`month/${addMonths(date, 1)}`)} aria-label="다음 달"><Icon name="next" /></button>
          {!today.startsWith(month) && <button type="button" className="text-button" onClick={() => go('month')}>이번 달로</button>}
        </div>
        <dl className="day-sums"><div><dt>공부 시간</dt><dd>{formatDuration(total)}</dd></div></dl>
      </header>
      <div className="side">
        <Box title="MONTHLY GOAL" label="이달의 목표" ink={`month/${month}/goal`}><GoalText state={state} id={goalKey('month', date)} label="이달의 목표" placeholder="이번 달에 이루고 싶은 것" /></Box>
        <Schedule events={events} today={today} date={today.startsWith(month) ? today : `${month}-01`} />
        <p className="legend" aria-hidden="true">
          {['2시간 미만', '2~4시간', '4~6시간', '6시간 이상'].map((t, i) => <span key={t}><i data-level={i + 1} />{t}</span>)}
        </p>
      </div>
      <div className="month">
        <span />
        {days.slice(0, 7).map((d) => <span key={d} className="month-weekday">{weekday(d)}</span>)}
        {weeks.map((week, w) => [
          <button type="button" key={w} className="week-link" onClick={() => go(`week/${week[0]}`)} aria-label={`${w + 1}주차 열기`}>{w + 1}주</button>,
          ...week.map((d) => {
            const time = studied(d)
            const level = time === 0 ? 0 : Math.min(4, 1 + Math.floor(time / (2 * HOUR)))
            const list = state.events.filter((e) => e.date === d)
            return (
              <button type="button" key={d} className={`month-day${d.startsWith(month) ? '' : ' out'}${d === today ? ' is-today' : ''}`}
                aria-label={[formatDate(d), time > 0 && formatDuration(time), ...list.map((e) => e.title)].filter(Boolean).join(', ')}
                onClick={() => go(`day/${d}`)}>
                <strong>{dayOfMonth(d)}</strong>
                {time > 0 && <small data-level={level}>{Math.floor(time / HOUR)}:{String(Math.floor(time / 60_000) % 60).padStart(2, '0')}</small>}
                {list.slice(0, 2).map((e) => <span key={e.id} className="event">{e.title}</span>)}
                <InkLayer id={`month/${d}`} />
              </button>
            )
          }),
        ])}
      </div>
    </div>
  )
}
