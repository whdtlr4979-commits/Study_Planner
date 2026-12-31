import { expect, test } from 'vitest'
import { inkFile, merge3, mergeInk, mergeState, same, untangle } from './merge'
import { initialState, type State, type Task } from './state'

const task = (id: string, n: Partial<Task> = {}): Task => ({ id, date: '2026-12-31', subjectId: 's1', text: id, status: 'todo', carried: false, ...n })
const make = (n: Partial<State>): State => ({ ...initialState(), ...n })

test('두 기기에서 따로 쓴 할 일이 모두 남는다', () => {
  const base = make({ tasks: [task('a')] })
  const m = mergeState(base, make({ tasks: [task('a'), task('b')] }), make({ tasks: [task('a'), task('c')] }))
  expect(m.tasks.map((t) => t.id)).toEqual(['a', 'c', 'b'])
})
test('같은 할 일의 다른 곳을 고치면 둘 다 반영한다', () => {
  const base = make({ tasks: [task('a')] })
  const m = mergeState(base, make({ tasks: [task('a', { status: 'done' })] }), make({ tasks: [task('a', { text: '고침' })] }))
  expect(m.tasks).toEqual([task('a', { status: 'done', text: '고침' })])
})
test('지운 것은 지워지고, 다른 기기에서 고친 것은 남는다', () => {
  const base = make({ tasks: [task('a'), task('b')] })
  const m = mergeState(base, make({ tasks: [] }), make({ tasks: [task('a'), task('b', { status: 'done' })] }))
  expect(m.tasks.map((t) => t.id)).toEqual(['b'])
})
test('새 기기의 기본 과목이 드라이브의 과목을 덮지 않는다', () => {
  const remote = make({ subjects: [{ id: 's1', name: '생명과학', color: 4, hidden: false }], habits: [] })
  expect(mergeState(initialState(), initialState(), remote)).toEqual(remote)
})
test('한 번 합친 결과를 다시 합쳐도 더 바뀌지 않는다', () => {
  const base = make({})
  const a = make({ tasks: [task('a')], notes: { '2026-12-31': { goal: 'ㄱ', review: '', mood: 0, water: 0 } } })
  const b = make({ tasks: [task('b')], habitLog: { '2026-12-31': ['h1'] } })
  const once = mergeState(base, a, b)
  expect(same(mergeState(b, b, once), once)).toBe(true)
  expect(once.notes['2026-12-31'].goal).toBe('ㄱ')
  expect(once.habitLog['2026-12-31']).toEqual(['h1'])
})
test('겹친 공부 시간은 겹치지 않게 정리한다', () => {
  const out = untangle([{ id: '2', subjectId: 'm', start: 50, end: 150 }, { id: '1', subjectId: 'k', start: 0, end: 100 }])
  expect(out.map((s) => [s.subjectId, s.start, s.end])).toEqual([['k', 0, 50], ['m', 50, 150]])
})
test('같은 칸에 두 기기에서 쓴 펜 글씨가 모두 남고, 지운 획은 사라진다', () => {
  const s = (x: number) => ({ pen: 0, size: 2, p: [x, 0, 50] })
  const ink = (...xs: number[]) => ({ m: { w: 300, strokes: xs.map(s) } })
  expect(mergeInk(ink(1, 2), ink(2, 3), ink(1, 2, 4)).m.strokes.map((x) => x.p[0])).toEqual([2, 4, 3])
  expect(mergeInk(ink(1), {}, ink(1))).toEqual({})
  expect(merge3(undefined, undefined, 1)).toBe(1)
})
test('펜 글씨 파일은 달마다 나눈다', () => {
  expect(['2027-05-12/memo', 'week/2027-05-10/goal', 'review/2027-05/good'].map(inkFile)).toEqual(Array(3).fill('ink-2027-05.json'))
})
