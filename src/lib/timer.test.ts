import { expect, test } from 'vitest'
import { initialState, liveSessions } from './state'
import { advanceTimer, startTimer, stopTimer } from './timer'
import { MIN } from './time'

test('스톱워치를 멈추면 기록된다', () => {
  const s = stopTimer(startTimer(initialState(), 's1', 'stopwatch', 0), 30 * MIN)
  expect(s.timer).toBeNull()
  expect(s.sessions).toMatchObject([{ subjectId: 's1', start: 0, end: 30 * MIN }])
})
test('과목을 바꾸면 앞 과목이 먼저 기록된다', () => {
  const s = startTimer(startTimer(initialState(), 's1', 'stopwatch', 0), 's2', 'stopwatch', 10 * MIN)
  expect(s.sessions).toMatchObject([{ subjectId: 's1', end: 10 * MIN }])
  expect(s.timer).toMatchObject({ subjectId: 's2', startedAt: 10 * MIN })
})
test('10초 미만은 기록하지 않는다', () => {
  expect(stopTimer(startTimer(initialState(), 's1', 'stopwatch', 0), 9_000).sessions).toEqual([])
})
test('뽀모도로: 집중이 끝나면 기록하고 휴식으로 넘어간다', () => {
  const s = advanceTimer(startTimer(initialState(), 's1', 'pomodoro', 0), 26 * MIN)
  expect(s.sessions).toMatchObject([{ start: 0, end: 25 * MIN }])
  expect(s.timer).toMatchObject({ phase: 'break', startedAt: 25 * MIN })
})
test('뽀모도로 도중 잠들었다 깨어나도 집중 시간만 기록된다', () => {
  const started = startTimer(initialState(), 's1', 'pomodoro', 0)
  for (const s of [advanceTimer(started, 600 * MIN), stopTimer(started, 600 * MIN)]) {
    expect(s.timer).toBeNull()
    expect(s.sessions).toMatchObject([{ start: 0, end: 25 * MIN }])
  }
  expect(liveSessions(started, 600 * MIN)[0].end).toBe(25 * MIN)
})
test('휴식 중에 멈추면 휴식은 기록되지 않는다', () => {
  const s = stopTimer(advanceTimer(startTimer(initialState(), 's1', 'pomodoro', 0), 26 * MIN), 27 * MIN)
  expect(s.sessions).toHaveLength(1)
  expect(s.sessions[0].end).toBe(25 * MIN)
})
test('바뀐 것이 없으면 같은 객체를 돌려준다', () => {
  const s = startTimer(initialState(), 's1', 'pomodoro', 0)
  expect(advanceTimer(s, MIN)).toBe(s)
})
