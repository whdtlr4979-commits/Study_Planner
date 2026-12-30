import { useEffect, useRef, useState } from 'react'
import { liveSessions } from './lib/state'
import { isDateKey, plannerDate } from './lib/time'
import { advanceTimer, stopTimer } from './lib/timer'
import { Calendar } from './screens/Calendar'
import { Settings } from './screens/Settings'
import { Stats } from './screens/Stats'
import { timerClock, TimerPage } from './screens/TimerPage'
import { Today } from './screens/Today'
import { notify, update, useStore } from './store'
import { Digits, hue, Icon, Logo } from './ui'

const TABS: [string, string][] = [['today', '오늘'], ['timer', '타이머'], ['calendar', '캘린더'], ['stats', '기록'], ['settings', '설정']]

function useHash() {
  const read = () => location.hash.replace(/^#\/?/, '')
  const [hash, setHash] = useState(read)
  useEffect(() => {
    const on = () => setHash(read())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return hash
}
const go = (hash: string) => { location.hash = `/${hash}` }

let audio: AudioContext | undefined
/** 브라우저는 사용자가 화면을 누른 뒤에만 소리를 허용한다 */
const unlockAudio = () => {
  audio ??= new AudioContext()
  if (audio.state === 'suspended') audio.resume().catch(() => {})
}
function chime() {
  if (!audio) return
  ;[659, 880].forEach((f, i) => {
    const osc = audio!.createOscillator()
    const gain = audio!.createGain()
    const t = audio!.currentTime + i * 0.25
    osc.frequency.value = f
    gain.gain.setValueAtTime(0.2, t)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.6)
    osc.connect(gain).connect(audio!.destination)
    osc.start(t)
    osc.stop(t + 0.6)
  })
}

export function App() {
  const { state, toast, saveFailed } = useStore()
  const { timer, settings } = state
  const [now, setNow] = useState(Date.now)
  const [tab, param] = useHash().split('/')
  const screen = TABS.some(([t]) => t === tab) ? tab : 'today'
  const today = plannerDate(now, settings.dayStart)
  const date = isDateKey(param) ? param : today
  const sessions = liveSessions(state, now)
  const current = state.subjects.find((s) => s.id === timer?.subjectId)
  const clock = timer ? timerClock(state, now) : ''

  useEffect(() => {
    const tick = () => {
      const t = Date.now()
      setNow(t)
      update((s) => advanceTimer(s, t))
    }
    tick()
    const id = setInterval(tick, timer ? 1000 : 20_000)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick) }
  }, [timer])

  // 뽀모도로 단계가 저절로 바뀌면 소리로 알린다
  const prev = useRef(timer)
  useEffect(() => {
    const before = prev.current
    prev.current = timer
    if (before?.mode !== 'pomodoro') return
    if (before.phase === 'focus' && timer?.phase === 'break') { chime(); notify('집중 끝! 잠깐 쉬어요.') }
    if (before.phase === 'break' && !timer && Date.now() >= before.startedAt + before.breakMs) { chime(); notify('쉬는 시간이 끝났어요. 다시 시작해 볼까요?') }
  }, [timer])

  useEffect(() => {
    window.addEventListener('pointerdown', unlockAudio, { once: true })
    navigator.storage?.persist?.().catch(() => {})
  }, [])
  useEffect(() => {
    if (settings.theme === 'auto') delete document.documentElement.dataset.theme
    else document.documentElement.dataset.theme = settings.theme
  }, [settings.theme])
  useEffect(() => { document.title = clock ? `${clock} ${timer?.phase === 'break' ? '휴식' : current?.name}` : 'SOLPLAN' }, [clock, timer, current])
  useEffect(() => { window.scrollTo(0, 0) }, [screen])

  // 날짜나 메뉴를 옮기면 종이를 한 장 넘긴다
  const page = `${TABS.findIndex(([t]) => t === screen)}/${screen === 'today' ? date : ''}`
  const [turn, setTurn] = useState({ page, back: false, count: 0 })
  if (turn.page !== page) setTurn({ page, back: page < turn.page, count: turn.count + 1 })

  return (
    <div className="desk">
      <div className="book">
        <nav className="tabs" aria-label="메뉴">
          {TABS.map(([id, label]) => <a key={id} href={`#/${id}`} aria-current={screen === id ? 'page' : undefined}>{label}</a>)}
        </nav>
        <main className="sheet">
        <i className="rings" aria-hidden="true" />
        {turn.count > 0 && <i key={turn.count} className={`leaf${turn.back ? ' back' : ''}`} aria-hidden="true" />}
        {saveFailed && <p className="save-failed" role="alert">기록을 저장하지 못했어요. 저장 공간을 비우거나 시크릿 모드를 끄고, 설정에서 백업 파일을 먼저 저장하세요.</p>}
        {screen === 'today' && <Today state={state} sessions={sessions} date={date} today={today} now={now} go={go} />}
        {screen === 'timer' && <TimerPage state={state} sessions={sessions} today={today} now={now} />}
        {screen === 'calendar' && <Calendar state={state} sessions={sessions} today={today} go={go} />}
        {screen === 'stats' && <Stats state={state} sessions={sessions} today={today} />}
        {screen === 'settings' && <Settings state={state} />}
        <p className="imprint" aria-hidden="true"><Logo />SOLPLAN</p>
        </main>
      </div>
      <div className="floating">
        {toast && (
          <div className="toast" role="status">
            <span>{toast.text}</span>
            {toast.undo && <button type="button" onClick={toast.undo}>되돌리기</button>}
          </div>
        )}
        {timer && screen !== 'timer' && (
          <div className="mini-timer" style={current && hue(current.color)}>
            <a href="#/timer"><span>{timer.phase === 'break' ? '쉬는 시간' : current?.name}</span><strong><Digits>{clock}</Digits></strong></a>
            <button type="button" className="round on" aria-label="타이머 멈추기" onClick={() => update((s) => stopTimer(s, Date.now()), '타이머를 멈췄어요')}><Icon name="stop" /></button>
          </div>
        )}
      </div>
    </div>
  )
}
