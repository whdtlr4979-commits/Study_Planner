import { expect, test } from 'vitest'
import { addPoint, bottom, outline, parseInk, touches, type Stroke } from './ink'

const line: Stroke = { pen: 0, size: 2, p: [0, 0, 50, 100, 0, 50] }

test('촘촘한 점은 버린다', () => {
  const p: number[] = []
  addPoint(p, 0, 0, 0.5)
  addPoint(p, 0.5, 0.5, 0.5)
  addPoint(p, 3.14159, 0, 0.5)
  expect(p).toEqual([0, 0, 50, 3.1, 0, 50])
})
test('지우개는 점과 점 사이의 선도 지운다', () => {
  expect(touches(line, 50, 5, 6)).toBe(true)
  expect(touches(line, 50, 20, 6)).toBe(false)
  expect(touches({ ...line, p: [5, 5, 50] }, 6, 6, 6)).toBe(true)
})
test('점 하나만 찍어도 그려진다', () => {
  expect(outline({ pen: 0, size: 3, p: [5, 5, 50] })).toMatch(/^M.*Z$/)
  expect(outline({ pen: 3, size: 16, p: [5, 5, 0, 60, 5, 0] })).not.toContain('NaN')
})
test('백업의 깨진 획은 버리고, 펜 글씨가 없는 백업은 null', () => {
  expect(parseInk(undefined)).toBeNull()
  expect(parseInk({ a: { w: 300, strokes: [line, { pen: 9, size: 1, p: [1, 1, 1] }, { pen: 0, size: 1, p: [1, 1] }, null] }, b: 3, c: null })).toEqual({ a: { w: 300, strokes: [line] } })
  expect(bottom({ w: 1, strokes: [{ ...line, p: [0, 40, 50] }] })).toBe(40)
})
