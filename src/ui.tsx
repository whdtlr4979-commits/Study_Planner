import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import type { Subject } from './lib/state'

const PATHS = {
  play: 'M8 5.5l10.5 6.5-10.5 6.5z',
  stop: 'M7 7h10v10H7z',
  prev: 'M14 6l-6 6 6 6',
  next: 'M10 6l6 6-6 6',
  close: 'M6 6l12 12M18 6L6 18',
  pen: 'M5 19l1-4.5L16.5 4l3.5 3.5L9.5 18zM14 6.5l3.5 3.5',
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

/** 손글씨 숫자는 폭이 제각각이라, 시계가 흔들리지 않게 글자마다 같은 폭을 준다 */
export function Digits({ children }: { children: string }) {
  return <span className="digits" aria-label={children}>{[...children].map((c, i) => <i key={i} aria-hidden="true" className={c === ':' ? 'colon' : ''}>{c}</i>)}</span>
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
