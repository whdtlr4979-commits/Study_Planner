import { expect, test } from 'vitest'
import { paint, timeBySubject, type Session } from './sessions'

const plain = (s: Session[]) => s.map((x) => [x.subjectId, x.start, x.end])

test('덧칠하면 겹치는 부분이 새 과목으로 바뀐다', () => {
  let s = paint([], 0, 100, 'kor')
  s = paint(s, 40, 60, 'math')
  expect(plain(s)).toEqual([['kor', 0, 40], ['math', 40, 60], ['kor', 60, 100]])
})
test('지우개는 그 구간만 지운다', () => {
  expect(plain(paint(paint([], 0, 100, 'kor'), 0, 30, null))).toEqual([['kor', 30, 100]])
})
test('이어진 같은 과목은 하나로 합친다', () => {
  let s = paint([], 0, 50, 'kor')
  s = paint(s, 50, 100, 'kor')
  s = paint(s, 20, 70, 'kor')
  expect(plain(s)).toEqual([['kor', 0, 100]])
})
test('빈 구간은 무시하고, 잘린 조각의 id는 서로 다르다', () => {
  const a = paint([], 0, 100, 'kor')
  expect(paint(a, 50, 50, 'math')).toEqual(a)
  expect(new Set(paint(a, 40, 60, null).map((x) => x.id)).size).toBe(2)
})
test('구간 안의 시간만 과목별로 더한다', () => {
  const s = paint(paint([], 0, 100, 'kor'), 100, 150, 'math')
  expect(timeBySubject(s, 50, 120)).toEqual({ kor: 50, math: 20 })
})
