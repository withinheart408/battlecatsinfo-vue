<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { NInput, NModal } from '@/ui'
import type { InputInst } from '@/ui'
import {
  fetchValidated,
  schemas,
  type CatRecord,
  type EnemyRecord,
} from '@/lib/data-schemas'
import type { MapData, StageData } from '@/lib/stage'
import type {
  CollabNavItem,
  GachaIndexItem,
  TranslationRow,
} from '@/types'
import { useCatalogStore } from '@/stores/catalog'
import { buildSearchSections, type SearchBundle, type SearchSection } from '@/lib/liveSearch'

const emit = defineEmits<{ (e: 'close'): void }>()

const MAX_RESULTS = 15

const catalog = useCatalogStore()
const inputRef = ref<InputInst | null>(null)
const query = ref('')
const dataError = ref('')
const bodyRef = ref<HTMLElement | null>(null)

function emptyBundle(): SearchBundle {
  return {
    cats: [],
    enemies: [],
    maps: [],
    stages: [],
    catTranslations: new Map(),
    enemyTranslations: [],
    stageTranslations: [],
    gachas: [],
    collabs: [],
    moreLoading: true,
    hadError: false,
  }
}

const bundle = shallowRef<SearchBundle | null>(null)
let started = false
let disposed = false

function warmPinyin(texts: unknown[]) {
  const warm = window.__bcPinyinWarm
  if (typeof warm !== 'function') return
  try {
    warm(texts.filter((t): t is string => typeof t === 'string' && !!t))
  } catch {
    // Pinyin warm-up is an optional enhancement.
  }
}

/**
 * Load every search category independently and merge partial results as
 * soon as they arrive, so the dialog can show cats/enemies before slower
 * stage and gacha data finishes.
 */
function startLoading() {
  if (started) return
  started = true
  bundle.value = emptyBundle()

  let pending = 5
  let success = 0
  let anyFailed = false
  let finished = false

  const done = (patch: Partial<SearchBundle>, ok: boolean) => {
    if (disposed) return
    if (ok) success += 1
    else anyFailed = true
    pending -= 1
    const stillLoading = pending > 0
    bundle.value = {
      ...(bundle.value ?? emptyBundle()),
      ...patch,
      moreLoading: stillLoading,
      hadError: anyFailed,
    }
    if (!stillLoading && !finished) {
      finished = true
      if (success === 0) dataError.value = '搜尋資料載入失敗，請稍後再試'
    }
  }

  Promise.all([
    fetchValidated<CatRecord[]>('/data/cat.json', schemas.cats),
    catalog.ensureTranslations('tcat'),
  ])
    .then(([list, tcat]) => {
      const names: string[] = []
      for (const cat of list) {
        for (const form of cat.forms ?? []) {
          if (form?.name) names.push(form.name)
        }
      }
      warmPinyin(names)
      done(
        {
          cats: list,
          catTranslations: new Map<number, TranslationRow>(
            tcat.flatMap(item => (typeof item.i === 'number' ? [[item.i, item] as const] : [])),
          ),
        },
        true,
      )
    })
    .catch(err => {
      console.error(err)
      done({}, false)
    })

  Promise.all([
    fetchValidated<EnemyRecord[]>('/data/enemy.json', schemas.enemies),
    catalog.ensureTranslations('tenemy'),
  ])
    .then(([list, tenemy]) => {
      warmPinyin(list.map(enemy => enemy?.name))
      done({ enemies: list, enemyTranslations: tenemy }, true)
    })
    .catch(err => {
      console.error(err)
      done({}, false)
    })

  Promise.all([catalog.ensureTranslations('tstage'), catalog.ensureMapsAndStages()])
    .then(([tstage, mapsData]) => {
      const maps = mapsData.maps
      const stages = mapsData.stages
      warmPinyin([...stages.map(stage => stage?.name), ...maps.map(map => map?.name)])
      done({ maps, stages, stageTranslations: tstage }, true)
    })
    .catch(err => {
      console.error(err)
      done({}, false)
    })

  catalog
    .ensureGachas()
    .then(gachas => done({ gachas }, true))
    .catch(err => {
      console.error(err)
      done({}, false)
    })

  catalog
    .ensureCollabs()
    .then(collabs => done({ collabs: collabs.nav }, true))
    .catch(err => {
      console.error(err)
      done({}, false)
    })
}

const sections = computed<SearchSection[]>(() => {
  const q = query.value.trim()
  const data = bundle.value
  if (!q || !data) return []
  return buildSearchSections(q, data)
})

const total = computed(() => sections.value.reduce((sum, s) => sum + s.total, 0))

const status = computed(() => {
  if (dataError.value) return dataError.value
  const q = query.value.trim()
  if (!q) return '輸入關鍵字即時搜尋貓咪、敵人、關卡、轉蛋、合作'
  const data = bundle.value
  if (!data) return '正在載入搜尋資料……'
  const suffix = data.moreLoading
    ? '（其他分類載入中…）'
    : data.hadError
      ? '（部分分類載入失敗）'
      : '（按 Esc 或點擊空白處關閉）'
  if (total.value === 0) {
    return data.moreLoading
      ? `「${q}」正在搜尋其他分類…`
      : `「${q}」沒有找到符合的結果${suffix}`
  }
  return `「${q}」共找到 ${total.value} 筆結果${suffix}`
})

watch(query, val => {
  if (val.trim() && !started) startLoading()
  nextTick(() => {
    if (bodyRef.value) bodyRef.value.scrollTop = 0
  })
})

function onShowChange(show: boolean) {
  if (!show) emit('close')
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    emit('close')
  }
}

onMounted(async () => {
  nextTick(() => inputRef.value?.focus())
  window.addEventListener('keydown', onKeydown)
  startLoading()
})

onBeforeUnmount(() => {
  disposed = true
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <NModal
    :show="true"
    preset="card"
    class="ls-modal"
    :style="{ width: 'min(94vw, 980px)' }"
    :bordered="false"
    :segmented="{ content: true }"
    aria-label="即時搜尋"
    @update:show="onShowChange"
  >
    <template #header>
      <div class="ls-head">
        <svg class="ls-icon" viewBox="0 0 50 50" aria-hidden="true">
          <path
            d="M 21 3 C 11.621094 3 4 10.621094 4 20 C 4 29.378906 11.621094 37 21 37 C 24.710938 37 28.140625 35.804688 30.9375 33.78125 L 44.09375 46.90625 L 46.90625 44.09375 L 33.90625 31.0625 C 36.460938 28.085938 38 24.222656 38 20 C 38 10.621094 30.378906 3 21 3 Z M 21 5 C 29.296875 5 36 11.703125 36 20 C 36 28.296875 29.296875 35 21 35 C 12.703125 35 6 28.296875 6 20 C 6 11.703125 12.703125 5 21 5 Z"
          />
        </svg>
        <span>即時搜尋</span>
      </div>
    </template>

    <div ref="bodyRef" class="ls-body">
      <NInput
        ref="inputRef"
        v-model:value="query"
        size="large"
        clearable
        placeholder="搜尋貓咪、敵人、關卡、轉蛋、合作…"
        aria-label="搜尋"
      />
      <p class="ls-status">{{ status }}</p>
      <div v-if="sections.length" class="ls-sections">
        <section v-for="section in sections" :key="section.title" class="ls-section">
          <h4>
            <span>{{ section.title }} ({{ section.total }})</span>
            <RouterLink v-if="section.more.to" :to="section.more.to" class="ls-more" @click="emit('close')">
              {{ section.total > MAX_RESULTS ? `顯示前 ${MAX_RESULTS} 筆・查看全部 →` : section.more.label }}
            </RouterLink>
            <a v-else :href="section.more.href" class="ls-more">
              {{ section.total > MAX_RESULTS ? `顯示前 ${MAX_RESULTS} 筆・查看全部 →` : section.more.label }}
            </a>
          </h4>
          <ul class="ls-list">
            <li v-for="(item, idx) in section.items.slice(0, MAX_RESULTS)" :key="idx">
              <RouterLink v-if="item.to" :to="item.to" @click="emit('close')">
                {{ item.main }}
                <span v-if="item.sub" class="ss-sub-large">{{ item.sub }}</span>
              </RouterLink>
              <a v-else :href="item.href" @click="emit('close')">
                {{ item.main }}
                <span v-if="item.sub" class="ss-sub-large">{{ item.sub }}</span>
              </a>
            </li>
          </ul>
        </section>
      </div>
    </div>
  </NModal>
</template>

<style scoped>
.ls-head {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 1.05rem;
  font-weight: 700;
}

.ls-icon {
  width: 20px;
  height: 20px;
  fill: var(--accent);
  flex-shrink: 0;
}

.ls-body {
  max-height: 64vh;
  overflow-y: auto;
}

.ls-status {
  margin: 0.65rem 0 0.9rem;
  color: var(--text-dim);
  font-size: 0.88rem;
}

.ls-sections {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(270px, 1fr));
  gap: 1rem;
}

.ls-section h4 {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 0.5rem;
  margin: 0 0 0.35rem;
  padding-bottom: 0.25rem;
  border-bottom: 2px solid var(--accent);
  font-size: 0.98rem;
}

.ls-more {
  font-size: 0.78rem;
  font-weight: 400;
  white-space: nowrap;
}

.ls-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.ls-list a {
  display: block;
  padding: 0.32rem 0.45rem;
  border-radius: 6px;
  color: inherit;
  text-decoration: none;
}

.ls-list a:hover {
  background: var(--accent-soft);
}
</style>