import { useState, type FormEvent } from 'react'
import { newId } from '../lib/sessions'
import type { PlanEvent } from '../lib/state'
import { dday, formatDate, weekday } from '../lib/time'
import { update } from '../store'
import { Modal } from '../ui'
import { Box } from './widgets'

export function Schedule({ events, today, date }: { events: PlanEvent[]; today: string; date: string }) {
  const [editing, setEditing] = useState<PlanEvent | 'new' | null>(null)
  return (
    <Box title="SCHEDULE" label="일정" className="schedule-box" aside={<button type="button" className="text-button" onClick={() => setEditing('new')}>추가</button>}>
      {events.map((e) => (
        <button type="button" key={e.id} className="dday" onClick={() => setEditing(e)}>
          <small>{formatDate(e.date)} {weekday(e.date)}</small><span>{e.title}</span>{e.dday && <strong>{dday(today, e.date)}</strong>}
        </button>
      ))}
      {!events.length && <p className="empty">시험이나 수행평가 날짜를 적어 두세요.</p>}
      {editing && <EventModal event={editing === 'new' ? undefined : editing} date={date} onClose={() => setEditing(null)} />}
    </Box>
  )
}

export function EventModal({ event, date, dday: ddayDefault = false, onClose }: { event?: PlanEvent; date: string; dday?: boolean; onClose: () => void }) {
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const title = String(f.get('title')).trim()
    const day = String(f.get('date'))
    if (!title || !day) return
    const next: PlanEvent = { id: event?.id ?? newId(), title, date: day, dday: f.get('dday') === 'on' }
    update((s) => ({ ...s, events: event ? s.events.map((x) => (x.id === event.id ? next : x)) : [...s.events, next] }))
    onClose()
  }
  return (
    <Modal title={event ? '일정 수정' : ddayDefault ? 'D-DAY 추가' : '일정 추가'} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <label>이름<input name="title" defaultValue={event?.title} maxLength={30} required autoComplete="off" placeholder="예: 중간고사" /></label>
        <label>날짜<input type="date" name="date" defaultValue={event?.date ?? date} required /></label>
        <label className="inline"><input type="checkbox" name="dday" defaultChecked={event?.dday ?? ddayDefault} />오늘 화면에 D-DAY로 보여주기</label>
        <button className="primary">{event ? '저장' : '추가'}</button>
        {event && (
          <button type="button" className="plain danger" onClick={() => {
            update((s) => ({ ...s, events: s.events.filter((x) => x.id !== event.id) }), '일정을 삭제했어요')
            onClose()
          }}>삭제</button>
        )}
      </form>
    </Modal>
  )
}
