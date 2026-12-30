import { expect, test } from 'vitest'
import { carryOver, initialState, parseState, type State, type Task } from './state'
import { achievement, streak } from './stats'

const task = (over: Partial<Task>): Task => ({ id: 'a', date: '2026-12-30', subjectId: 's1', text: '비문학', status: 'todo', carried: false, ...over })
const withTasks = (...tasks: Task[]): State => ({ ...initialState(), tasks })

test('넘기면 못 한 일만 복사되고, 두 번 눌러도 중복되지 않는다', () => {
  const s = withTasks(task({ id: 'a' }), task({ id: 'b', status: 'done' }), task({ id: 'c', status: 'partial' }))
  const once = carryOver(s, '2026-12-30', '2026-12-31')
  const next = once.tasks.filter((t) => t.date === '2026-12-31')
  expect(next).toHaveLength(2)
  expect(next.every((t) => t.status === 'todo' && !t.carried)).toBe(true)
  expect(once.tasks.find((t) => t.id === 'c')!.status).toBe('partial')
  expect(carryOver(once, '2026-12-30', '2026-12-31')).toEqual(once)
})
test('저장한 상태는 그대로 복원된다', () => {
  const s = withTasks(task({}))
  expect(parseState(JSON.parse(JSON.stringify(s)))).toEqual(s)
})
test('플래너 데이터가 아니면 null', () => {
  for (const bad of [null, 3, 'x', [], {}, { app: 'solplan' }, { app: 'other', subjects: [] }]) expect(parseState(bad)).toBeNull()
})
test('일부가 깨진 데이터는 깨진 항목만 버린다', () => {
  const s = JSON.parse(JSON.stringify(withTasks(task({}))))
  s.tasks.push({ id: 'z', date: '2026-99-99' }, null, { ...task({ id: 'y' }), subjectId: '없는과목' })
  s.sessions = [{ id: 'q', subjectId: 's1', start: 100, end: 50 }, { id: 'r', subjectId: 's1', start: 0, end: 50 }]
  s.settings = { dayStart: 99, focusMin: 'a' }
  s.timer = { mode: 'pomodoro' }
  const p = parseState(s)!
  expect(p.tasks).toHaveLength(1)
  expect(p.sessions).toHaveLength(1)
  expect(p.settings).toEqual(initialState().settings)
  expect(p.timer).toBeNull()
})
test('달성률: 덜 함은 절반', () => {
  expect(achievement([])).toBeNull()
  expect(achievement([task({ status: 'done' }), task({ status: 'partial' }), task({}), task({ status: 'missed' })])).toBe(38)
})
test('연속 공부일: 오늘 아직 안 했으면 어제까지로 센다', () => {
  const studied = new Set(['2026-12-27', '2026-12-28', '2026-12-29'])
  expect(streak((d) => studied.has(d), '2026-12-30')).toBe(3)
  expect(streak((d) => studied.has(d), '2026-12-29')).toBe(3)
  expect(streak((d) => studied.has(d), '2027-01-01')).toBe(0)
})
