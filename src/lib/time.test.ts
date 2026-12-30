import { expect, test } from 'vitest'
import { addDays, dayRange, dday, monthGrid, plannerDate, weekOf } from './time'

const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min).getTime()

test('새벽 공부는 전날 플래너에 속한다', () => {
  expect(plannerDate(at(2027, 1, 1, 1), 6)).toBe('2026-12-31')
  expect(plannerDate(at(2027, 1, 1, 6), 6)).toBe('2027-01-01')
  expect(plannerDate(at(2027, 1, 1, 1), 0)).toBe('2027-01-01')
})
test('dayRange는 시작 시각부터 다음 날 시작 시각까지', () => {
  expect(dayRange('2026-12-31', 6)).toEqual([at(2026, 12, 31, 6), at(2027, 1, 1, 6)])
})
test('날짜 계산', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  expect(addDays('2028-03-01', -1)).toBe('2028-02-29')
  expect(dday('2026-12-30', '2027-11-18')).toBe('D-323')
  expect(dday('2026-12-30', '2026-12-30')).toBe('D-DAY')
  expect(dday('2026-12-30', '2026-12-28')).toBe('D+2')
})
test('주와 달은 월요일에 시작한다', () => {
  expect(weekOf('2027-01-03')[0]).toBe('2026-12-28')
  const g = monthGrid('2027-01-15')
  expect(g[0]).toBe('2026-12-28')
  expect(g.at(-1)).toBe('2027-01-31')
})
