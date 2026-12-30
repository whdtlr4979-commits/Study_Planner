import { useState } from 'react'
import { sum, timeBySubject, type Session } from '../lib/sessions'
import type { State } from '../lib/state'
import { achievement, streak } from '../lib/stats'
import { dayRange, formatDate, formatDuration, HOUR, lastDays, weekday } from '../lib/time'
import { hue, Segmented } from '../ui'

export function Stats({ state, sessions, today }: { state: State; sessions: Session[]; today: string }) {
  const [span, setSpan] = useState<'7' | '30'>('7')
  const [hover, setHover] = useState<string | null>(null)
  const { dayStart } = state.settings
  const dayTotal = (d: string) => sum(timeBySubject(sessions, ...dayRange(d, dayStart)))
  const days = lastDays(today, Number(span)).map((date) => ({ date, time: dayTotal(date) }))
  const bySubject = timeBySubject(sessions, dayRange(days[0].date, dayStart)[0], dayRange(today, dayStart)[1])
  const subjects = state.subjects.filter((s) => bySubject[s.id]).sort((a, b) => bySubject[b.id] - bySubject[a.id])
  const total = sum(bySubject)
  const studiedDays = days.filter((d) => d.time > 0).length
  const rate = achievement(state.tasks.filter((t) => t.date >= days[0].date && t.date <= today))
  const run = streak((d) => dayTotal(d) > 0, today)
  // 눈금은 2시간 단위로 올림
  const top = Math.max(2, Math.ceil(Math.max(...days.map((d) => d.time)) / HOUR / 2) * 2) * HOUR
  const shown = days.find((d) => d.date === hover)

  return (
    <div className="stats">
      <header className="page-head">
        <h1 className="page-title">통계</h1>
        <Segmented label="기간" value={span} onChange={setSpan} options={[['7', '최근 7일'], ['30', '최근 30일']]} />
      </header>
      <dl className="figures">
        <div><dt>총 공부 시간</dt><dd>{formatDuration(total)}</dd></div>
        <div><dt>공부한 날 평균</dt><dd>{studiedDays ? formatDuration(total / studiedDays) : '–'}</dd></div>
        <div><dt>할 일 달성률</dt><dd>{rate === null ? '–' : `${rate}%`}</dd></div>
        <div><dt>연속 공부</dt><dd>{run}일</dd></div>
      </dl>
      {total === 0 ? <p className="empty">아직 기록이 없어요. 타이머를 켜거나 타임테이블을 칠하면 여기에 그래프가 생겨요.</p> : (
        <div className="charts">
          <section>
            <h2>날짜별 공부 시간</h2>
            <p className="readout" aria-live="polite">{shown ? `${formatDate(shown.date)} ${weekday(shown.date)}요일, ${formatDuration(shown.time)}` : '막대를 누르면 시간을 볼 수 있어요'}</p>
            <div className="bars" onPointerLeave={() => setHover(null)}>
              {[1, 0.5, 0].map((g) => <span key={g} className="gridline" style={{ bottom: `${g * 100}%` }}><em>{(top / HOUR) * g}시간</em></span>)}
              {days.map((d, i) => (
                <button type="button" key={d.date} className="bar" aria-label={`${formatDate(d.date)} ${formatDuration(d.time)}`}
                  onPointerEnter={() => setHover(d.date)} onFocus={() => setHover(d.date)} onBlur={() => setHover(null)}>
                  <i style={{ height: `${(d.time / top) * 100}%` }} />
                  <span>{span === '7' ? weekday(d.date) : (days.length - 1 - i) % 7 === 0 ? d.date.slice(5).replace('-', '/') : ''}</span>
                </button>
              ))}
            </div>
          </section>
          <section>
            <h2>과목별 공부 시간</h2>
            <ul className="subject-bars">
              {subjects.map((s) => (
                <li key={s.id} style={hue(s.color)}>
                  <span>{s.name}</span>
                  <span className="value">{formatDuration(bySubject[s.id])} <small>{Math.round((bySubject[s.id] / total) * 100)}%</small></span>
                  <i style={{ width: `${(bySubject[s.id] / bySubject[subjects[0].id]) * 100}%` }} />
                </li>
              ))}
            </ul>
          </section>
          <details>
            <summary>날짜별 표로 보기</summary>
            <table>
              <thead><tr><th>날짜</th><th>공부 시간</th></tr></thead>
              <tbody>{[...days].reverse().map((d) => <tr key={d.date}><td>{formatDate(d.date)} {weekday(d.date)}</td><td>{formatDuration(d.time)}</td></tr>)}</tbody>
            </table>
          </details>
        </div>
      )}
    </div>
  )
}
