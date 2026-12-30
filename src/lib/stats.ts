import type { Task } from './state'
import { addDays } from './time'

/** 달성률(%). 할 일이 없으면 null */
export function achievement(tasks: Task[]): number | null {
  if (!tasks.length) return null
  const score = tasks.reduce((n, t) => n + (t.status === 'done' ? 1 : t.status === 'partial' ? 0.5 : 0), 0)
  return Math.round((score / tasks.length) * 100)
}

export function streak(studied: (date: string) => boolean, today: string): number {
  let day = studied(today) ? today : addDays(today, -1)
  let n = 0
  while (studied(day)) {
    n++
    day = addDays(day, -1)
  }
  return n
}
