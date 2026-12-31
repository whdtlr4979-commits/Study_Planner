import { DOMAIN } from '../google'
import { chooseLocalRecords, login, useSync } from '../sync'
import { Logo } from '../ui'

export function GoogleMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

export function Login() {
  const { entering, asking, error } = useSync()
  return (
    <main className="login">
      <Logo />
      <h1>SOLPLAN</h1>
      {entering ? <p role="status">내 기록을 불러오는 중이에요…</p> : asking ? (
        <>
          <p>로그인하기 전에 이 기기에서 쓴 기록이 있어요. 내가 쓴 기록인가요?</p>
          <button type="button" className="primary" onClick={() => chooseLocalRecords(true)}>내 기록이에요, 합치기</button>
          <button type="button" className="plain" onClick={() => chooseLocalRecords(false)}>아니에요, 빼고 시작하기</button>
        </>
      ) : (
        <>
          <p>학교 구글 계정으로 로그인하면 내 기록이 내 드라이브에 저장되고, 다른 기기에서도 이어서 쓸 수 있어요.</p>
          {error && <p className="error" role="alert">{error}</p>}
          <button type="button" className="google" onClick={login}><GoogleMark />Google 계정으로 로그인</button>
          <p className="login-note">@{DOMAIN} 계정만 쓸 수 있어요.<br /><a href="./privacy.html">개인정보 안내</a></p>
        </>
      )}
    </main>
  )
}
