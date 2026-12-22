<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { NAlert, NButton, NSpin, NTag } from '@/ui'
import { useCatalogStore } from '@/stores/catalog'
import {
  buildGachaPeriods,
  formatGachaCountdown,
  formatGachaPeriodRange,
  pickGachaSchedule,
} from '@/lib/gachaSchedule'
import { optImage, optSrcset } from '@/lib/images'
import type { GachaDetailData } from '@/types'

const catalog = useCatalogStore()
const route = useRoute()
const router = useRouter()

const loading = ref(true)
const detail = ref<GachaDetailData | null>(null)
const loadError = ref('')

const slug = computed(() => String(route.params.slug ?? ''))
const pool = computed(() => detail.value?.pool)
const data = computed<any>(() => detail.value?.data ?? {})
const now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | undefined

const periods = computed(() =>
  pool.value ? buildGachaPeriods(slug.value, pool.value.history) : [],
)
const schedule = computed(() => pickGachaSchedule(periods.value, now.value))

const collabLink = computed<{ name: string; to: string } | null>(() => {
  const c = pool.value?.collab
  if (!Array.isArray(c) || !c[1]) return null
  const m = /\/collab\/(.+)\.html?$/.exec(String(c[1]))
  if (!m) return null
  return { name: String(c[0] ?? ''), to: String(m[1]) }
})

const hasTwUrl = computed(() => !!pool.value?.tw_url)
const hasJpUrl = computed(() => !!pool.value?.jp_url)

async function load(s: string) {
  if (!s) return
  loading.value = true
  loadError.value = ''
  detail.value = null
  try {
    detail.value = await catalog.loadGachaDetail(s)
  } catch (ex) {
    loadError.value = (ex as Error).message ?? String(ex)
  } finally {
    loading.value = false
  }
}

watch(slug, s => { void load(s) }, { immediate: true })

onMounted(() => {
  timer = setInterval(() => {
    now.value = Date.now()
  }, 1000)
})

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})
</script>

<template>
  <div class="container gacha-page">
    <p class="crumb">
      <NButton size="small" quaternary @click="router.push('/gachas')">← 回到轉蛋一覽</NButton>
    </p>

    <div v-if="loading" class="panel state-box">
      <NSpin size="small" />
      <span>載入轉蛋資料中…</span>
    </div>

    <NAlert
      v-else-if="loadError || !detail || !pool"
      type="error"
      :title="'找不到轉蛋資料：' + (loadError || slug)"
    />

    <template v-else>
      <header class="gacha-head">
        <h1>
          {{ pool.tw_name || pool.jp_name || pool.en_name || detail.slug }}
          <span v-if="pool.jp_name && pool.jp_name !== pool.tw_name" class="sub">{{ pool.jp_name }}</span>
          <span v-if="pool.en_name && pool.en_name !== pool.tw_name && pool.en_name !== pool.jp_name" class="sub">{{ pool.en_name }}</span>
        </h1>
        <p v-if="collabLink" class="muted">
          <RouterLink :to="{ name: 'collab-detail', params: { slug: collabLink.to } }">
            {{ collabLink.name }}合作活動
          </RouterLink>
        </p>
        <div class="banner">
          <img :src="optImage(pool.img)" :srcset="optSrcset(pool.img) || undefined" sizes="(max-width: 860px) 100vw, 860px" :alt="pool.tw_name || detail.slug" :width="detail.width" :height="detail.height" />
        </div>
        <div
          v-if="schedule && schedule.status !== 'ended'"
          class="gacha-countdown"
          :class="`is-${schedule.status}`"
          role="status"
          aria-live="polite"
        >
          <span class="countdown-tag">{{ schedule.status === 'active' ? '活動倒數' : '即將開始' }}</span>
          <strong class="countdown-time">
            {{ formatGachaCountdown(schedule.status === 'active' ? schedule.end - now : schedule.start - now, true) }}
          </strong>
          <span class="countdown-unit">{{ schedule.status === 'active' ? '後結束' : '後開始' }}</span>
          <span class="countdown-range">{{ formatGachaPeriodRange(schedule.start, schedule.end) }}</span>
        </div>
      </header>

      <!-- 角色分類（category） -->
      <section v-if="pool.type === 'category'" class="gacha-section">
        <div class="cat-grid">
          <div v-for="(row, ri) in (data as any[][])" :key="ri" class="cat-row">
            <div v-for="cat in row" :key="cat.id" class="cat-card panel">
              <div class="cat-name">
                {{ cat.name }}
                <span v-if="cat.rate" class="cat-rate"><NTag type="error" size="tiny" :bordered="false">出現機率×{{ cat.rate }}</NTag></span>
              </div>
              <a :href="`/unit?id=${cat.id}`" target="_blank" rel="noopener" class="cat-img">
                <img :src="optImage(cat.img)" :alt="cat.name" width="104" height="79" loading="lazy" />
              </a>
              <div class="cat-desc">
                <template v-for="(d, di) in cat.descs" :key="di">
                  {{ d }}<br />
                </template>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 常駐轉蛋（normal） -->
      <section v-else-if="pool.type === 'normal'" class="gacha-section">
        <div class="table-wrap panel">
          <table class="data-table gacha-table">
            <thead>
              <tr class="head-main"><th colspan="4">轉蛋詳細</th></tr>
              <tr class="head-sub"><th>圖示</th><th>項目</th><th>機率</th><th>總和</th></tr>
            </thead>
            <tbody>
              <tr v-for="(item, i) in data.items" :key="i" :style="{ backgroundColor: item.bgColor || undefined }">
                <td>
                  <img :src="optImage(item.imgSrc)" :style="item.imgStyle || undefined" :width="item.imgWidth" :height="item.imgHeight" loading="lazy" alt="" />
                </td>
                <td>
                  <a v-if="item.info && item.info.id !== undefined" :href="`/unit?id=${item.info.id}`" target="_blank" rel="noopener">
                    {{ item.info.name }}
                  </a>
                  <template v-else>{{ item.info?.name }}</template>
                </td>
                <td>{{ item.rate }}</td>
                <td v-if="item.rateSum" :rowspan="item.rateSum.count">{{ item.rateSum.value }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- 稀有池（rare） -->
      <section v-else-if="pool.type === 'rare'" class="gacha-section">
        <div v-if="data.rarity_descs?.length" class="rarity-descs">
          <template v-for="(d, i) in data.rarity_descs" :key="i">{{ d }}<br /></template>
        </div>

        <div class="table-wrap panel">
          <table class="data-table gacha-table centered">
            <thead>
              <tr class="head-main"><th colspan="4">轉蛋詳細</th></tr>
              <tr class="head-sub"><th>稀有度</th><th>機率</th><th>分母</th><th>單隻</th></tr>
            </thead>
            <tbody>
              <tr v-for="(entry, i) in data.summary" :key="i" :style="{ backgroundColor: entry.bgColor || undefined }">
                <td>{{ entry.name }}</td>
                <td>{{ entry.rate }}</td>
                <td>{{ entry.total }}</td>
                <td>{{ entry.rateEach }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <details v-if="data.item_free" open class="panel group-box">
          <summary class="group-summary">11連自動出現在倉庫</summary>
          <div class="free-cat">
            <a :href="`/unit?id=${data.item_free.id}`" target="_blank" rel="noopener">
              <img :src="optImage(data.item_free.img)" :alt="data.item_free.name" width="104" height="79" loading="lazy" />
            </a>
            <div class="cat-desc">
              <template v-for="(d, i) in data.item_free.descs" :key="i">{{ d }}<br /></template>
            </div>
          </div>
        </details>

        <details v-for="(group, gi) in data.item_groups" :key="gi" open class="panel group-box">
          <summary class="group-summary" :style="{ backgroundColor: group.bgColor || undefined }">{{ group.name }}</summary>
          <div class="group-rows">
            <div v-for="(row, ri) in group.rows" :key="ri" class="group-row">
              <div v-for="cat in row" :key="cat.id" class="group-cat">
                <div class="cat-name">
                  {{ cat.name }}
                  <span v-if="cat.rate" class="cat-rate"><NTag type="error" size="tiny" :bordered="false">出現機率×{{ cat.rate }}</NTag></span>
                </div>
                <a :href="`/unit?id=${cat.id}`" target="_blank" rel="noopener">
                  <img :src="optImage(cat.img)" :alt="cat.name" width="104" height="79" loading="lazy" />
                </a>
                <div class="cat-desc">
                  <template v-for="(d, di) in cat.descs" :key="di">{{ d }}<br /></template>
                </div>
              </div>
            </div>
          </div>
        </details>

        <details v-for="(entry, mi) in data.item_minor" :key="mi" class="panel group-box">
          <summary class="group-summary">{{ entry.name }}</summary>
          <div class="minor-list">
            <template v-for="(cat, ci) in entry.cats" :key="cat.id">
              <a :href="`/unit?id=${cat.id}`" target="_blank" rel="noopener">{{ cat.name }}</a><template v-if="Number(ci) < entry.cats.length - 1">、</template>
            </template>
          </div>
        </details>
      </section>

      <!-- 活動轉蛋（event） -->
      <section v-else-if="pool.type === 'event'" class="gacha-section">
        <p v-if="data.ticket" class="ticket-line">
          使用道具：{{ data.ticket.name }}
          <img :src="optImage(`/img/r/${data.ticket.id}.png`)" :alt="data.ticket.name" width="128" height="128" class="ticket-img" loading="lazy" />
        </p>

        <div class="table-wrap panel">
          <table class="data-table gacha-table">
            <thead>
              <tr class="head-main"><th :colspan="data.guaranteed ? 5 : 4">轉蛋詳細</th></tr>
              <tr class="head-sub">
                <th>圖示</th>
                <th>項目</th>
                <th>機率</th>
                <th>總和</th>
                <th v-if="data.guaranteed">實際機率</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(item, i) in data.items" :key="i" :style="{ backgroundColor: item.bgColor || undefined }">
                <td>
                  <img :src="optImage(item.imgSrc)" :style="item.imgStyle || undefined" :width="item.imgWidth" :height="item.imgHeight" loading="lazy" alt="" />
                </td>
                <td>
                  <template v-if="item.info">
                    <a v-if="item.info.id !== undefined" :href="`/unit?id=${item.info.id}`" target="_blank" rel="noopener">{{ item.info.name }}</a>
                    <template v-else>{{ item.info.name }}</template>
                    <template v-if="item.info.must">{{ item.info.must }}</template>
                  </template>
                </td>
                <td>{{ item.rate }}</td>
                <td v-if="item.rateSum" :rowspan="item.rateSum.count">{{ item.rateSum.value }}</td>
                <td v-if="data.guaranteed">{{ item.rateActual }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-if="data.guaranteed" class="muted small">有*標示為每 {{ data.guaranteed_drop }} 抽必定可獲得的限定角色</p>

        <template v-if="pool.stage && data.farm">
          <p class="sub-title"><a :href="'/stage?s=' + pool.stage" target="_blank" rel="noopener">{{ data.farm.map_name }}</a></p>
          <div class="table-wrap panel">
            <table class="data-table farm-table">
              <thead>
                <tr class="head-main">
                  <th>關卡</th><th>日文</th><th>統率力</th><th>期望值</th><th>每1200統率力</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(st, i) in data.farm.stages" :key="i">
                  <td>{{ st.name_tw }}</td>
                  <td>{{ st.name_jp }}</td>
                  <td>{{ st.energy }}</td>
                  <td>{{ st.average }}</td>
                  <td>{{ st.per1200 }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>

        <template v-if="data.max?.length">
          <p class="sub-title">角色加值上限</p>
          <div class="table-wrap panel">
            <table class="data-table farm-table">
              <tbody>
                <tr>
                  <td></td>
                  <td v-for="(item, i) in data.max" :key="i">{{ item.name }}</td>
                </tr>
                <tr>
                  <td>繁中版</td>
                  <td v-for="(item, i) in data.max" :key="i">
                    <template v-if="item.plus_tw !== ''">Lv. {{ item.base }}+{{ item.plus_tw }}</template>
                    <template v-else>N/A</template>
                  </td>
                </tr>
                <tr>
                  <td>日文版</td>
                  <td v-for="(item, i) in data.max" :key="i">Lv. {{ item.base }}+{{ item.plus_jp }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>

        <template v-if="data.featured_items?.length">
          <p class="sub-title">主打道具（每 {{ data.featured_guaranteed_count }} 抽必定獲得）</p>
          <div class="table-wrap panel">
            <table class="data-table farm-table">
              <tbody>
                <tr>
                  <td>名稱</td>
                  <td v-for="(item, i) in data.featured_items" :key="i">{{ item.name }}</td>
                </tr>
                <tr>
                  <td>圖示</td>
                  <td v-for="(item, i) in data.featured_items" :key="i">
                    <img :src="optImage(`/img/r/${item.id}.png`)" :alt="item.name" width="128" height="128" class="featured-img" loading="lazy" />
                  </td>
                </tr>
                <tr>
                  <td>機率</td>
                  <td v-for="(item, i) in data.featured_items" :key="i">{{ item.rate }}%</td>
                </tr>
                <tr>
                  <td>上限</td>
                  <td v-for="(item, i) in data.featured_items" :key="i">{{ item.max }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
      </section>

      <section v-if="pool.history?.length" class="gacha-section">
        <p class="sub-title">轉蛋歷史：</p>
        <ul class="history-list">
          <li v-for="(h, i) in pool.history" :key="i">{{ h }}</li>
        </ul>
      </section>

      <footer class="gacha-foot muted small">
        <div class="foot-links">
          <NButton v-if="hasTwUrl" tag="a" :href="pool.tw_url" target="_blank" rel="noopener" size="small" secondary>
            繁中版官方介紹 ↗
          </NButton>
          <NButton v-if="hasJpUrl" tag="a" :href="pool.jp_url" target="_blank" rel="noopener" size="small" secondary>
            日文版官方介紹 ↗
          </NButton>
        </div>
        <span v-if="hasTwUrl || hasJpUrl">（連結可能失效）</span>
      </footer>
    </template>
  </div>
</template>

<style scoped>
.crumb {
  margin-bottom: 0.75rem;
}

.gacha-head {
  text-align: center;
  margin-bottom: 1.25rem;
}

.gacha-head h1 {
  margin-bottom: 0.3rem;
}

.gacha-head .sub {
  display: block;
  font-size: 0.55em;
  font-weight: 500;
  color: var(--text-dim);
}

.banner {
  margin-top: 0.85rem;
}

.banner img {
  display: block;
  margin: 0 auto;
  width: min(100%, 860px);
  height: auto;
  border-radius: var(--radius);
}

.gacha-countdown {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: center;
  gap: 0.35rem 0.55rem;
  width: fit-content;
  max-width: 100%;
  margin: 0.85rem auto 0;
  padding: 0.55rem 0.95rem;
  border: 1px solid color-mix(in srgb, var(--accent) 35%, transparent);
  border-radius: var(--radius-sm);
  background: var(--accent-soft);
  color: var(--text);
}

.gacha-countdown.is-upcoming {
  border-color: rgba(217, 119, 6, 0.4);
  background: rgba(217, 119, 6, 0.12);
}

.countdown-tag {
  padding: 0.1rem 0.45rem;
  border-radius: 999px;
  background: var(--accent);
  color: var(--accent-contrast);
  font-size: 0.78rem;
  font-weight: 700;
}

.gacha-countdown.is-upcoming .countdown-tag {
  background: #b45309;
  color: #fff;
}

.countdown-time {
  color: var(--accent-strong);
  font-size: 1.1rem;
  font-variant-numeric: tabular-nums;
}

.gacha-countdown.is-upcoming .countdown-time {
  color: var(--warn);
}

.countdown-unit {
  color: var(--text-dim);
  font-size: 0.86rem;
}

.countdown-range {
  width: 100%;
  color: var(--text-dim);
  font-size: 0.78rem;
  font-variant-numeric: tabular-nums;
}

.gacha-section {
  margin-bottom: 1.25rem;
}

.gacha-table {
  margin: 0 auto;
}

.gacha-table.centered th,
.gacha-table.centered td {
  text-align: center;
}

.head-main th {
  background: var(--surface-2);
  font-size: 1.05rem;
}

.head-sub th {
  color: var(--text-dim);
}

.cat-grid {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.cat-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 0.75rem;
}

.cat-card {
  padding: 0.75rem;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.3rem;
}

.cat-name {
  font-weight: 700;
}

.cat-rate {
  display: block;
  margin-top: 0.2rem;
}

.cat-img {
  display: block;
}

.cat-img img,
.free-cat img,
.group-cat img {
  display: block;
  width: 104px;
  height: 79px;
  object-fit: contain;
}

.cat-desc {
  font-size: 0.8em;
  color: var(--text-dim);
  line-height: 1.45;
}

.rarity-descs {
  font-size: 0.85em;
  color: var(--text-dim);
  text-align: center;
  margin-bottom: 0.75rem;
}

.group-box {
  margin: 0.85rem auto;
  max-width: 1200px;
  padding: 0.75rem 1rem;
}

.group-summary {
  cursor: pointer;
  font-weight: 700;
  display: inline-block;
  padding: 0.25em 0.9em;
  border-radius: 999px;
  background: var(--surface-2);
  border: 1px solid var(--border);
}

.group-rows {
  margin-top: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.group-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 0.75rem;
}

.group-cat {
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
}

.free-cat {
  margin-top: 0.75rem;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.3rem;
}

.minor-list {
  margin-top: 0.6rem;
  line-height: 1.7;
}

.ticket-line {
  text-align: center;
  margin-bottom: 0.75rem;
}

.ticket-img {
  display: block;
  margin: 0.35rem auto 0;
  width: 5em;
  height: auto;
}

.sub-title {
  margin: 1.4rem 0 0.5rem;
  font-weight: 700;
}

.farm-table {
  margin: 0 auto;
}

.featured-img {
  width: 5em;
  height: auto;
}

.history-list {
  margin: 0;
  padding-left: 1.2rem;
  color: var(--text-dim);
  line-height: 1.7;
}

.gacha-foot {
  text-align: center;
  margin-top: 1.25rem;
}

.foot-links {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.5rem;
  margin-bottom: 0.4rem;
}
</style>