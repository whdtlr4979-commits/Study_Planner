import { paint } from './sessions'
import type { State } from './state'
import { MIN } from './time'

export type TimerMode = 'stopwatch' | 'pomodoro'
export interface Timer {
  subjectId: string
  mode: TimerMode
  phase: 'focus' | 'break'
  startedAt: number
  focusMs: number
  breakMs: number
}

export const MIN_RECORD = 10_000

const record = (state: State, start: number, end: number, subjectId: string) =>
  end - start < MIN_RECORD ? state.sessions : paint(state.sessions, start, end, subjectId)

/** 뽀모도로의 끝난 단계를 처리한다. 앱이 꺼져 있던 동안 지나간 단계도 한꺼번에 처리한다. */
export function advanceTimer(state: State, now: number): State {
  const t = state.timer
  if (!t || t.mode !== 'pomodoro') return state
  if (t.phase === 'focus') {
    const end = t.startedAt + t.focusMs
    if (now < end) return state
    return advanceTimer(
      { ...state, sessions: record(state, t.startedAt, end, t.subjectId), timer: { ...t, phase: 'break', startedAt: end } },
      now,
    )
  }
  return now < t.startedAt + t.breakMs ? state : { ...state, timer: null }
}

export function stopTimer(state: State, now: number): State {
  const s = advanceTimer(state, now)
  if (!s.timer) return s
  const { phase, startedAt, subjectId } = s.timer
  return { ...s, sessions: phase === 'focus' ? record(s, startedAt, now, subjectId) : s.sessions, timer: null }
}

export function startTimer(state: State, subjectId: string, mode: TimerMode, now: number): State {
  const { focusMin, breakMin } = state.settings
  return {
    ...stopTimer(state, now),
    timer: { subjectId, mode, phase: 'focus', startedAt: now, focusMs: focusMin * MIN, breakMs: breakMin * MIN },
  }
}
