export interface Session {
  id: string
  subjectId: string
  start: number
  end: number
}

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9)

/** 구간을 과목으로 칠한다(null이면 지운다). 결과는 항상 시간순이며 서로 겹치지 않는다. */
export function paint(sessions: Session[], start: number, end: number, subjectId: string | null): Session[] {
  if (!(end > start)) return sessions
  const out: Session[] = []
  for (const s of sessions) {
    if (s.end <= start || s.start >= end) {
      out.push(s)
      continue
    }
    if (s.start < start) out.push({ ...s, end: start })
    if (s.end > end) out.push({ ...s, id: newId(), start: end })
  }
  if (subjectId) out.push({ id: newId(), subjectId, start, end })
  out.sort((a, b) => a.start - b.start)

  const merged: Session[] = []
  for (const s of out) {
    const prev = merged.at(-1)
    if (prev && prev.subjectId === s.subjectId && prev.end === s.start) merged[merged.length - 1] = { ...prev, end: s.end }
    else merged.push(s)
  }
  return merged
}

/** 구간 안에서 과목별로 공부한 시간(ms) */
export function timeBySubject(sessions: Session[], from: number, to: number): Record<string, number> {
  const out: Record<string, number> = {}
  for (const s of sessions) {
    const t = Math.min(s.end, to) - Math.max(s.start, from)
    if (t > 0) out[s.subjectId] = (out[s.subjectId] ?? 0) + t
  }
  return out
}

export const sum = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0)
