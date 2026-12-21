import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import { TextSearcher, stagePageHref } from '@/domain/generated/search.mjs'
import './styles/main.css'

// Stable bridge for the optional mobile-enhance overlay (home instant search).
;(window as any).__bcSearchModule = { t: TextSearcher, n: stagePageHref }

const app = createApp(App)
app.use(createPinia())
app.use(router)
app.mount('#app')