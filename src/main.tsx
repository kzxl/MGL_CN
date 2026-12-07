import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { App } from '@/app/App'

// Font local — chỉ subset Latin + Vietnamese (không Greek/Cyrillic), không CDN
import '@fontsource/plus-jakarta-sans/latin-400.css'
import '@fontsource/plus-jakarta-sans/latin-500.css'
import '@fontsource/plus-jakarta-sans/latin-600.css'
import '@fontsource/plus-jakarta-sans/latin-700.css'
import '@fontsource/plus-jakarta-sans/vietnamese-400.css'
import '@fontsource/plus-jakarta-sans/vietnamese-500.css'
import '@fontsource/plus-jakarta-sans/vietnamese-600.css'
import '@fontsource/plus-jakarta-sans/vietnamese-700.css'

import '@/styles/globals.css'

const rootElement = document.getElementById('root')

if (!rootElement) {
  throw new Error('Không tìm thấy phần tử #root trong index.html')
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
