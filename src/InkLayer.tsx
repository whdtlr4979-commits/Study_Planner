import { memo, useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { getTool, inkReady, sawPen, setInk, setTool, undoInk, useCanUndo, useInk, useTool } from './ink'
import { addPoint, bottom, isMarker, outline, PENS, touches, type Ink, type Stroke } from './lib/ink'

let penDown = false
let lastPen = 0
/** 펜으로 쓰는 동안 닿은 손바닥이 화면을 밀지 않게 한다 */
const writing = () => penDown || Date.now() - lastPen < 500

const Path = memo(({ stroke }: { stroke: Stroke }) => <path className={`ink-${stroke.pen}`} d={outline(stroke)} />)

/** 부모 칸 위에 겹치는 투명한 종이. 글씨는 칸의 왼쪽 위를 기준으로 저장한다 */
export function InkLayer({ id }: { id: string }) {
  const ink = useInk(id)
  const tool = useTool()
  const svg = useRef<SVGSVGElement>(null)
  const live = useRef<SVGPathElement>(null)
  const draft = useRef<{ pointer: number; stroke: Stroke | null; w: number; from: [number, number]; far: boolean; before: Ink | null; last: readonly [number, number] } | null>(null)
  const [width, setWidth] = useState(0)
  const [erased, setErased] = useState<Ink | null>(null)
  const shown = erased ?? ink
  const scale = shown && width ? Math.min(1, width / shown.w) : 1

  useLayoutEffect(() => {
    const el = svg.current!
    const watch = new ResizeObserver(() => setWidth(el.clientWidth || el.getBoundingClientRect().width))
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  // 글씨가 칸보다 길면 칸을 늘린다
  const height = Math.ceil(bottom(ink) * scale)
  useLayoutEffect(() => {
    const box = svg.current!.parentElement!
    box.style.setProperty('--ink', `${height}px`)
    box.toggleAttribute('data-inked', height > 0)
  }, [height])
  useEffect(() => {
    const el = svg.current!
    const stop = (e: TouchEvent) => { if (getTool().finger || writing()) e.preventDefault() }
    el.addEventListener('touchstart', stop, { passive: false })
    return () => el.removeEventListener('touchstart', stop)
  }, [])

  const at = (e: { clientX: number; clientY: number }) => {
    const r = svg.current!.getBoundingClientRect()
    return [(e.clientX - r.left) / scale, (e.clientY - r.top) / scale] as const
  }
  const erase = (x: number, y: number) => {
    const d = draft.current!
    const [px, py] = d.last
    d.last = [x, y]
    if (!d.before) return
    // 빠르게 쓸어도 사이의 획을 놓치지 않게, 지나온 길을 촘촘히 나눠 본다
    const steps = Math.max(1, Math.ceil(Math.hypot(x - px, y - py) / 6))
    const path = Array.from({ length: steps }, (_, i) => [px + ((x - px) * (i + 1)) / steps, py + ((y - py) * (i + 1)) / steps])
    const strokes = d.before.strokes.filter((s) => !path.some(([a, b]) => touches(s, a, b, 7 / scale)))
    if (strokes.length === d.before.strokes.length) return
    d.before = { ...d.before, strokes }
    setErased(d.before)
  }

  const down = (e: PointerEvent<SVGSVGElement>) => {
    const pen = e.pointerType === 'pen'
    if (pen) { penDown = true; sawPen() }
    if (draft.current || !inkReady(id) || (e.pointerType === 'touch' && (!getTool().finger || writing())) || (e.pointerType === 'mouse' && e.button !== 0)) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const [x, y] = at(e)
    // 펜 뒤쪽 지우개나 옆 단추도 지우개로 쓴다
    const eraser = tool.eraser || (pen && (e.buttons & 34) > 0)
    const marker = isMarker(tool.pen)
    const stroke = eraser ? null : { pen: tool.pen, size: marker ? (tool.thick ? 22 : 14) : tool.thick ? 5 : 2.8, p: [] as number[] }
    draft.current = { pointer: e.pointerId, stroke, w: ink?.w ?? Math.round(width), from: [e.clientX, e.clientY], far: false, before: ink, last: [x, y] }
    if (stroke) {
      addPoint(stroke.p, x, y, pen ? e.pressure : 0.5)
      live.current!.setAttribute('class', `ink-${stroke.pen}`)
      live.current!.setAttribute('d', outline(stroke))
    } else erase(x, y)
  }
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const d = draft.current
    if (d?.pointer !== e.pointerId) return
    if (Math.hypot(e.clientX - d.from[0], e.clientY - d.from[1]) > 4) d.far = true
    const all = e.nativeEvent.getCoalescedEvents?.() ?? []
    for (const c of all.length ? all : [e.nativeEvent]) {
      const [x, y] = at(c)
      if (d.stroke) addPoint(d.stroke.p, x, y, e.pointerType === 'pen' ? c.pressure : 0.5)
      else erase(x, y)
    }
    if (d.stroke) live.current!.setAttribute('d', outline(d.stroke))
  }
  const up = (e: PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === 'pen') { penDown = false; lastPen = Date.now() }
    const d = draft.current
    if (d?.pointer !== e.pointerId) return
    draft.current = null
    live.current!.setAttribute('d', '')
    if (!d.stroke) {
      if (d.before !== ink) setInk(id, d.before)
      setErased(null)
      return
    }
    // 체크 칸이나 날짜를 톡 치면 글씨가 아니라 누른 것으로 본다
    const button = !d.far && document.elementsFromPoint(e.clientX, e.clientY).map((x) => x.closest<HTMLElement>('.check, .week-head')).find(Boolean)
    if (button) button.click()
    else setInk(id, { w: d.w, strokes: [...(ink?.strokes ?? []), d.stroke] })
  }

  return (
    <svg ref={svg} className={`ink${tool.on ? ' on' : ''}${tool.finger ? ' finger' : ''}`} aria-hidden="true" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      onMouseDown={(e) => e.preventDefault()} onClick={(e) => { e.preventDefault(); e.stopPropagation() }}>
      <g transform={`scale(${scale})`}>
        {shown?.strokes.map((s, i) => <Path key={i} stroke={s} />)}
        <path ref={live} />
      </g>
    </svg>
  )
}

export function InkBar() {
  const tool = useTool()
  const canUndo = useCanUndo()
  useEffect(() => {
    const stop = (e: TouchEvent) => { if (writing() && !(e.target as Element).closest('.ink-bar, nav')) e.preventDefault() }
    document.addEventListener('touchstart', stop, { passive: false })
    return () => document.removeEventListener('touchstart', stop)
  }, [])
  return (
    <div className="ink-bar" role="toolbar" aria-label="펜 도구">
      {PENS.map((name, i) => (
        <button type="button" key={name} className={isMarker(i) ? 'marker' : 'nib'} aria-label={name} title={name} aria-pressed={!tool.eraser && tool.pen === i}
          onClick={() => setTool({ pen: i, eraser: false })}><i className={`ink-${i}`} /></button>
      ))}
      <button type="button" aria-pressed={tool.eraser} onClick={() => setTool({ eraser: true })}>지우개</button>
      <button type="button" aria-pressed={tool.thick} onClick={() => setTool({ thick: !tool.thick })}>굵게</button>
      <button type="button" aria-pressed={tool.finger} onClick={() => setTool({ finger: !tool.finger })}>손가락</button>
      <button type="button" disabled={!canUndo} onClick={undoInk}>되돌리기</button>
      <button type="button" className="done" onClick={() => setTool({ on: false })}>펜 끝내기</button>
    </div>
  )
}
