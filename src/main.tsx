import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import '@fontsource/hi-melody/index.css'
import '@fontsource/nanum-pen-script/index.css'
import '@fontsource/gaegu/index.css'
import '@fontsource/gamja-flower/index.css'
import '@fontsource/poor-story/index.css'
import '@fontsource/jua/index.css'
import '@fontsource/gowun-dodum/index.css'
import '@fontsource/nanum-gothic/index.css'
import './styles.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { App } from './App'
import { startSync } from './sync'

registerSW({ immediate: true })
startSync()
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
