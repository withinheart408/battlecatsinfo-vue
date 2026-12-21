<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { NAlert, NEmpty, NInput, NSpin } from '@/ui'
import { useCatalogStore } from '@/stores/catalog'
import { optImage } from '@/lib/images'
import type { HistoryYear } from '@/types'

const catalog = useCatalogStore()

const loading = ref(true)
const loadError = ref('')
const keyword = ref('')

const nav = computed(() => catalog.collabs?.nav ?? [])
const filteredNav = computed(() => {
  const q = keyword.value.trim().toLowerCase()
  if (!q) return nav.value
  return nav.value.filter(n =>
    [n.name, n.jp_name, n.en_name, n.slug].filter(Boolean).some(v => String(v).toLowerCase().includes(q)),
  )
})

function historyCount(history: HistoryYear[]): number {
  return history.reduce((sum, [, items]) => sum + items.length, 0)
}

onMounted(async () => {
  try {
    await catalog.ensureCollabs()
  } catch (ex) {
    loadError.value = (ex as Error).message ?? String(ex)
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="container collabs-page">
    <header class="page-head">
      <h1>合作一覽</h1>
      <p class="muted">貓咪大戰爭歷年合作活動、合作限定轉蛋與活動史。</p>
    </header>

    <NAlert v-if="loadError" type="error" :title="'載入合作資料失敗：' + loadError" class="state-alert" />

    <div v-else-if="loading" class="panel state-box">
      <NSpin size="small" />
      <span>載入合作資料中…</span>
    </div>

    <template v-else-if="catalog.collabs">
      <section class="panel panel-pad">
        <div class="nav-head">
          <h2>合作活動列表</h2>
          <NInput
            v-model:value="keyword"
            class="collab-search"
            clearable
            placeholder="搜尋合作名稱"
            aria-label="搜尋合作名稱"
          />
        </div>
        <div v-if="filteredNav.length === 0" class="empty">
          <NEmpty description="沒有符合條件的合作活動。" size="small" />
        </div>
        <div v-else class="collab-grid">
          <RouterLink
            v-for="item in filteredNav"
            :key="item.slug"
            :to="{ name: 'collab-detail', params: { slug: item.slug } }"
            class="collab-card"
          >
            <span class="collab-thumb">
              <img v-if="item.img" :src="optImage(item.img)" :alt="item.name" loading="lazy" />
              <span v-else class="collab-thumb-placeholder">{{ item.name.slice(0, 1) }}</span>
            </span>
            <span class="collab-body">
              <strong>{{ item.name }}</strong>
              <span v-if="item.jp_name && item.jp_name !== item.name" class="sub">{{ item.jp_name }}</span>
              <span v-if="item.en_name && item.en_name !== item.name" class="sub">{{ item.en_name }}</span>
            </span>
          </RouterLink>
        </div>
      </section>

      <section class="panel panel-pad history-panel">
        <h2>合作活動史</h2>
        <p class="muted small">
          資料取自
          <a href="https://forum.gamer.com.tw/C.php?bsn=23772&snA=20642" target="_blank" rel="noopener">【情報】日版歷年合作活動史</a>
          及
          <a href="https://forum.gamer.com.tw/C.php?bsn=23772&snA=19806" target="_blank" rel="noopener">【情報】台版歷年合作活動史</a>
        </p>

        <template v-for="block in [
          { title: '台版歷年合作活動史', rows: catalog.collabs.tw_history },
          { title: '日版歷年合作活動史', rows: catalog.collabs.jp_history },
        ]" :key="block.title">
          <h3>{{ block.title }}（共 {{ historyCount(block.rows) }} 次）</h3>
          <div class="table-wrap">
            <table class="data-table history-table">
              <thead>
                <tr>
                  <th>年份</th>
                  <th>日期</th>
                  <th>合作</th>
                  <th>次數</th>
                </tr>
              </thead>
              <tbody>
                <template v-for="entry in block.rows" :key="entry[0]">
                  <tr class="year-row">
                    <td colspan="4">{{ entry[0] }}年</td>
                  </tr>
                  <tr v-for="(item, i) in entry[1]" :key="entry[0] + i">
                    <td>{{ entry[0] }}</td>
                    <td class="nowrap">{{ item[0] }}</td>
                    <td>{{ item[1] }}</td>
                    <td>{{ item[2] }}</td>
                  </tr>
                </template>
              </tbody>
            </table>
          </div>
        </template>
      </section>
    </template>
  </div>
</template>

<style scoped>
.nav-head {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem 1rem;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.9rem;
}

.nav-head h2 {
  font-size: 1.15rem;
  margin: 0;
}

.collab-search {
  width: min(100%, 280px);
}

.empty {
  color: var(--text-dim);
  padding: 1rem 0 0.4rem;
}

.collab-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 0.75rem;
}

.collab-card {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  overflow: hidden;
  color: var(--text);
  text-decoration: none;
  background: var(--surface);
  transition: transform 0.14s ease, box-shadow 0.14s ease;
}

.collab-card:hover {
  text-decoration: none;
  transform: translateY(-2px);
  box-shadow: var(--shadow);
  border-color: var(--accent);
}

.collab-thumb {
  display: grid;
  place-items: center;
  aspect-ratio: 16 / 7;
  background: var(--surface-2);
  overflow: hidden;
}

.collab-thumb img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.collab-thumb-placeholder {
  font-size: 2rem;
  font-weight: 800;
  color: var(--text-dim);
}

.collab-body {
  display: flex;
  flex-direction: column;
  gap: 0.05rem;
  padding: 0.55rem 0.75rem 0.7rem;
}

.collab-body .sub {
  font-size: 0.78rem;
  color: var(--text-dim);
}

.history-panel {
  margin-top: 1.25rem;
}

.history-panel h2 {
  font-size: 1.15rem;
  margin: 0 0 0.25rem;
}

.history-panel h3 {
  font-size: 1rem;
  margin: 1.1rem 0 0.5rem;
}

.history-table {
  width: 100%;
}

.history-table .year-row td {
  font-weight: 700;
  background: var(--surface-2);
}

.nowrap {
  white-space: nowrap;
}
</style>