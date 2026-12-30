import { useEffect, useState } from 'react'
import { sum, timeBySubject, type Session } from '../lib/sessions'
import type { State } from '../lib/state'
import { dayRange, formatClock, formatDuration, HOUR } from '../lib/time'
import { startTimer, stopTimer, type TimerMode } from '../lib/timer'
import { update } from '../store'
import { hue, Icon, Segmented } from '../ui'
import { HourRow } from './Timetable'

/** 화면에 보여줄 시간: 스톱워치는 지난 시간, 뽀모도로는 남은 시간 */
export function timerClock(state: State, now: number): string {
  const t = state.timer
  if (!t) return formatClock(0)
  const passed = now - t.startedAt
  if (t.mode === 'stopwatch') return formatClock(passed)
  return formatClock((t.phase === 'focus' ? t.focusMs : t.breakMs) - passed + 999)
}

export function TimerPage({ state, sessions, today, now }: { state: State; sessions: Session[]; today: string; now: number }) {
  const { timer, settings } = state
  const [picked, setPicked] = useState<TimerMode>('stopwatch')
  const mode = timer?.mode ?? picked
  const times = timeBySubject(sessions, ...dayRange(today, settings.dayStart))
  const current = state.subjects.find((s) => s.id === timer?.subjectId)
  const hour = Math.floor(now / HOUR) * HOUR

  // 타이머 화면을 보는 동안 화면이 꺼지지 않게 한다(지원하는 기기만)
  const active = timer !== null
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | undefined
    let gone = false
    const request = () => {
      if (document.hidden) return
      navigator.wakeLock.request('screen').then((l) => { if (gone) l.release(); else lock = l }).catch(() => {})
    }
    request()
    document.addEventListener('visibilitychange', request)
    return () => {
      gone = true
      document.removeEventListener('visibilitychange', request)
      lock?.release()
    }
  }, [active])

  return (
    <div className="timer-page">
      <h1 className="page-title">타이머</h1>
      <Segmented<TimerMode> label="타이머 방식" value={mode} options={[['stopwatch', '스톱워치'], ['pomodoro', '뽀모도로']]}
        onChange={(m) => { if (timer) update((s) => stopTimer(s, Date.now()), '타이머를 멈췄어요'); setPicked(m) }} />
      <div className="clock" style={current && hue(current.color)}>
        <p className="clock-label">
          {!timer ? (mode === 'pomodoro' ? `${settings.focusMin}분 집중하고 ${settings.breakMin}분 쉬어요` : '과목을 골라 시작하세요')
            : timer.phase === 'break' ? '쉬는 시간' : `${current?.name} 공부 중`}
        </p>
        <p className="clock-time" role="timer">{timer ? timerClock(state, now) : mode === 'pomodoro' ? formatClock(settings.focusMin * 60_000) : '00:00:00'}</p>
        <div className="hours single">
          <div className="hour-labels" aria-hidden="true"><span>{new Date(now).getHours()}시</span></div>
          <div className="hour-grid"><HourRow start={hour} sessions={sessions} subjects={state.subjects} /></div>
        </div>
        {timer && (
          <button type="button" className="primary stop" onClick={() => update((s) => stopTimer(s, Date.now()), '타이머를 멈췄어요')}>
            <Icon name="stop" />{timer.phase === 'break' ? '휴식 끝내기' : '멈추기'}
          </button>
        )}
      </div>
      <div className="section-head"><h2>오늘 공부</h2><strong>{formatDuration(sum(times))}</strong></div>
      <ul className="timer-subjects">
        {state.subjects.filter((s) => !s.hidden).map((s) => {
          const running = timer?.subjectId === s.id && timer.phase === 'focus'
          return (
            <li key={s.id} style={hue(s.color)}>
              <button type="button" aria-pressed={running}
                onClick={() => (running ? update((x) => stopTimer(x, Date.now()), '타이머를 멈췄어요') : update((x) => startTimer(x, s.id, mode, Date.now())))}>
                <span className={`round${running ? ' on' : ''}`}><Icon name={running ? 'stop' : 'play'} /></span>
                <span>{s.name}</span>
                <span className="time">{formatClock(times[s.id] ?? 0)}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
