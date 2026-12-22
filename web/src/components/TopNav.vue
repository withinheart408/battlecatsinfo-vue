<script setup lang="ts">
import { defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { NButton } from '@/ui'
import { usePrefsStore } from '@/stores/prefs'
import { legacyUrl } from '@/lib/legacy'

// Loaded on demand: the search index + dialog code is the heaviest chunk and
// should never block first paint.
const LiveSearchDialog = defineAsyncComponent(() => import('./LiveSearchDialog.vue'))

const prefs = usePrefsStore()
const route = useRoute()
const router = useRouter()
const searchOpen = ref(false)

// Plain anchors (zero JS): the legacy static site stays one click away.
const legacyNav = [
  { label: '月間任務', href: legacyUrl('/enemy_stage_search.html') },
  { label: '舊版網站', href: legacyUrl('/index.html') },
]

function openSearch() {
  searchOpen.value = true
}

function closeSearch() {
  searchOpen.value = false
}

function onKeydown(event: KeyboardEvent) {
  const key = event.key.toLowerCase()
  const target = event.target as HTMLElement | null
  const editing =
    !!target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  const isShortcut = !event.altKey && (key === '/' || ((event.ctrlKey || event.metaKey) && key === 'p'))
  if (isShortcut && !editing) {
    event.preventDefault()
    openSearch()
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))

const isActiveSection = (prefix: string) => route.path.startsWith(prefix)
</script>

<template>
  <header class="topnav">
    <div class="topnav-inner container-wide">
      <RouterLink to="/" class="brand" aria-label="首頁">
        <span class="brand-mark" aria-hidden="true">🐾</span>
        <span class="brand-text">Battle Cats Info</span>
      </RouterLink>

      <nav class="topnav-links" aria-label="主導覽">
        <RouterLink to="/" exact-active-class="active" class="topnav-link">主頁</RouterLink>
        <RouterLink to="/cats" :class="['topnav-link', { active: isActiveSection('/cats') }]">貓咪</RouterLink>
        <RouterLink to="/compare" :class="['topnav-link', { active: isActiveSection('/compare') }]">比較</RouterLink>
        <RouterLink to="/enemies" :class="['topnav-link', { active: isActiveSection('/enemies') }]">敵人</RouterLink>
        <RouterLink to="/stage" :class="['topnav-link', { active: isActiveSection('/stage') }]">關卡</RouterLink>
        <RouterLink to="/today" :class="['topnav-link', { active: isActiveSection('/today') }]">日曆</RouterLink>
        <RouterLink to="/gachas" :class="['topnav-link', { active: isActiveSection('/gachas') }]">轉蛋</RouterLink>
        <RouterLink to="/collabs" :class="['topnav-link', { active: isActiveSection('/collabs') }]">合作</RouterLink>
        <RouterLink to="/combos" :class="['topnav-link', { active: isActiveSection('/combos') }]">聯組</RouterLink>
        <RouterLink to="/translator" :class="['topnav-link', { active: isActiveSection('/translator') }]">
          翻譯
        </RouterLink>
        <a v-for="item in legacyNav" :key="item.label" :href="item.href" class="topnav-link legacy-link">
          {{ item.label }}
        </a>
      </nav>

      <div class="topnav-actions">
        <NButton
          quaternary
          size="small"
          class="icon-btn"
          title="快速搜尋 (/、Ctrl+P / ⌘P)"
          aria-label="快速搜尋"
          @click="openSearch"
        >
          <template #icon>
            <svg class="ico" viewBox="0 0 50 50" aria-hidden="true">
              <path
                d="M 21 3 C 11.621094 3 4 10.621094 4 20 C 4 29.378906 11.621094 37 21 37 C 24.710938 37 28.140625 35.804688 30.9375 33.78125 L 44.09375 46.90625 L 46.90625 44.09375 L 33.90625 31.0625 C 36.460938 28.085938 38 24.222656 38 20 C 38 10.621094 30.378906 3 21 3 Z M 21 5 C 29.296875 5 36 11.703125 36 20 C 36 28.296875 29.296875 35 21 35 C 12.703125 35 6 28.296875 6 20 C 6 11.703125 12.703125 5 21 5 Z"
              />
            </svg>
          </template>
          <span class="search-hint">搜尋</span>
          <kbd>/</kbd>
        </NButton>

        <NButton
          quaternary
          circle
          size="small"
          class="icon-btn"
          :title="prefs.isDark ? '切換為淺色主題' : '切換為深色主題'"
          aria-label="切換佈景主題"
          @click="prefs.toggleThemeMode()"
        >
          <svg v-if="!prefs.isDark" class="ico" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M12,22 C17.5228475,22 22,17.5228475 22,12 C22,6.4771525 17.5228475,2 12,2 C6.4771525,2 2,6.4771525 2,12 C2,17.5228475 6.4771525,22 12,22 Z M12,20 L12,4 C16.418278,4 20,7.581722 20,12 C20,16.418278 16.418278,20 12,20 Z"
            />
          </svg>
          <svg v-else class="ico" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 3a7 7 0 0 1 0 14V5zm0-2a1 1 0 0 1 1 1v1a1 1 0 1 1-2 0V4a1 1 0 0 1 1-1zm0 16a1 1 0 0 1 1 1v1a1 1 0 1 1-2 0v-1a1 1 0 0 1 1-1zM4 11h1a1 1 0 1 1 0 2H4a1 1 0 1 1 0-2zm15 0h1a1 1 0 1 1 0 2h-1a1 1 0 1 1 0-2zM5.64 5.64l.7.7a1 1 0 0 1-1.42 1.42l-.7-.71a1 1 0 0 1 1.42-1.41zm12.72 12.72l.7.7a1 1 0 0 1-1.41 1.42l-.71-.71a1 1 0 0 1 1.42-1.41zM5.64 18.36a1 1 0 0 1 0-1.41l.7-.71a1 1 0 1 1 1.42 1.42l-.71.7a1 1 0 0 1-1.41 0zM18.36 5.64a1 1 0 0 1 0 1.41l-.7.71a1 1 0 1 1-1.42-1.42l.71-.7a1 1 0 0 1 1.41 0z"
            />
          </svg>
        </NButton>

        <NButton
          quaternary
          circle
          size="small"
          class="icon-btn"
          :class="{ active: isActiveSection('/settings') }"
          title="設定"
          aria-label="設定"
          @click="router.push('/settings')"
        >
          <svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M20.1 9.2214C18.29 9.2214 17.55 7.9414 18.45 6.3714C18.97 5.4614 18.66 4.3014 17.75 3.7814L16.02 2.7914C15.23 2.3214 14.21 2.6014 13.74 3.3914L13.63 3.5814C12.73 5.1514 11.25 5.1514 10.34 3.5814L10.23 3.3914C9.78 2.6014 8.76 2.3214 7.97 2.7914L6.24 3.7814C5.33 4.3014 5.02 5.4714 5.54 6.3814C6.45 7.9414 5.71 9.2214 3.9 9.2214C2.86 9.2214 2 10.0714 2 11.1214V12.8814C2 13.9214 2.85 14.7814 3.9 14.7814C5.71 14.7814 6.45 16.0614 5.54 17.6314C5.02 18.5414 5.33 19.7014 6.24 20.2214L7.97 21.2114C8.76 21.6814 9.78 21.4014 10.25 20.6114L10.36 20.4214C11.26 18.8514 12.74 18.8514 13.65 20.4214L13.76 20.6114C14.23 21.4014 15.25 21.6814 16.04 21.2114L17.77 20.2214C18.68 19.7014 18.99 18.5314 18.47 17.6314C17.56 16.0614 18.3 14.7814 20.11 14.7814C21.15 14.7814 22.01 13.9314 22.01 12.8814V11.1214C22 10.0814 21.15 9.2214 20.1 9.2214ZM12 15.2514C10.21 15.2514 8.75 13.7914 8.75 12.0014C8.75 10.2114 10.21 8.7514 12 8.7514C13.79 8.7514 15.25 10.2114 15.25 12.0014C15.25 13.7914 13.79 15.2514 12 15.2514Z"
            />
          </svg>
        </NButton>
      </div>
    </div>
  </header>

  <LiveSearchDialog v-if="searchOpen" @close="closeSearch" />
</template>

<style scoped>
.topnav {
  position: sticky;
  top: 0;
  z-index: 1000;
  height: var(--header-h);
  background: color-mix(in srgb, var(--surface) 92%, transparent);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--border);
}

.topnav-inner {
  height: 100%;
  display: flex;
  align-items: center;
  gap: 0.9rem;
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  color: var(--text);
  font-weight: 800;
  font-size: 1.02rem;
  letter-spacing: 0.01em;
  white-space: nowrap;
  flex-shrink: 0;
}

.brand:hover {
  text-decoration: none;
  color: var(--accent-strong);
}

.brand-mark {
  font-size: 1.15rem;
}

.topnav-links {
  display: flex;
  align-items: center;
  gap: 0.1rem;
  height: 100%;
  overflow-x: auto;
  scrollbar-width: none;
  flex: 1 1 auto;
  min-width: 0;
}

.topnav-links::-webkit-scrollbar {
  display: none;
}

.topnav-link {
  display: inline-flex;
  align-items: center;
  height: 100%;
  padding: 0 0.7rem;
  color: var(--text);
  font-size: 0.95rem;
  font-weight: 500;
  white-space: nowrap;
  border-bottom: 2px solid transparent;
  text-decoration: none;
}

.topnav-link:hover {
  color: var(--accent-strong);
  text-decoration: none;
}

.topnav-link.active {
  color: var(--accent-strong);
  border-bottom-color: var(--accent);
  font-weight: 700;
}

.legacy-link {
  color: var(--text-dim);
}

.topnav-actions {
  display: flex;
  align-items: center;
  gap: 0.2rem;
  flex-shrink: 0;
}

.icon-btn {
  height: 36px;
  color: var(--text);
}

.icon-btn.active {
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.ico {
  width: 19px;
  height: 19px;
  fill: currentColor;
  flex-shrink: 0;
}

.search-hint {
  font-size: 0.86rem;
  color: var(--text-dim);
}

kbd {
  margin-left: 0.1rem;
  font-family: inherit;
  font-size: 0.74rem;
  border: 1px solid var(--border-strong);
  border-radius: 5px;
  padding: 0 0.35em;
  color: var(--text-dim);
  background: var(--surface-2);
}

@media (max-width: 860px) {
  .brand-text,
  .search-hint,
  kbd {
    display: none;
  }

  .topnav-link {
    padding: 0 0.55rem;
    font-size: 0.9rem;
  }
}
</style>