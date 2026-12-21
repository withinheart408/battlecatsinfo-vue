<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { NAlert, NButton, NSpin } from '@/ui'
import { siteVersions, useCatalogStore } from '@/stores/catalog'
import { legacyUrl } from '@/lib/legacy'
import { optImage } from '@/lib/images'

const catalog = useCatalogStore()
const route = useRoute()

const loading = ref(true)
const loadError = ref('')

const comboTypes = computed(() => {
  const combos = catalog.combos
  return combos ? Object.keys(combos) : []
})

const totalCount = computed(() => {
  const combos = catalog.combos
  if (!combos) return 0
  return Object.values(combos).reduce((sum, list) => sum + list.length, 0)
})

function unitSrc(unit: [number, number]): string {
  return optImage(`/img/u/${unit[0]}/${unit[1]}.png`)
}

function onImgError(event: Event) {
  const img = event.target as HTMLImageElement
  if (img.dataset.fallback) return
  img.dataset.fallback = '1'
  img.src = '/uni.png'
}

function slugId(index: number): string {
  return `combo-type-${index}`
}

onMounted(async () => {
  try {
    await catalog.ensureCombos()
    if (route.hash) {
      requestAnimationFrame(() => {
        const el = document.getElementById(decodeURIComponent(route.hash.slice(1)))
        el?.scrollIntoView()
      })
    }
  } catch (ex) {
    loadError.value = (ex as Error).message ?? String(ex)
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="container combos-page">
    <header class="page-head">
      <h1>貓咪聯組一覽</h1>
      <p class="muted">
        全部貓咪聯組與效果（日版 Ver {{ siteVersions.japan }} · 共 {{ totalCount }} 組）
      </p>
      <p class="links-row small">
        <NButton tag="a" target="_blank" rel="noopener" size="tiny" secondary href="https://ponosgames.com/information/appli/battlecats/combo/tw/index.html">官方說明 ↗</NButton>
        <NButton tag="a" target="_blank" rel="noopener" size="tiny" secondary href="https://forum.gamer.com.tw/C.php?bsn=23772&snA=20133">【情報】貓咪大戰爭全聯組統整圖鑑 ↗</NButton>
        <NButton tag="a" size="tiny" secondary :href="legacyUrl('/combo_effect.html')">貓咪聯組效果（舊版）</NButton>
      </p>
    </header>

    <NAlert v-if="loadError" type="error" :title="'載入聯組資料失敗：' + loadError" class="state-alert" />

    <div v-else-if="loading" class="panel state-box">
      <NSpin size="small" />
      <span>載入聯組資料中…</span>
    </div>

    <template v-else-if="catalog.combos">
      <nav class="panel combo-nav" aria-label="聯組分類">
        <NButton
          v-for="(type, i) in comboTypes"
          :key="type"
          tag="a"
          :href="`#${slugId(i)}`"
          size="small"
          round
          secondary
          class="combo-nav-item"
        >
          <span class="combo-nav-index">{{ i + 1 }}.</span> {{ type }}
          <span class="combo-nav-count">{{ catalog.combos[type]?.length ?? 0 }}</span>
        </NButton>
      </nav>

      <section v-for="(type, i) in comboTypes" :key="type" class="combo-section">
        <h2 :id="slugId(i)" class="combo-title">
          <a :href="`#${slugId(i)}`" class="combo-title-link">{{ type }}</a>
        </h2>

        <div class="combo-list">
          <article
            v-for="combo in catalog.combos[type]"
            :id="combo.name"
            :key="combo.name + combo.desc"
            class="combo-row panel"
          >
            <div class="combo-info">
              <a :href="`#${combo.name}`" class="combo-name">{{ combo.name }}</a>
              <p class="combo-desc">{{ combo.desc }}</p>
              <p v-if="combo.requirement" class="combo-meta">{{ combo.requirement }}</p>
              <p v-if="combo.category" class="combo-meta">{{ combo.category }}</p>
            </div>
            <div class="combo-units">
              <template v-for="idx in 5" :key="idx">
                <a
                  v-if="combo.units[idx - 1]"
                  :href="legacyUrl('/unit.html?id=' + combo.units[idx - 1]![0])"
                  class="combo-unit"
                  :title="`#${combo.units[idx - 1]![0]} 型態 ${combo.units[idx - 1]![1]}`"
                >
                  <img
                    :src="unitSrc(combo.units[idx - 1]!)"
                    :alt="`${combo.name} 單位 ${idx}`"
                    width="104"
                    height="79"
                    loading="lazy"
                    @error="onImgError"
                  />
                </a>
                <span v-else class="combo-unit combo-unit-empty" aria-hidden="true"></span>
              </template>
            </div>
          </article>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.links-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem 0.6rem;
  margin: 0.5rem 0 0;
  align-items: center;
}

.combo-nav {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  padding: 0.75rem;
  margin-bottom: 1.25rem;
  position: sticky;
  top: calc(var(--header-h, 56px) + 0.5rem);
  z-index: 5;
}

.combo-nav-item {
  text-decoration: none;
}

.combo-nav-index {
  color: inherit;
  opacity: 0.65;
}

.combo-nav-count {
  font-size: 0.72rem;
  padding: 0 0.4em;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.combo-section {
  margin-bottom: 1.75rem;
}

.combo-title {
  font-size: 1.15rem;
  margin: 0.5rem 0 0.75rem;
  scroll-margin-top: calc(var(--nav-h, 60px) + 4.5rem);
}

.combo-title-link {
  color: inherit;
  text-decoration: none;
}

.combo-list {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.combo-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem 1rem;
  padding: 0.7rem 0.9rem;
  scroll-margin-top: calc(var(--nav-h, 60px) + 4.5rem);
}

.combo-row:target {
  outline: 2px dotted #b5651d;
  outline-offset: 2px;
}

.combo-info {
  flex: 1 1 220px;
  min-width: 200px;
}

.combo-info p {
  margin: 0.1rem 0 0;
}

.combo-name {
  font-weight: 700;
  color: var(--text);
  text-decoration: none;
}

.combo-name:hover {
  color: var(--accent-strong);
  text-decoration: underline;
}

.combo-desc {
  font-size: 0.92rem;
}

.combo-meta {
  font-size: 0.78rem;
  color: var(--text-dim);
}

.combo-units {
  display: flex;
  gap: 0.25rem;
  flex-wrap: wrap;
  align-items: center;
}

.combo-unit {
  display: block;
  width: 104px;
  height: 79px;
  border-radius: 8px;
  overflow: hidden;
  background: var(--surface-2);
  flex-shrink: 0;
}

.combo-unit img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.combo-unit-empty {
  border: 1px dashed var(--border);
  background: transparent;
}

@media (max-width: 640px) {
  .combo-unit {
    width: 60px;
    height: 46px;
  }
}
</style>