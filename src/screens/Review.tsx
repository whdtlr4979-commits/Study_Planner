import { useState } from 'react'
import { sum, type Session } from '../lib/sessions'
import { goalKey, studyTimes, type State } from '../lib/state'
import { achievement, streak } from '../lib/stats'
import { addDays, addMonths, dayOfMonth, formatDate, formatDuration, formatMonth, HOUR, monthDays, weekday, weekOf } from '../lib/time'
import { hue, Icon, Segmented } from '../ui'
import { Box, GoalText, type Go } from './widgets'

export function Review({ state, sessions, date, today, studied, go }: {
  state: State; sessions: Session[]; date: string; today: string; studied: (d: string) => number; go: Go
}) {
  const [span, setSpan] = useState<'week' | 'month'>('month')
  const [hover, setHover] = useState<string | null>(null)
  const keys = span === 'week' ? weekOf(date) : monthDays(date)
  const days = keys.map((d) => ({ date: d, time: studied(d) }))
  const bySubject = studyTimes(state, sessions, keys)
  const subjects = state.subjects.filter((s) => bySubject[s.id]).sort((a, b) => bySubject[b.id] - bySubject[a.id])
  const total = sum(bySubject)
  const studiedDays = days.filter((d) => d.time > 0).length
  // 아직 오지 않은 날의 계획은 달성률에 넣지 않는다
  const past = keys.filter((d) => d <= today)
  const rate = achievement(state.tasks.filter((t) => past.includes(t.date)))
  const run = streak((d) => studied(d) > 0, today)
  const top = Math.max(2, Math.ceil(Math.max(...days.map((d) => d.time)) / HOUR / 2) * 2) * HOUR
  const shown = days.find((d) => d.date === hover)
  const step = (n: number) => go(`review/${span === 'week' ? addDays(date, n * 7) : addMonths(date, n)}`)

  return (
    <div className="review-page">
      <header className="page-head">
        <div className="day-title">
          <button type="button" className="ghost" onClick={() => step(-1)} aria-label={span === 'week' ? '지난주' : '지난달'}><Icon name="prev" /></button>
          <h1>{span === 'week' ? `${formatDate(keys[0])}~${formatDate(keys[6])}` : formatMonth(date)} 평가</h1>
          <button type="button" className="ghost" onClick={() => step(1)} aria-label={span === 'week' ? '다음 주' : '다음 달'}><Icon name="next" /></button>
        </div>
        <Segmented label="기간" value={span} onChange={setSpan} options={[['week', '주간'], ['month', '월간']]} />
      </header>
      <dl className="figures">
        <div><dt>총 공부 시간</dt><dd>{formatDuration(total)}</dd></div>
        <div><dt>공부한 날 평균</dt><dd>{studiedDays ? formatDuration(total / studiedDays) : '–'}</dd></div>
        <div><dt>할 일 달성률</dt><dd>{rate === null ? '–' : `${rate}%`}</dd></div>
        <div><dt>오늘까지 연속 공부</dt><dd>{run}일</dd></div>
      </dl>
      <Box title="STUDY TIME" label="날짜별 공부 시간" className="chart-box" aside={<p className="readout" aria-live="polite">{shown ? `${formatDate(shown.date)} ${weekday(shown.date)}, ${formatDuration(shown.time)}` : total > 0 && '막대를 눌러 보세요'}</p>}>
        {total === 0 ? <p className="empty">이 기간에는 공부 기록이 없어요. 타이머를 켜거나 타임테이블을 칠하면 그래프가 생겨요.</p> : (
          <>
            <div className="bars" onPointerLeave={() => setHover(null)}>
              {[1, 0.5, 0].map((g) => <span key={g} className="gridline" style={{ bottom: `${g * 100}%` }}><em>{(top / HOUR) * g}시간</em></span>)}
              {days.map((d) => (
                <button type="button" key={d.date} className="bar" aria-label={`${formatDate(d.date)} ${formatDuration(d.time)}`}
                  onPointerEnter={() => setHover(d.date)} onFocus={() => setHover(d.date)} onBlur={() => setHover(null)}>
                  <i style={{ height: `${(d.time / top) * 100}%` }} />
                  <span>{span === 'week' ? weekday(d.date) : dayOfMonth(d.date) % 5 === 0 || dayOfMonth(d.date) === 1 ? dayOfMonth(d.date) : ''}</span>
                </button>
              ))}
            </div>
            <details>
              <summary>표로 보기</summary>
              <table>
                <thead><tr><th>날짜</th><th>공부 시간</th></tr></thead>
                <tbody>{days.filter((d) => d.time > 0).map((d) => <tr key={d.date}><td>{formatDate(d.date)} {weekday(d.date)}</td><td>{formatDuration(d.time)}</td></tr>)}</tbody>
              </table>
            </details>
          </>
        )}
      </Box>
      <Box title="SUBJECT" label="과목별 공부 시간" className="subject-box">
        <ul className="subject-bars">
          {subjects.map((s) => (
            <li key={s.id} style={hue(s.color)}>
              <span>{s.name}</span>
              <span>{formatDuration(bySubject[s.id])} <small>{Math.round((bySubject[s.id] / total) * 100)}%</small></span>
              <i style={{ width: `${(bySubject[s.id] / bySubject[subjects[0].id]) * 100}%` }} />
            </li>
          ))}
        </ul>
        {!subjects.length && <p className="empty">공부한 과목이 여기에 모여요.</p>}
      </Box>
      <Box title="HABIT" label="습관 달성" className="habit-box">
        <ul className="subject-bars habit-bars">
          {state.habits.map((h) => {
            const n = keys.filter((d) => state.habitLog[d]?.includes(h.id)).length
            return <li key={h.id}><span>{h.name}</span><span>{n}일</span><i style={{ width: `${(n / keys.length) * 100}%` }} /></li>
          })}
        </ul>
      </Box>
      {span === 'month' && (
        <div className="reflect">
          <Box title="GOOD" label="잘한 점" ink={`review/${date.slice(0, 7)}/good`}><GoalText state={state} id={goalKey('good', date)} label="잘한 점" placeholder="이번 달 잘한 점" /></Box>
          <Box title="BAD" label="아쉬운 점" ink={`review/${date.slice(0, 7)}/bad`}><GoalText state={state} id={goalKey('bad', date)} label="아쉬운 점" placeholder="이번 달 아쉬운 점" /></Box>
          <Box title="NEXT" label="다음 달에 할 것" ink={`review/${date.slice(0, 7)}/next`}><GoalText state={state} id={goalKey('next', date)} label="다음 달에 할 것" placeholder="다음 달에 바꿀 것" /></Box>
        </div>
      )}
    </div>
  )
}
