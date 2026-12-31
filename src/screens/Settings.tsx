import { useRef, useState, type FormEvent } from 'react'
import { allInk, replaceInk } from '../ink'
import { parseInk, type Ink } from '../lib/ink'
import { newId } from '../lib/sessions'
import { COLOR_COUNT, FONTS, parseState, type Font, type Settings as SettingsType, type State, type Subject, type Theme } from '../lib/state'
import { toKey } from '../lib/time'
import { LOGIN_REQUIRED } from '../google'
import { getState, notify, update } from '../store'
import { login, logout, sync, useSync } from '../sync'
import { hue, Modal, Segmented } from '../ui'

const TONE_NAMES = ['세이지', '베이지', '그레이', '핑크', '블루']
const FONT_NAMES: Record<Font, string> = { melody: '하이멜로디', pen: '나눔손글씨 펜', gaegu: '개구', gamja: '감자꽃', poor: '푸어스토리', jua: '배민 주아', dodum: '고운돋움', gothic: '나눔고딕' }
const COLOR_NAMES = ['산호', '하늘', '겨자', '보라', '초록', '분홍', '올리브', '청록']

export function Settings({ state }: { state: State }) {
  const [restoring, setRestoring] = useState<{ state: State; ink: Record<string, Ink> | null } | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const { settings, subjects } = state
  const set = (n: Partial<SettingsType>) => update((s) => ({ ...s, settings: { ...s.settings, ...n } }))
  const setSubject = (id: string, n: Partial<Subject>, message?: string) =>
    update((s) => ({ ...s, subjects: s.subjects.map((x) => (x.id === id ? { ...x, ...n } : x)) }), message)
  const visible = subjects.filter((s) => !s.hidden)
  const hidden = subjects.filter((s) => s.hidden)

  const addSubject = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const input = e.currentTarget.elements.namedItem('name') as HTMLInputElement
    const name = input.value.trim()
    if (!name) return
    input.value = ''
    const used = visible.map((s) => s.color)
    const free = Array.from({ length: COLOR_COUNT }, (_, i) => i).find((i) => !used.includes(i))
    update((s) => ({ ...s, subjects: [...s.subjects, { id: newId(), name, color: free ?? subjects.length % COLOR_COUNT, hidden: false }] }))
  }
  const backup = async () => {
    const ink = await allInk().catch(() => null)
    if (!ink) return notify('펜 글씨를 읽지 못해 백업하지 못했어요. 다시 시도해 주세요.')
    const url = URL.createObjectURL(new Blob([JSON.stringify({ ...getState(), ink })], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `solplan-${toKey(new Date())}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const pick = async (f: File | undefined) => {
    if (!f) return
    let raw: { ink?: unknown } | null = null
    try { raw = JSON.parse(await f.text()) } catch { /* 아래에서 안내 */ }
    const parsed = parseState(raw)
    if (parsed) setRestoring({ state: { ...parsed, timer: null }, ink: parseInk(raw!.ink) })
    else notify('SOLPLAN 백업 파일이 아니에요. 지금 기록은 그대로예요.')
  }

  const restore = async ({ state: next, ink }: NonNullable<typeof restoring>) => {
    setRestoring(null)
    try {
      const before = await allInk()
      if (ink) await replaceInk(ink)
      update(() => next, '백업을 불러왔어요', () => { if (ink) replaceInk(before).catch(() => notify('펜 글씨를 되돌리지 못했어요.')) })
    } catch {
      notify('펜 글씨를 저장하지 못해 백업을 불러오지 않았어요. 지금 기록은 그대로예요.')
    }
  }

  return (
    <div className="settings">
      <header className="page-head"><h1>설정</h1></header>
      <div className="settings-columns">
      <section>
        {LOGIN_REQUIRED && <AccountSettings />}
        <h2>과목</h2>
        <ul className="subject-list">
          {visible.map((s) => (
            <li key={s.id} style={hue(s.color)}>
              <input defaultValue={s.name} maxLength={12} aria-label="과목 이름"
                onBlur={(e) => { const name = e.target.value.trim(); if (!name) e.target.value = s.name; else if (name !== s.name) setSubject(s.id, { name }) }}
                onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && e.currentTarget.blur()} />
              <div className="colors" role="group" aria-label={`${s.name} 색`}>
                {COLOR_NAMES.map((n, i) => <button type="button" key={n} style={hue(i)} aria-label={n} title={n} aria-pressed={s.color === i} onClick={() => setSubject(s.id, { color: i })} />)}
              </div>
              <button type="button" className="text-button" disabled={visible.length === 1} onClick={() => setSubject(s.id, { hidden: true }, `${s.name} 과목을 숨겼어요. 기록은 남아 있어요.`)}>숨기기</button>
            </li>
          ))}
        </ul>
        <form className="add-subject" onSubmit={addSubject}>
          <input name="name" maxLength={12} placeholder="새 과목 이름" aria-label="새 과목 이름" autoComplete="off" />
          <button className="plain">과목 추가</button>
        </form>
        {hidden.length > 0 && (
          <p className="hidden-subjects">숨긴 과목: {hidden.map((s) => <button type="button" className="text-button" key={s.id} onClick={() => setSubject(s.id, { hidden: false })}>{s.name} 다시 보기</button>)}</p>
        )}
      </section>
      <div>
      <section className="options">
        <h2>타이머와 하루</h2>
        <label>뽀모도로 집중 시간
          <select value={settings.focusMin} onChange={(e) => set({ focusMin: Number(e.target.value) })}>{options([15, 20, 25, 30, 40, 45, 50, 60, 80, 100], settings.focusMin, '분')}</select>
        </label>
        <label>뽀모도로 쉬는 시간
          <select value={settings.breakMin} onChange={(e) => set({ breakMin: Number(e.target.value) })}>{options([5, 10, 15, 20, 30], settings.breakMin, '분')}</select>
        </label>
        <label><span>하루 시작 시각<small>이 시각 전에 한 공부는 전날 기록이 돼요</small></span>
          <select value={settings.dayStart} onChange={(e) => set({ dayStart: Number(e.target.value) })}>{options([0, 3, 4, 5, 6, 7, 8], settings.dayStart, '시')}</select>
        </label>
      </section>
      <section>
        <h2>속지 색</h2>
        <div className="tones" role="group" aria-label="속지 색">
          {TONE_NAMES.map((n, i) => <button type="button" key={n} data-tone={i} aria-pressed={settings.tone === i} onClick={() => set({ tone: i })}><i />{n}</button>)}
        </div>
        <Segmented<Theme> label="종이 색" value={settings.theme} onChange={(theme) => set({ theme })} options={[['light', '흰 종이'], ['dark', '검은 종이'], ['auto', '기기 설정대로']]} />
      </section>
      <section>
        <h2>글씨체</h2>
        <div className="fonts" role="group" aria-label="글씨체">
          {FONTS.map((f) => (
            <button type="button" key={f} data-font={f} aria-label={FONT_NAMES[f]} aria-pressed={settings.font === f} onClick={() => set({ font: f })}>
              <span>수학 30쪽 끝!</span><small>{FONT_NAMES[f]}</small>
            </button>
          ))}
        </div>
      </section>
      <section>
        <h2>백업</h2>
        {LOGIN_REQUIRED ? <p>기록은 내 구글 드라이브에 저장돼요. 따로 보관하고 싶을 때만 백업 파일을 저장하세요.</p> : <>
        <p>기록은 이 기기의 이 브라우저에만 저장돼요. 브라우저 데이터를 지우면 함께 사라지니 가끔 백업해 두세요. 다른 기기로 옮길 때도 백업 파일을 쓰면 돼요.</p>
        <p>아이폰과 아이패드에서는 공유 메뉴의 ‘홈 화면에 추가’로 설치한 뒤 쓰세요. Safari 탭으로만 쓰면 오래 열지 않았을 때 기록이 지워질 수 있어요.</p>
        </>}
        <div className="form-row">
          <button type="button" className="plain" onClick={backup}>백업 파일 저장</button>
          <button type="button" className="plain" onClick={() => file.current!.click()}>백업 불러오기</button>
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
        </div>
      </section>
      </div>
      </div>
      {restoring && (
        <Modal title="백업 불러오기" onClose={() => setRestoring(null)}>
          <p>이 기기의 기록이 백업 내용으로 바뀌어요. 백업에는 할 일 {restoring.state.tasks.length}개, 공부 기록 {restoring.state.sessions.length}개가 들어 있어요.{restoring.ink ? ' 펜 글씨도 함께 바뀌어요.' : ' 펜 글씨는 백업에 없어서 지금 것이 그대로 남아요.'}</p>
          <div className="form-row">
            <button type="button" className="plain" onClick={() => setRestoring(null)}>취소</button>
            <button type="button" className="primary" onClick={() => restore(restoring)}>불러오기</button>
          </div>
        </Modal>
      )}
    </div>
  )
}

function AccountSettings() {
  const { account, connected, saving, lastSaved, error } = useSync()
  const [leaving, setLeaving] = useState<'ask' | 'unsaved' | null>(null)
  const [busy, setBusy] = useState(false)
  const leave = async (force: boolean) => {
    setBusy(true)
    const done = await logout(force)
    setBusy(false)
    if (!done) setLeaving('unsaved')
  }
  return (
    <div className="account">
      <h2>내 계정</h2>
      <p>{account?.name} <small>{account?.email}</small></p>
      <p role="status">{error ? <span className="error">{error}</span> : !connected ? '구글과 연결이 끊겼어요. 지금 쓰는 기록은 이 기기에 남아 있고, 다시 연결하면 저장돼요.'
        : saving ? '드라이브에 저장하는 중…' : lastSaved ? `내 드라이브에 저장했어요. (${new Date(lastSaved).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' })})` : '연결됐어요.'}</p>
      <div className="form-row">
        {connected ? <button type="button" className="plain" disabled={saving} onClick={() => sync()}>지금 저장</button>
          : <button type="button" className="primary" onClick={login}>구글에 다시 연결</button>}
        <button type="button" className="plain" onClick={() => setLeaving('ask')}>로그아웃</button>
      </div>
      {leaving && (
        <Modal title="로그아웃" onClose={() => setLeaving(null)}>
          <div className="form">
            {leaving === 'ask' ? (
              <>
                <p>드라이브에 저장한 뒤 이 기기에서 내 기록을 지워요. 다시 로그인하면 그대로 볼 수 있어요. 여럿이 쓰는 기기라면 구글 계정도 함께 로그아웃하세요.</p>
                <button type="button" className="primary" disabled={busy} onClick={() => leave(false)}>{busy ? '저장하는 중…' : '저장하고 로그아웃'}</button>
              </>
            ) : (
              <>
                <p>드라이브에 저장하지 못했어요. 그냥 나가면 마지막으로 저장한 뒤에 쓴 기록이 사라져요.</p>
                <button type="button" className="primary" onClick={login}>구글에 다시 연결</button>
                <button type="button" className="plain danger" disabled={busy} onClick={() => leave(true)}>기록을 버리고 로그아웃</button>
              </>
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}

const options = (values: number[], current: number, unit: string) =>
  [...new Set([...values, current])].sort((a, b) => a - b).map((v) => <option key={v} value={v}>{v}{unit}</option>)
