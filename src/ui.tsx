import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import type { Subject } from './lib/state'

const PATHS = {
  today: 'M5 4h14v16H5zM9 9h6M9 13h6M9 17h3',
  timer: 'M12 8v5l3 2M9 2h6M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16z',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
  stats: 'M5 20V11M12 20V4M19 20v-6',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5',
  play: 'M8 5l11 7-11 7z',
  stop: 'M7 7h10v10H7z',
  prev: 'M14 6l-6 6 6 6',
  next: 'M10 6l6 6-6 6',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  eraser: 'M9 20h11M4.5 14.5l9-9 6 6-8.5 8.5H8z',
}
export type IconName = keyof typeof PATHS

export function Icon({ name }: { name: IconName }) {
  const solid = name === 'play' || name === 'stop'
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" fill={solid ? 'currentColor' : 'none'}
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name]} />
    </svg>
  )
}

export function Logo() {
  return (
    <svg className="logo" viewBox="0 0 32 32" aria-hidden="true">
      <path d="M3 24h26" stroke="var(--marker)" strokeWidth="7" />
      <path d="M16 23V6M16 23L9.5 8.5M16 23L22.5 8.5M16 23L5 13.5M16 23L27 13.5"
        stroke="var(--pine)" strokeWidth="2.6" strokeLinecap="round" fill="none" />
    </svg>
  )
}

export const hue = (color: number) => ({ '--hue': `var(--c${color})` }) as CSSProperties

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose() }}
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <header>
          <h2>{title}</h2>
          <button type="button" className="ghost" onClick={onClose} aria-label="닫기"><Icon name="close" /></button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

export function Segmented<T extends string>({ label, value, options, onChange }: {
  label: string
  value: T
  options: [T, string][]
  onChange: (v: T) => void
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button type="button" key={v} aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>
      ))}
    </div>
  )
}

export function SubjectSelect({ subjects, value, name }: { subjects: Subject[]; value?: string; name: string }) {
  return (
    <select name={name} defaultValue={value}>
      {subjects.filter((s) => !s.hidden || s.id === value).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
    </select>
  )
}
