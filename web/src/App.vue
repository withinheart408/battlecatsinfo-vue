<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterView, useRoute, useRouter } from 'vue-router'
import { NConfigProvider, darkTheme, zhTW } from '@/ui'
import { darkOverrides, lightOverrides } from '@/ui/theme'
import TopNav from '@/components/TopNav.vue'
import AppFooter from '@/components/AppFooter.vue'
import { usePrefsStore } from '@/stores/prefs'
import { TOP_TABS, swipedTopTabIndex, topTabIndexByRouteName } from '@/lib/topTabs'

const prefs = usePrefsStore()
const theme = computed(() => (prefs.isDark ? darkTheme : null))
const overrides = computed(() => (prefs.isDark ? darkOverrides : lightOverrides))

const route = useRoute()
const router = useRouter()
const pageEl = ref<HTMLElement | null>(null)
const pageDir = ref<'next' | 'prev'>('next')
const currentTabIndex = computed(() => topTabIndexByRouteName(route.name))
const viewKey = computed(() => String(route.name ?? route.path))

const SWIPE_START = 10
const SWIPE_THRESHOLD = 56

interface TouchSwipe {
  x: number
  y: number
  time: number
  lock: 'h' | 'v' | null
}

let swipe: TouchSwipe | null = null
let suppressClick = false
let suppressTimer: ReturnType<typeof setTimeout> | undefined

watch(
  () => route.name,
  (to, from) => {
    swipe = null
    const toIndex = topTabIndexByRouteName(to)
    const fromIndex = topTabIndexByRouteName(from)
    if (toIndex >= 0 && fromIndex >= 0 && toIndex !== fromIndex) {
      pageDir.value = toIndex > fromIndex ? 'next' : 'prev'
    }
  },
  { flush: 'sync' },
)

function shouldIgnoreSwipe(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  if (
    target.closest(
      'input, textarea, select, [contenteditable="true"], .n-tabs-nav, .n-base-selection, .n-slider, [data-swipe-ignore]',
    )
  ) {
    return true
  }
  let el: Element | null = target
  while (el && el !== pageEl.value) {
    if (el instanceof HTMLElement) {
      const overflowX = getComputedStyle(el).overflowX
      if ((overflowX === 'auto' || overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 2) {
        return true
      }
    }
    el = el.parentElement
  }
  return false
}

function onTouchStart(e: TouchEvent) {
  if (e.touches.length !== 1 || currentTabIndex.value < 0 || shouldIgnoreSwipe(e.target)) {
    swipe = null
    return
  }
  const t = e.touches[0]
  swipe = { x: t.clientX, y: t.clientY, time: performance.now(), lock: null }
}

function onTouchMove(e: TouchEvent) {
  if (!swipe || e.touches.length !== 1) return
  const t = e.touches[0]
  const dx = t.clientX - swipe.x
  const dy = t.clientY - swipe.y
  if (!swipe.lock) {
    if (Math.abs(dx) < SWIPE_START && Math.abs(dy) < SWIPE_START) return
    if (Math.abs(dy) >= Math.abs(dx)) {
      swipe.lock = 'v'
      return
    }
    if (swipedTopTabIndex(currentTabIndex.value, dx) < 0) {
      swipe.lock = 'v'
      return
    }
    swipe.lock = 'h'
  }
  if (swipe.lock === 'h' && e.cancelable) e.preventDefault()
}

function onTouchEnd(e: TouchEvent) {
  if (!swipe) return
  const gesture = swipe
  swipe = null
  if (gesture.lock !== 'h') return
  const t = e.changedTouches[0]
  if (!t) return
  const dx = t.clientX - gesture.x
  const elapsed = Math.max(1, performance.now() - gesture.time)
  const velocity = dx / elapsed
  const targetIndex = swipedTopTabIndex(currentTabIndex.value, dx)
  if (targetIndex < 0) return
  const shouldSwitch =
    Math.abs(dx) > SWIPE_THRESHOLD || (Math.abs(velocity) > 0.45 && Math.abs(dx) > 24)
  if (!shouldSwitch) return

  suppressClick = true
  if (suppressTimer) clearTimeout(suppressTimer)
  suppressTimer = setTimeout(() => {
    suppressClick = false
  }, 180)

  pageDir.value = targetIndex > currentTabIndex.value ? 'next' : 'prev'
  void router.push(TOP_TABS[targetIndex].to)
}

function onTouchCancel() {
  swipe = null
}

function onClickCapture(e: MouseEvent) {
  if (!suppressClick) return
  e.preventDefault()
  e.stopPropagation()
  suppressClick = false
}

onMounted(() => {
  const el = pageEl.value
  if (!el) return
  el.addEventListener('touchstart', onTouchStart, { passive: true })
  el.addEventListener('touchmove', onTouchMove, { passive: false })
  el.addEventListener('touchend', onTouchEnd, { passive: true })
  el.addEventListener('touchcancel', onTouchCancel, { passive: true })
})

onBeforeUnmount(() => {
  const el = pageEl.value
  if (el) {
    el.removeEventListener('touchstart', onTouchStart)
    el.removeEventListener('touchmove', onTouchMove)
    el.removeEventListener('touchend', onTouchEnd)
    el.removeEventListener('touchcancel', onTouchCancel)
  }
  if (suppressTimer) clearTimeout(suppressTimer)
})
</script>

<template>
  <NConfigProvider :theme="theme" :theme-overrides="overrides" :locale="zhTW" abstract>
    <TopNav />
    <main ref="pageEl" class="page" @click.capture="onClickCapture">
      <RouterView v-slot="{ Component }">
        <Transition :name="`page-${pageDir}`" mode="out-in">
          <component :is="Component" :key="viewKey" />
        </Transition>
      </RouterView>
    </main>
    <AppFooter />
  </NConfigProvider>
</template>