import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import { TextSearcher, stagePageHref } from '@/domain/generated/search.mjs'
import './styles/main.css'
import '../overlay/mobile-enhance.js'

// Stable bridge for the mobile-enhance overlay (home instant search).
// Typed bridge for the mobile-enhance overlay; env.d.ts keeps the global loose.
window.__bcSearchModule = { t: TextSearcher, n: stagePageHref }

const app = createApp(App)
app.use(createPinia())
app.use(router)
app.mount('#app')