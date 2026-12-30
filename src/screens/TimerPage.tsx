import { useEffect, useState } from 'react'
import { sum, timeBySubject, type Session } from '../lib/sessions'
import type { State } from '../lib/state'
import { dayRange, formatClock, formatDuration, HOUR, MIN } from '../lib/time'
import { startTimer, stopTimer, type TimerMode } from '../lib/timer'
import { update } from '../store'
import { Digits, hue, Icon, Segmented } from '../ui'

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

  // 한 바퀴 60분: 스톱워치는 지난 만큼, 뽀모도로는 남은 만큼 칠한다
  const passed = timer ? now - timer.startedAt : 0
  const length = timer?.phase === 'break' ? timer.breakMs : timer?.focusMs ?? settings.focusMin * MIN
  const painted = mode === 'pomodoro' ? Math.min(HOUR, Math.max(0, length - passed)) : passed % HOUR
  const stop = () => update((s) => stopTimer(s, Date.now()), '타이머를 멈췄어요')

  return (
    <div className="timer-page spread">
      <h1 className="sr-only">타이머</h1>
      <section className="clock" style={current && hue(current.color)}>
        <Segmented<TimerMode> label="타이머 방식" value={mode} options={[['stopwatch', '스톱워치'], ['pomodoro', '뽀모도로']]}
          onChange={(m) => { if (timer) stop(); setPicked(m) }} />
        <Dial minutes={painted / MIN} resting={timer?.phase === 'break'} />
        <p className="clock-time" role="timer"><Digits>{timer ? timerClock(state, now) : formatClock(mode === 'pomodoro' ? settings.focusMin * MIN : 0)}</Digits></p>
        <p className="clock-label">
          {!timer ? (mode === 'pomodoro' ? `${settings.focusMin}분 집중하고 ${settings.breakMin}분 쉬어요` : '과목을 골라 시작하세요')
            : timer.phase === 'break' ? '쉬는 시간' : `${current?.name} 공부 중`}
        </p>
        {timer && <button type="button" className="primary stop" onClick={stop}>{timer.phase === 'break' ? '휴식 끝내기' : '멈추기'}</button>}
      </section>
      <section>
        <div className="section-head"><h2>TODAY</h2><p className="hand">{formatDuration(sum(times))}</p></div>
        <ul className="timer-subjects">
          {state.subjects.filter((s) => !s.hidden).map((s) => {
            const running = timer?.subjectId === s.id && timer.phase === 'focus'
            return (
              <li key={s.id} style={hue(s.color)}>
                <button type="button" aria-pressed={running}
                  onClick={() => (running ? stop() : update((x) => startTimer(x, s.id, mode, Date.now())))}>
                  <span className="marker-text">{s.name}</span>
                  <span className="time"><Digits>{formatClock(times[s.id] ?? 0)}</Digits></span>
                  <span className={`round${running ? ' on' : ''}`}><Icon name={running ? 'stop' : 'play'} /></span>
                </button>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}

function Dial({ minutes, resting }: { minutes: number; resting?: boolean }) {
  return (
    <svg className={`dial${resting ? ' resting' : ''}`} viewBox="0 0 240 240" aria-hidden="true">
      <circle className="dial-fill" cx="120" cy="120" r="42" pathLength="60" strokeDasharray={`${minutes} 60`} transform="rotate(-90 120 120)" />
      {Array.from({ length: 60 }, (_, i) => (
        <path key={i} d={`M120 ${i % 5 ? 32 : 28}V36`} transform={`rotate(${i * 6} 120 120)`} strokeWidth={i % 5 ? 0.8 : 1.6} />
      ))}
      <circle cx="120" cy="120" r="84" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i * Math.PI) / 6
        return <text key={i} x={120 + Math.sin(a) * 104} y={120 - Math.cos(a) * 104 + 4.5}>{i * 5}</text>
      })}
      <circle className="dial-pin" cx="120" cy="120" r="4" />
    </svg>
  )
}
