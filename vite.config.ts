import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// 글꼴마다 글자 크기가 달라서, 어떤 글씨체를 골라도 줄에 맞도록 크기를 맞춘다
const FONT_SIZE: Record<string, number> = { 'nanum-pen-script': 114, gaegu: 92, 'gamja-flower': 92, 'poor-story': 86, jua: 82, 'gowun-dodum': 80, 'nanum-gothic': 76 }
const fitFonts: Plugin = {
  name: 'fit-fonts',
  enforce: 'pre',
  transform(code, id) {
    const size = FONT_SIZE[id.match(/@fontsource\/([^/]+)\/index\.css/)?.[1] ?? '']
    if (size) return code.replaceAll('@font-face {', `@font-face {\n  size-adjust: ${size}%;`)
  },
}

export default defineConfig({
  base: './',
  plugins: [
    fitFonts,
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'SOLPLAN 스터디 플래너',
        short_name: 'SOLPLAN',
        description: '할 일, 타이머, 10분 타임테이블을 한 화면에서',
        lang: 'ko',
        display: 'standalone',
        start_url: '.',
        scope: '.',
        background_color: '#fdfdfb',
        theme_color: '#fdfdfb',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      // 글꼴까지 저장해 두어 인터넷이 없어도 똑같이 보인다
      // 기본 글씨체만 미리 받고, 나머지는 고른 것만 받아서 저장한다
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png}', '**/{Pretendard,hi-melody}*.woff2'],
        runtimeCaching: [{ urlPattern: /\.woff2$/, handler: 'CacheFirst', options: { cacheName: 'fonts' } }],
      },
    }),
  ],
})
