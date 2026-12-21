<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { NAlert, NButton, NSpin } from '@/ui'
import { useCatalogStore } from '@/stores/catalog'
import { legacyUrl } from '@/lib/legacy'
import { optImage, optSrcset } from '@/lib/images'
import type { CollabDetail } from '@/types'

const catalog = useCatalogStore()
const route = useRoute()
const router = useRouter()

const loading = ref(true)
const detail = ref<CollabDetail | null>(null)
const loadError = ref('')

const slug = computed(() => String(route.params.slug ?? ''))
const collab = computed(() => detail.value?.collab)

const linkEntries = computed<[string, string][]>(() => {
  const links = collab.value?.links
  return links ? Object.entries(links) : []
})

const stageRows = computed(() => detail.value?.stages ?? [])

async function load(s: string) {
  if (!s) return
  loading.value = true
  loadError.value = ''
  detail.value = null
  try {
    detail.value = await catalog.loadCollabDetail(s)
  } catch (ex) {
    loadError.value = (ex as Error).message ?? String(ex)
  } finally {
    loading.value = false
  }
}

watch(slug, s => { void load(s) }, { immediate: true })

function rewardIsCat(reward: { cat_id?: number }): boolean {
  return reward.cat_id !== undefined && reward.cat_id !== null
}
</script>

<template>
  <div class="container collab-detail-page">
    <p class="crumb">
      <NButton size="small" quaternary @click="router.push('/collabs')">← 回到合作一覽</NButton>
    </p>

    <div v-if="loading" class="panel state-box">
      <NSpin size="small" />
      <span>載入合作資料中…</span>
    </div>

    <NAlert
      v-else-if="loadError || !detail || !collab"
      type="error"
      :title="'找不到合作資料：' + (loadError || slug)"
    />

    <template v-else>
      <header class="collab-head">
        <h1>
          {{ collab.tw_name || collab.jp_name || collab.en_name || detail.slug }}
          <span v-if="collab.jp_name && collab.jp_name !== collab.tw_name" class="sub">{{ collab.jp_name }}</span>
          <span v-if="collab.en_name && collab.en_name !== collab.tw_name && collab.en_name !== collab.jp_name" class="sub">{{ collab.en_name }}</span>
        </h1>
        <img v-if="collab.img" :src="optImage(collab.img)" :srcset="optSrcset(collab.img) || undefined" sizes="(max-width: 700px) 100vw, 700px" :alt="collab.tw_name || detail.slug" class="collab-banner" />
      </header>

      <section v-if="detail.pools.length" class="collab-section">
        <h2>合作限定轉蛋</h2>
        <div class="pool-list">
          <RouterLink
            v-for="pool in detail.pools"
            :key="pool.slug"
            :to="{ name: 'gacha-detail', params: { slug: pool.slug } }"
            class="pool-card panel"
          >
            <span class="pool-name">
              {{ pool.name || pool.jp_name }}
              <span v-if="pool.jp_name && pool.jp_name !== pool.name" class="sub">{{ pool.jp_name }}</span>
            </span>
            <img :src="optImage(pool.img)" :srcset="optSrcset(pool.img) || undefined" sizes="(max-width: 600px) 90vw, 320px" :alt="pool.name" :width="pool.width" :height="pool.height" loading="lazy" />
          </RouterLink>
        </div>
      </section>

      <section v-if="collab.stamp?.length" class="collab-section">
        <h2>登入獎章</h2>
        <div class="unit-icon-row">
          <a v-for="id in collab.stamp" :key="id" :href="legacyUrl('/unit.html?id=' + id)" target="_blank" rel="noopener">
            <img :src="optImage(`/img/u/${id}/0.png`)" :alt="`貓咪 #${id}`" width="104" height="79" loading="lazy" />
          </a>
        </div>
      </section>

      <section v-if="collab.buy?.length" class="collab-section">
        <h2>課金購買貓咪</h2>
        <div class="unit-icon-row">
          <a v-for="id in collab.buy" :key="id" :href="legacyUrl('/unit.html?id=' + id)" target="_blank" rel="noopener">
            <img :src="optImage(`/img/u/${id}/0.png`)" :alt="`貓咪 #${id}`" width="104" height="79" loading="lazy" />
          </a>
        </div>
      </section>

      <section v-if="collab.other?.length" class="collab-section">
        <h2>其他獲取方式的貓咪</h2>
        <div class="unit-icon-row">
          <a v-for="id in collab.other" :key="id" :href="legacyUrl('/unit.html?id=' + id)" target="_blank" rel="noopener">
            <img :src="optImage(`/img/u/${id}/0.png`)" :alt="`貓咪 #${id}`" width="104" height="79" loading="lazy" />
          </a>
        </div>
      </section>

      <section v-if="collab.enemies?.length" class="collab-section">
        <h2>敵人</h2>
        <div class="enemy-icon-row">
          <a v-for="id in collab.enemies" :key="id" :href="legacyUrl('/enemy.html?id=' + id)" target="_blank" rel="noopener">
            <img :src="optImage(`/img/e/${id}/0.png`)" :alt="`敵人 #${id}`" width="64" height="64" loading="lazy" />
          </a>
        </div>
      </section>

      <section v-if="stageRows.length" class="collab-section">
        <h2>關卡</h2>
        <div class="table-wrap panel">
          <table class="data-table collab-stages">
            <thead>
              <tr>
                <th>名稱</th>
                <th>小關數</th>
                <th>1冠</th>
                <th>2冠</th>
                <th>3冠</th>
                <th>4冠</th>
                <th>獎勵</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="st in stageRows" :key="st.stage">
                <td class="stage-name">
                  <a :href="'/stage?s=' + st.stage" target="_blank" rel="noopener">{{ st.name || st.stage }}</a>
                  <span v-if="st.jp_name" class="jp-name">{{ st.jp_name }}</span>
                </td>
                <td class="center">{{ st.len }}</td>
                <td class="center">{{ st.stars?.[0] ?? '' }}</td>
                <td class="center">{{ st.stars?.[1] ?? '' }}</td>
                <td class="center">{{ st.stars?.[2] ?? '' }}</td>
                <td class="center">{{ st.stars?.[3] ?? '' }}</td>
                <td>
                  <span class="reward-list">
                    <template v-for="(reward, ri) in st.rewards" :key="ri">
                      <a v-if="rewardIsCat(reward)" :href="legacyUrl('/unit.html?id=' + reward.cat_id)" target="_blank" rel="noopener">
                        <img :src="optImage(reward.icon)" :alt="reward.name || `貓咪 #${reward.cat_id}`" width="104" height="79" loading="lazy" class="reward-cat" />
                      </a>
                      <img v-else :src="optImage(reward.icon)" :alt="reward.name || '獎勵'" width="128" height="128" loading="lazy" class="reward-item" />
                    </template>
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section v-if="linkEntries.length" class="collab-section">
        <h2>外部連結</h2>
        <ul class="link-list">
          <li v-for="entry in linkEntries" :key="entry[0]">
            <a :href="entry[1]" target="_blank" rel="noopener">{{ entry[0] }}</a>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>

<style scoped>
.crumb {
  margin-bottom: 0.75rem;
}

.collab-head {
  text-align: center;
  margin-bottom: 1rem;
}

.collab-head h1 {
  margin-bottom: 0.5rem;
}

.collab-head .sub {
  display: block;
  font-size: 0.55em;
  font-weight: 500;
  color: var(--text-dim);
}

.collab-banner {
  display: block;
  margin: 0 auto;
  max-width: min(100%, 1400px);
  height: auto;
  border-radius: var(--radius);
}

.collab-section {
  margin-bottom: 1.5rem;
}

.collab-section h2 {
  font-size: 1.15rem;
  margin: 1.25rem 0 0.65rem;
}

.pool-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 0.85rem;
}

.pool-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  padding: 0.85rem;
  color: var(--text);
  text-decoration: none;
  text-align: center;
}

.pool-card:hover {
  text-decoration: none;
  border-color: var(--accent);
  box-shadow: var(--shadow);
}

.pool-name {
  font-weight: 700;
}

.pool-name .sub {
  display: block;
  font-size: 0.78rem;
  font-weight: 400;
  color: var(--text-dim);
}

.pool-card img {
  max-width: 100%;
  height: auto;
  border-radius: var(--radius-sm);
}

.unit-icon-row,
.enemy-icon-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  align-items: center;
}

.unit-icon-row img {
  display: block;
  width: 104px;
  height: 79px;
  object-fit: contain;
  background: var(--surface-2);
  border-radius: 8px;
}

.enemy-icon-row img {
  display: block;
  width: 64px;
  height: 64px;
  object-fit: contain;
  background: var(--surface-2);
  border-radius: 8px;
}

.collab-stages td {
  vertical-align: middle;
}

.stage-name {
  min-width: 140px;
}

.stage-name a {
  font-weight: 600;
}

.jp-name {
  display: block;
  font-size: 0.78rem;
  color: var(--text-dim);
}

.center {
  text-align: center;
}

.reward-list {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 0.25rem;
  align-items: center;
}

.reward-cat {
  width: 104px;
  height: 79px;
  object-fit: contain;
}

.reward-item {
  width: 3.2em;
  height: auto;
}

.link-list {
  margin: 0;
  padding-left: 1.2rem;
  line-height: 1.9;
}
</style>