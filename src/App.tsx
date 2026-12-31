import { useEffect, useRef, useState } from 'react'
import { sum } from './lib/sessions'
import { liveSessions, studyTimes } from './lib/state'
import { isDateKey, plannerDate } from './lib/time'
import { advanceTimer, stopTimer } from './lib/timer'
import { LOGIN_REQUIRED } from './google'
import { Day } from './screens/Day'
import { GoogleMark, Login } from './screens/Login'
import { Month } from './screens/Month'
import { Review } from './screens/Review'
import { Settings } from './screens/Settings'
import { timerClock, TimerPage } from './screens/TimerPage'
import { Week } from './screens/Week'
import { setTool, useTool } from './ink'
import { InkBar } from './InkLayer'
import { notify, update, useStore } from './store'
import { login, useSync } from './sync'
import { Digits, hue, Icon, Logo } from './ui'

const SCREENS = ['day', 'week', 'month', 'timer', 'review', 'settings'] as const
type Screen = (typeof SCREENS)[number]
const LABELS: Record<Screen, string> = { day: '오늘', week: '주간', month: '월간', timer: '타이머', review: '평가', settings: '설정' }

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
  const pen = useTool().on
  const { account, connected } = useSync()
  const [now, setNow] = useState(Date.now)
  const [tab, param] = useHash().split('/')
  const screen = SCREENS.find((s) => s === tab) ?? 'day'
  const today = plannerDate(now, settings.dayStart)
  const date = isDateKey(param) ? param : today
  const sessions = liveSessions(state, now)
  const studied = (d: string) => sum(studyTimes(state, sessions, [d]))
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
    document.documentElement.dataset.tone = String(settings.tone)
  }, [settings.theme, settings.tone])
  // 글꼴은 쓰인 글자만 나눠 받으므로, 고른 글씨체는 전부 받아 두어야 인터넷 없이도 새 글자를 쓸 수 있다
  useEffect(() => {
    document.documentElement.dataset.font = settings.font
    const family = getComputedStyle(document.documentElement).getPropertyValue('--hand').split(',')[0].replace(/['"]/g, '').trim()
    document.fonts.forEach((f) => { if (f.family.replace(/['"]/g, '') === family) f.load().catch(() => {}) })
  }, [settings.font])
  useEffect(() => { document.title = clock ? `${clock} ${timer?.phase === 'break' ? '휴식' : current?.name}` : 'SOLPLAN' }, [clock, timer, current])
  useEffect(() => { window.scrollTo(0, 0) }, [screen])

  // 보던 날짜를 유지한 채 주간·월간·평가로 옮겨 간다. '오늘'은 언제나 오늘로 간다
  const link = (s: Screen) => `#/${s}${(s === 'week' || s === 'month' || s === 'review') && date !== today ? `/${date}` : ''}`
  const year = date.slice(0, 4)
  const dated = screen !== 'timer' && screen !== 'settings'

  if (LOGIN_REQUIRED && !account) return <Login />
  return (
    <div className="planner">
      <nav className="links" aria-label="메뉴">
        <a className="brand" href="#/day"><Logo />SOLPLAN</a>
        {dated && <button type="button" className="pen-toggle" aria-pressed={pen} onClick={() => setTool({ on: !pen })}><Icon name="pen" />펜으로 쓰기</button>}
        {SCREENS.map((s) => <a key={s} href={link(s)} aria-current={screen === s ? 'page' : undefined}>{LABELS[s]}</a>)}
      </nav>
      <nav className="months" aria-label={`${year}년 월 바로가기`}>
        {Array.from({ length: 12 }, (_, i) => {
          const month = `${year}-${String(i + 1).padStart(2, '0')}`
          return <a key={month} href={`#/${screen === 'review' ? 'review' : 'month'}/${month}-01`} aria-current={dated && date.startsWith(month) ? 'true' : undefined}>{i + 1}<span>월</span></a>
        })}
      </nav>
      <main className={`page page-${screen}`}>
        {saveFailed && <p className="save-failed" role="alert">기록을 저장하지 못했어요. 저장 공간을 비우거나 시크릿 모드를 끄고, 설정에서 백업 파일을 먼저 저장하세요.</p>}
        {screen === 'day' && <Day state={state} sessions={sessions} date={date} today={today} now={now} studied={studied} go={go} />}
        {screen === 'week' && <Week state={state} date={date} today={today} studied={studied} go={go} />}
        {screen === 'month' && <Month state={state} date={date} today={today} studied={studied} go={go} />}
        {screen === 'timer' && <TimerPage state={state} sessions={sessions} today={today} now={now} />}
        {screen === 'review' && <Review state={state} sessions={sessions} date={date} today={today} studied={studied} go={go} />}
        {screen === 'settings' && <Settings state={state} />}
      </main>
      {pen && dated && <InkBar />}
      <div className="floating">
        {LOGIN_REQUIRED && !connected && screen !== 'settings' && <button type="button" className="reconnect" onClick={login}><GoogleMark />구글에 연결해 저장하기</button>}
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
