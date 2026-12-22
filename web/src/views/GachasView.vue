<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { NAlert, NEmpty, NInput, NSpin, NTabPane, NTabs, NTag } from '@/ui'
import { useCatalogStore } from '@/stores/catalog'
import {
  buildGachaPeriods,
  formatGachaCountdown,
  pickGachaSchedule,
  type GachaPeriod,
  type GachaScheduleState,
} from '@/lib/gachaSchedule'
import { optImage } from '@/lib/images'
import type { GachaIndexItem } from '@/types'

interface GachaCardEntry {
  item: GachaIndexItem
  periods: GachaPeriod[]
  schedule: GachaScheduleState | null
}

type TabKey = 'all' | 'normal' | 'event' | 'rare' | 'category' | 'collab'

const TABS: { key: TabKey; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'normal', label: '常駐轉蛋' },
  { key: 'event', label: '活動轉蛋' },
  { key: 'rare', label: '稀有池' },
  { key: 'category', label: '角色分類' },
  { key: 'collab', label: '合作' },
]

const catalog = useCatalogStore()

const loading = ref(true)
const loadError = ref('')
const tab = ref<TabKey>('all')
const slideDir = ref<'next' | 'prev'>('next')
const dragX = ref(0)
const dragging = ref(false)
const keyword = ref('')
const now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | undefined

const tabIndex = computed(() => {
  const i = TABS.findIndex(t => t.key === tab.value)
  return i < 0 ? 0 : i
})

function switchTab(next: TabKey) {
  const from = TABS.findIndex(t => t.key === tab.value)
  const to = TABS.findIndex(t => t.key === next)
  if (to < 0 || to === from) return
  slideDir.value = to > from ? 'next' : 'prev'
  tab.value = next
}

function stepTab(delta: number) {
  const target = TABS[tabIndex.value + delta]
  if (target) switchTab(target.key)
}

interface SwipeStart {
  id: number
  x: number
  y: number
  time: number
}

const SWIPE_THRESHOLD = 48
const SWIPE_MAX_DRAG = 96
let swipe: SwipeStart | null = null
let swipeLocked = false
let swallowClick = false
let swallowTimer: ReturnType<typeof setTimeout> | undefined

function resetSwipe() {
  swipe = null
  swipeLocked = false
  dragX.value = 0
  dragging.value = false
}

function onPointerDown(e: PointerEvent) {
  if (e.pointerType === 'mouse' && e.button !== 0) return
  if (swipe || (e.target instanceof Element && e.target.closest('input, textarea, select'))) return
  swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, time: performance.now() }
  swipeLocked = false
  dragX.value = 0
  dragging.value = false
}

function onPointerMove(e: PointerEvent) {
  if (!swipe || swipe.id !== e.pointerId) return
  const dx = e.clientX - swipe.x
  const dy = e.clientY - swipe.y
  if (!swipeLocked) {
    if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
      resetSwipe()
      return
    }
    if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return
    swipeLocked = true
    dragging.value = true
    try {
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    } catch {
      // Synthetic events in tests may not have an active pointer to capture.
    }
  }
  if (e.pointerType === 'mouse') e.preventDefault()
  const atStart = tabIndex.value === 0 && dx > 0
  const atEnd = tabIndex.value === TABS.length - 1 && dx < 0
  const damp = atStart || atEnd ? 0.22 : 0.55
  dragX.value = Math.max(-SWIPE_MAX_DRAG, Math.min(SWIPE_MAX_DRAG, dx * damp))
}

function finishSwipe(e: PointerEvent, cancelled: boolean) {
  if (!swipe || swipe.id !== e.pointerId) return
  const dx = e.clientX - swipe.x
  const elapsed = Math.max(1, performance.now() - swipe.time)
  const velocity = dx / elapsed
  const wasLocked = swipeLocked
  resetSwipe()
  if (cancelled || !wasLocked) return
  const shouldSwitch = Math.abs(dx) > SWIPE_THRESHOLD || (Math.abs(velocity) > 0.45 && Math.abs(dx) > 24)
  if (!shouldSwitch) return
  swallowClick = true
  if (swallowTimer) clearTimeout(swallowTimer)
  swallowTimer = setTimeout(() => {
    swallowClick = false
  }, 150)
  stepTab(dx < 0 ? 1 : -1)
}

function onPointerCancel(e: PointerEvent) {
  finishSwipe(e, true)
}

function onSwipeClickCapture(e: MouseEvent) {
  if (!swallowClick) return
  e.preventDefault()
  e.stopPropagation()
  swallowClick = false
}

const items = computed<GachaIndexItem[]>(() => catalog.gachas ?? [])
const cards = computed(() =>
  items.value.map(item => ({
    item,
    periods: buildGachaPeriods(item.slug, item.history),
  })),
)

function inTab(item: GachaIndexItem, t: TabKey): boolean {
  if (t === 'all') return true
  if (t === 'collab') return !!item.collab
  return item.type === t
}

function tabCount(t: TabKey): number {
  return items.value.filter(i => inTab(i, t)).length
}

const filtered = computed<GachaCardEntry[]>(() => {
  const q = keyword.value.trim().toLowerCase()
  return cards.value
    .filter(({ item }) => {
      if (!inTab(item, tab.value)) return false
      if (!q) return true
      return [item.name, item.jp_name, item.en_name, item.slug]
        .filter(Boolean)
        .some(v => String(v).toLowerCase().includes(q))
    })
    .map(card => ({ ...card, schedule: pickGachaSchedule(card.periods, now.value) }))
})

function typeLabel(type: string): string {
  switch (type) {
    case 'normal': return '常駐'
    case 'event': return '活動'
    case 'rare': return '稀有池'
    case 'category': return '分類'
    default: return type
  }
}

onMounted(async () => {
  timer = setInterval(() => {
    now.value = Date.now()
  }, 1000)
  try {
    await catalog.ensureGachas()
  } catch (ex) {
    loadError.value = (ex as Error).message ?? String(ex)
  } finally {
    loading.value = false
  }
})

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
  if (swallowTimer) clearTimeout(swallowTimer)
})
</script>

<template>
  <div class="container gachas-page">
    <header class="page-head">
      <h1>轉蛋一覽</h1>
      <p class="muted">貓咪大戰爭的各種合作與非合作轉蛋，共 {{ items.length }} 個轉蛋池。</p>
    </header>

    <NAlert v-if="loadError" type="error" :title="'載入轉蛋資料失敗：' + loadError" class="state-alert" />

    <div v-else-if="loading" class="panel state-box">
      <NSpin size="small" />
      <span>載入轉蛋資料中…</span>
    </div>

    <template v-else>
      <section class="panel controls">
        <NTabs
          :value="tab"
          type="line"
          size="small"
          class="gacha-tabs"
          @update:value="(v: string | number) => switchTab(v as TabKey)"
        >
          <NTabPane
            v-for="t in TABS"
            :key="t.key"
            :name="t.key"
          >
            <template #tab>{{ t.label }} ({{ tabCount(t.key) }})</template>
          </NTabPane>
        </NTabs>
        <NInput
          v-model:value="keyword"
          clearable
          placeholder="搜尋轉蛋名稱（繁中／日文／英文）"
          aria-label="搜尋轉蛋"
        />
      </section>

      <div
        class="tab-swipe-area"
        :class="{ 'is-dragging': dragging }"
        :style="dragX ? { transform: `translateX(${dragX}px)` } : undefined"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="finishSwipe($event, false)"
        @pointercancel="onPointerCancel"
        @click.capture="onSwipeClickCapture"
        @dragstart.prevent
      >
        <Transition :name="`tab-${slideDir}`" mode="out-in">
          <div v-if="filtered.length === 0" key="empty" class="panel empty-box">
            <NEmpty description="沒有符合條件的轉蛋。" />
          </div>

          <div v-else :key="tab" class="gacha-grid">
            <RouterLink
              v-for="(entry, i) in filtered"
              :key="`${entry.item.slug}-${i}`"
              :to="{ name: 'gacha-detail', params: { slug: entry.item.slug } }"
              class="gacha-card panel"
            >
              <div class="gacha-thumb">
                <img :src="optImage(entry.item.img)" :alt="entry.item.name" loading="lazy" draggable="false" />
              </div>
              <div class="gacha-meta">
                <strong class="gacha-name">{{ entry.item.name }}</strong>
                <span v-if="entry.item.jp_name && entry.item.jp_name !== entry.item.name" class="gacha-sub">{{ entry.item.jp_name }}</span>
                <span v-if="entry.item.en_name && entry.item.en_name !== entry.item.name && entry.item.en_name !== entry.item.jp_name" class="gacha-sub">{{ entry.item.en_name }}</span>
                <span class="gacha-tags">
                  <NTag size="tiny" :bordered="false">{{ typeLabel(entry.item.type) }}</NTag>
                  <NTag v-if="entry.item.collab" size="tiny" type="primary" :bordered="false">合作</NTag>
                </span>
                <span
                  v-if="entry.schedule && entry.schedule.status !== 'ended'"
                  class="gacha-countdown-chip"
                  :class="`is-${entry.schedule.status}`"
                >
                  <template v-if="entry.schedule.status === 'active'">
                    活動倒數 {{ formatGachaCountdown(entry.schedule.end - now) }}
                  </template>
                  <template v-else>
                    {{ formatGachaCountdown(entry.schedule.start - now) }} 後開始
                  </template>
                </span>
              </div>
            </RouterLink>
          </div>
        </Transition>
      </div>
    </template>
  </div>
</template>

<style scoped>
.controls {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  margin-bottom: 1rem;
}

.gacha-tabs :deep(.n-tabs-nav) {
  margin-bottom: 0;
}

.gacha-tabs :deep(.n-tabs-pane-wrapper) {
  display: none;
}

.tab-swipe-area {
  touch-action: pan-y;
  will-change: transform;
  transition: transform 0.18s ease;
}

.tab-swipe-area.is-dragging {
  transition: none;
}

.tab-swipe-area.is-dragging .gacha-card {
  pointer-events: none;
}

.tab-swipe-area img {
  -webkit-user-drag: none;
  user-select: none;
}

.tab-next-enter-active,
.tab-next-leave-active,
.tab-prev-enter-active,
.tab-prev-leave-active {
  transition: transform 0.18s ease, opacity 0.18s ease;
}

.tab-next-leave-active,
.tab-prev-leave-active {
  transition-duration: 0.12s;
}

.tab-next-enter-from {
  opacity: 0;
  transform: translateX(34px);
}

.tab-next-leave-to {
  opacity: 0;
  transform: translateX(-26px);
}

.tab-prev-enter-from {
  opacity: 0;
  transform: translateX(-34px);
}

.tab-prev-leave-to {
  opacity: 0;
  transform: translateX(26px);
}

.gacha-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 0.9rem;
}

.gacha-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: var(--text);
  text-decoration: none;
  padding: 0;
  transition: transform 0.14s ease, box-shadow 0.14s ease;
}

.gacha-card:hover {
  text-decoration: none;
  transform: translateY(-2px);
  box-shadow: var(--shadow);
}

.gacha-thumb {
  aspect-ratio: 860 / 360;
  background: var(--surface-2);
  display: grid;
  place-items: center;
  overflow: hidden;
}

.gacha-thumb img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.gacha-meta {
  padding: 0.65rem 0.85rem 0.8rem;
  display: flex;
  flex-direction: column;
  gap: 0.12rem;
}

.gacha-name {
  font-size: 1rem;
}

.gacha-sub {
  font-size: 0.8rem;
  color: var(--text-dim);
}

.gacha-tags {
  display: flex;
  gap: 0.3rem;
  margin-top: 0.35rem;
}

.gacha-countdown-chip {
  align-self: flex-start;
  margin-top: 0.4rem;
  padding: 0.2rem 0.55rem;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-size: 0.76rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.35;
}

.gacha-countdown-chip.is-upcoming {
  background: rgba(217, 119, 6, 0.14);
  color: var(--warn);
}
</style>