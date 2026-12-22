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
const keyword = ref('')
const now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | undefined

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
          @update:value="(v: string | number) => (tab = v as TabKey)"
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

      <div v-if="filtered.length === 0" class="panel empty-box">
        <NEmpty description="沒有符合條件的轉蛋。" />
      </div>

      <div v-else class="gacha-grid">
        <RouterLink
          v-for="(entry, i) in filtered"
          :key="`${entry.item.slug}-${i}`"
          :to="{ name: 'gacha-detail', params: { slug: entry.item.slug } }"
          class="gacha-card panel"
        >
          <div class="gacha-thumb">
            <img :src="optImage(entry.item.img)" :alt="entry.item.name" loading="lazy" />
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