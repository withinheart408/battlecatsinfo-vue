<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import {
  NAlert,
  NButton,
  NEmpty,
  NInputNumber,
  NPopconfirm,
  NProgress,
  NRadio,
  NRadioButton,
  NRadioGroup,
  NTabPane,
  NTabs,
  NTag,
} from '@/ui'
import { usePrefsStore, type ThemeMode, type UnitMode, type RangeMode } from '@/stores/prefs'
import { TREASURE_CATEGORIES, type TreasureInfo } from '@/lib/treasures'
import { legacyUrl } from '@/lib/legacy'
import { optImage } from '@/lib/images'

const prefs = usePrefsStore()

// ---------- sidebar scroll spy ----------
const SECTIONS = [
  { id: 'general', label: '一般' },
  { id: 'backup', label: '備份設定' },
  { id: 'cache', label: '快取設定' },
  { id: 'favorite', label: '我的最愛' },
  { id: 'treasure', label: '寶物設定' },
]
const activeSection = ref('general')
let observer: IntersectionObserver | null = null

onMounted(() => {
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          activeSection.value = entry.target.id
          break
        }
      }
    }, { rootMargin: '-15% 0px -70% 0px', threshold: 0 })
    for (const s of SECTIONS) {
      const el = document.getElementById(s.id)
      if (el) observer.observe(el)
    }
  }
  void refreshStorage()
})
onBeforeUnmount(() => {
  observer?.disconnect()
  observer = null
})

// ---------- general setters ----------
function setTheme(v: ThemeMode) {
  prefs.applyTheme(v)
}

// ---------- export ----------
const exportStatus = ref('')
function doExport() {
  const filename = prefs.exportSettings()
  exportStatus.value = `已匯出設定檔：${filename}`
}

// ---------- cache ----------
const storageText = ref('正在讀取儲存空間資訊……')
const storagePercent = ref<number | null>(null)
const cacheNames = ref<string[]>([])
const cacheBusy = ref(false)
const cacheStatus = ref('')

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 1024) return `${bytes || 0} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
}

async function refreshStorage() {
  storageText.value = '正在讀取儲存空間資訊……'
  storagePercent.value = null
  try {
    if (cacheNames.value.length === 0 && 'caches' in window) {
      const keys = await caches.keys()
      cacheNames.value = keys.filter(n => n.startsWith('battlecatsinfo-'))
    }
  } catch { /* ignore */ }

  if (!('storage' in navigator) || typeof navigator.storage?.estimate !== 'function') {
    storageText.value = '此瀏覽器不支援 Storage API（navigator.storage.estimate）。'
    return
  }
  try {
    const estimate = await navigator.storage.estimate()
    const usage = estimate.usage ?? 0
    const quota = estimate.quota ?? 0
    if (Number.isFinite(quota) && quota > 0) {
      const pct = Math.min(100, Math.max(0, (usage / quota) * 100))
      storagePercent.value = pct
      storageText.value = `儲存空間：已使用 ${formatBytes(usage)} / 可用配額 ${formatBytes(quota)}（${pct < 1 ? `${pct.toFixed(2)}%` : `${pct.toFixed(1)}%`}）。`
    } else {
      storageText.value = `儲存空間：已使用 ${formatBytes(usage)}。`
    }
  } catch {
    storageText.value = '無法讀取儲存空間使用量（可能在無痕模式或權限受限）。'
  }
}

async function runClearCache() {
  cacheBusy.value = true
  cacheStatus.value = '清除中……'
  try {
    if ('caches' in window) {
      const keys = await caches.keys()
      await Promise.all(keys.filter(n => n.startsWith('battlecatsinfo-')).map(n => caches.delete(n)))
    }
    cacheStatus.value = '網站快取已清除，正在重新載入……'
    window.location.reload()
  } catch (err) {
    cacheStatus.value = `清除失敗：${(err as Error).message ?? err}`
    cacheBusy.value = false
  }
}

// ---------- favorites ----------
function removeFav(id: number) {
  prefs.removeStarCat(id)
}

// ---------- treasures ----------
const activeTreasure = ref(TREASURE_CATEGORIES[0]!.key)

function treasureValue(id: number): number {
  return prefs.treasures[id] ?? 0
}

function onTreasureValue(item: TreasureInfo, value: number | null) {
  let v = value ?? item.min
  if (!Number.isFinite(v)) v = item.min
  v = Math.min(item.max, Math.max(item.min, v))
  prefs.setTreasure(item.id, v)
}

const treasureResetDone = ref(false)
function doResetTreasures() {
  prefs.resetTreasures()
  treasureResetDone.value = true
  setTimeout(() => { treasureResetDone.value = false }, 2500)
}
</script>

<template>
  <div class="container settings-page">
    <aside class="settings-sidebar panel" aria-label="設定分類導覽">
      <div class="sidebar-title">偏好設定</div>
      <nav class="settings-nav">
        <a
          v-for="s in SECTIONS"
          :key="s.id"
          :href="`#${s.id}`"
          :class="{ active: activeSection === s.id }"
        >{{ s.label }}</a>
      </nav>
    </aside>

    <form class="settings-main" @submit.prevent>
      <header class="page-head">
        <h1>設定</h1>
        <p class="muted">自訂顯示單位、佈景主題、快取、收藏與寶物進度，所有變更皆會自動儲存。</p>
      </header>

      <!-- 一般 -->
      <section class="settings-group" aria-labelledby="general">
        <h2 id="general" class="group-title">一般</h2>

        <div class="setting-card panel">
          <h3>時間單位</h3>
          <NRadioGroup
            :value="prefs.unit"
            size="small"
            @update:value="(v) => prefs.setUnit(v as UnitMode)"
          >
            <NRadioButton value="S">秒</NRadioButton>
            <NRadioButton value="F">F（幀數）</NRadioButton>
          </NRadioGroup>
          <p class="setting-desc">通常表示上 30F 等於 1 秒，但實際上 1 秒大約在 28F~30F 之間。用 F 為單位可以作更精確的計算。</p>
        </div>

        <div class="setting-card panel">
          <h3>距離單位</h3>
          <NRadioGroup
            :value="prefs.range"
            size="small"
            @update:value="(v) => prefs.setRange(v as RangeMode)"
          >
            <NRadioButton value="n">使用舊單位</NRadioButton>
            <NRadioButton value="u">使用新單位（u）</NRadioButton>
          </NRadioGroup>
          <p class="setting-desc">
            4u = 1r = 2s<br />
            u = 新引入的距離單位，若跑速為 1 u/F，則 1F 可以移動 1u<br />
            r = 貓咪射程的舊單位<br />
            s = 貓咪跑速的舊單位
          </p>
        </div>

        <div class="setting-card panel">
          <h3>小數點</h3>
          <NRadioGroup
            :value="prefs.prec"
            size="small"
            @update:value="(v) => prefs.setPrec(Number(v))"
          >
            <NRadioButton v-for="n in [1, 2, 3, 4]" :key="n" :value="n">{{ n }} 位</NRadioButton>
          </NRadioGroup>
          <p class="setting-desc">設定最大要顯示幾個小數點。</p>
        </div>

        <div class="setting-card panel">
          <h3>佈景主題</h3>
          <NRadioGroup
            :value="prefs.themePref === '' ? 'system' : prefs.themePref"
            size="small"
            @update:value="(v) => setTheme((v === 'system' ? '' : v) as ThemeMode)"
          >
            <NRadioButton value="light">淺色主題</NRadioButton>
            <NRadioButton value="dark">深色主題</NRadioButton>
            <NRadioButton value="system">使用系統預設</NRadioButton>
          </NRadioGroup>
        </div>

        <div class="setting-card panel">
          <h3>關卡資訊語言</h3>
          <NRadioGroup
            :value="prefs.stagel"
            size="small"
            @update:value="(v) => prefs.setStageL(Number(v))"
          >
            <NRadioButton :value="0">繁體中文</NRadioButton>
            <NRadioButton :value="1">日文</NRadioButton>
            <NRadioButton :value="2">繁體中文 + 日文</NRadioButton>
          </NRadioGroup>
          <p class="setting-desc">選擇關卡下拉選單的語言。如果你是日文版玩家，可以考慮用「繁體中文 + 日文」，否則建議用繁體中文（預設選項）。</p>
        </div>

        <div class="setting-card panel">
          <h3>關卡資訊時間單位</h3>
          <NRadioGroup
            :value="prefs.stagef"
            size="small"
            @update:value="(v) => prefs.setStageF(v as 'f' | 's')"
          >
            <NRadioButton value="f">F（幀數）</NRadioButton>
            <NRadioButton value="s">秒</NRadioButton>
          </NRadioGroup>
          <p class="setting-desc">選擇關卡資訊中「初登場」、「再登場」的顯示單位，預設為 F（幀數）。</p>
        </div>

        <div class="setting-card panel">
          <h3>表格</h3>
          <NRadioGroup
            :value="prefs.layout"
            @update:value="(v) => prefs.setLayout(Number(v))"
          >
            <div class="option-col">
              <NRadio :value="1">巴哈精華區表格風格（複雜）</NRadio>
              <NRadio :value="2">麻糬的貓咪查詢表風格（精簡、超絕）</NRadio>
            </div>
          </NRadioGroup>
          <p class="setting-desc">巴哈風格會顯示 5 種等級的數值，以及在全部能力效果加成下的數值。</p>
          <p class="setting-desc">麻糬風格類似超絕，只會顯示一種數值，但可以點選要加成的項目。</p>
        </div>

        <div class="setting-card panel">
          <h3>簡繁交叉搜尋 <NTag type="warning" size="tiny" :bordered="false">Beta</NTag></h3>
          <NRadioGroup
            :value="prefs.hansCrossSearch"
            size="small"
            @update:value="(v) => prefs.setHansCrossSearch(Boolean(v))"
          >
            <NRadioButton :value="true">開啟</NRadioButton>
            <NRadioButton :value="false">關閉</NRadioButton>
          </NRadioGroup>
          <p class="setting-desc">開啟時輸入簡化字也能命中對應的繁體中文（例如搜尋「干」可命中「干」、「幹」、「乾」）。</p>
        </div>
      </section>

      <!-- 備份 -->
      <section class="settings-group" aria-labelledby="backup">
        <h2 id="backup" class="group-title">備份設定</h2>
        <div class="setting-card panel">
          <h3>匯出設定</h3>
          <p class="setting-desc-top">將目前的一般設定、我的最愛與寶物設定匯出成 JSON 檔案。</p>
          <NAlert v-if="exportStatus" type="success" :show-icon="false" class="status-box">{{ exportStatus }}</NAlert>
          <NButton type="primary" @click="doExport">匯出設定檔</NButton>
        </div>
      </section>

      <!-- 快取 -->
      <section class="settings-group" aria-labelledby="cache">
        <h2 id="cache" class="group-title">快取設定</h2>
        <div class="setting-card panel">
          <h3>網站快取與資料</h3>
          <p class="setting-desc-top">{{ storageText }}</p>
          <div
            v-if="storagePercent !== null"
            class="storage-bar"
            role="progressbar"
            :aria-valuenow="Math.round(storagePercent)"
          >
            <NProgress
              type="line"
              :percentage="Math.min(100, Math.max(0, storagePercent))"
              :height="10"
              :border-radius="5"
              :show-indicator="false"
              :fill-color="storagePercent > 85 ? 'var(--danger)' : undefined"
            />
          </div>
          <p v-if="cacheNames.length" class="setting-desc-top">
            快取名稱：<code v-for="n in cacheNames" :key="n" class="cache-name">{{ n }}</code>
          </p>
          <NAlert v-if="cacheStatus" type="info" :show-icon="false" class="status-box">{{ cacheStatus }}</NAlert>
          <NPopconfirm @positive-click="runClearCache">
            <template #trigger>
              <NButton type="error" :loading="cacheBusy">清除快取資料</NButton>
            </template>
            確定要清除網站快取資料嗎？清除後頁面會重新載入。（不會清除你的設定與最愛）
          </NPopconfirm>
        </div>
      </section>

      <!-- 我的最愛 -->
      <section class="settings-group" aria-labelledby="favorite">
        <h2 id="favorite" class="group-title">我的最愛</h2>
        <div class="panel fav-panel">
          <NEmpty
            v-if="prefs.starCats.length === 0"
            class="empty"
            description="你還沒有收藏的貓咪，在貓咪搜尋畫面按下「☆」即可加入我的最愛。"
          />
          <div v-else class="table-wrap">
            <table class="data-table fav-table">
              <thead>
                <tr><th>ID</th><th>圖示</th><th>名稱</th><th>動作</th></tr>
              </thead>
              <tbody>
                <tr v-for="cat in prefs.starCats" :key="cat.id">
                  <td>
                    <a :href="legacyUrl('/unit.html?id=' + cat.id)" target="_blank" rel="noopener">#{{ cat.id }}</a>
                  </td>
                  <td>
                    <a :href="legacyUrl('/unit.html?id=' + cat.id)" target="_blank" rel="noopener">
                      <img :src="optImage(cat.icon)" :alt="cat.name" width="104" height="79" loading="lazy" />
                    </a>
                  </td>
                  <td>{{ cat.name }}</td>
                  <td>
                    <NButton size="tiny" type="error" secondary @click="removeFav(cat.id)">移除</NButton>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- 寶物 -->
      <section class="settings-group" aria-labelledby="treasure">
        <h2 id="treasure" class="group-title">寶物設定</h2>
        <div class="panel treasure-panel">
          <NTabs
            :value="activeTreasure"
            type="segment"
            size="small"
            class="treasure-tabs"
            @update:value="(v) => (activeTreasure = String(v))"
          >
            <NTabPane v-for="c in TREASURE_CATEGORIES" :key="c.key" :name="c.key">
              <template #tab>{{ c.label }}</template>
              <div class="treasure-body">
                <div v-for="item in c.items" :key="item.id" class="treasure-item">
                  <h3>
                    {{ item.name }}
                    <span v-if="item.jp" class="treasure-jp">{{ item.jp }}</span>
                  </h3>
                  <p v-if="item.desc" class="treasure-desc">{{ item.desc }}</p>
                  <div class="treasure-input-row">
                    <NInputNumber
                      class="treasure-input"
                      size="small"
                      :value="treasureValue(item.id)"
                      :min="item.min"
                      :max="item.max"
                      @update:value="(v) => onTreasureValue(item, v)"
                    />
                    <span class="treasure-max">{{ item.maxLabel || `範圍：${item.min} ~ ${item.max}` }}</span>
                  </div>
                </div>
              </div>
            </NTabPane>
          </NTabs>

          <div class="treasure-actions">
            <NPopconfirm @positive-click="doResetTreasures">
              <template #trigger>
                <NButton size="small" secondary>恢復預設寶物數值</NButton>
              </template>
              確定要將所有寶物恢復為預設值嗎？
            </NPopconfirm>
            <span v-if="treasureResetDone" class="muted small">已恢復預設值</span>
          </div>
        </div>
      </section>
    </form>
  </div>
</template>

<style scoped>
.settings-page {
  display: grid;
  grid-template-columns: 210px minmax(0, 1fr);
  gap: 1.5rem;
  align-items: start;
}

.settings-sidebar {
  position: sticky;
  top: calc(var(--nav-h, 60px) + 0.75rem);
  padding: 0.75rem 0.6rem;
}

.sidebar-title {
  font-weight: 700;
  padding: 0.2rem 0.6rem 0.6rem;
  border-bottom: 1px solid var(--border);
  margin-bottom: 0.4rem;
}

.settings-nav {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.settings-nav a {
  padding: 0.5rem 0.6rem;
  border-radius: 8px;
  border-left: 3px solid transparent;
  color: var(--text);
  text-decoration: none;
  font-size: 0.93rem;
}

.settings-nav a:hover {
  background: var(--surface-2);
  text-decoration: none;
}

.settings-nav a.active {
  background: var(--accent-soft);
  color: var(--accent-strong);
  border-left-color: var(--accent);
  font-weight: 700;
}

.settings-main {
  min-width: 0;
}

.settings-group {
  margin-bottom: 2rem;
}

.group-title {
  font-size: 1.3rem;
  margin: 0 0 0.85rem;
  padding-bottom: 0.4rem;
  border-bottom: 1px solid var(--border);
  scroll-margin-top: calc(var(--nav-h, 60px) + 0.75rem);
}

.setting-card {
  margin-bottom: 0.85rem;
  padding: 1rem 1.15rem;
  border-left: 4px solid var(--accent);
}

.setting-card h3 {
  font-size: 1.05rem;
  margin-bottom: 0.7rem;
  color: var(--accent-strong);
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.option-col {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.setting-desc,
.setting-desc-top {
  color: var(--text-dim);
  font-size: 0.9rem;
  line-height: 1.65;
  margin: 0.65rem 0 0;
}

.setting-desc-top {
  margin-top: 0;
}

.status-box {
  margin: 0.6rem 0;
  font-size: 0.9rem;
}

.storage-bar {
  margin: 0.6rem 0;
}

.cache-name {
  display: inline-block;
  margin: 0.2rem 0.3rem 0 0;
  padding: 0.05em 0.45em;
  border-radius: 5px;
  background: var(--surface-2);
  border: 1px solid var(--border);
  font-size: 0.82rem;
}

.fav-panel {
  padding: 0;
  overflow: hidden;
}

.fav-panel .empty {
  padding: 1.5rem;
}

.fav-table {
  width: 100%;
}

.fav-table td {
  vertical-align: middle;
}

.fav-table img {
  display: block;
  max-width: 5.5em;
  height: auto;
  border-radius: 6px;
}

.treasure-panel {
  padding: 0;
  overflow: hidden;
}

.treasure-tabs :deep(.n-tabs-nav) {
  padding: 0.65rem 0.85rem 0;
  background: var(--surface-2);
}

.treasure-body {
  padding: 1rem 1.15rem 0.25rem;
}

.treasure-item {
  padding: 0.85rem 0;
  border-top: 1px solid var(--border);
}

.treasure-item:first-child {
  border-top: none;
  padding-top: 0.25rem;
}

.treasure-item h3 {
  font-size: 1rem;
  margin-bottom: 0.2rem;
  color: var(--accent-strong);
  display: block;
}

.treasure-jp {
  display: block;
  font-size: 0.78rem;
  font-weight: 400;
  color: var(--text-dim);
}

.treasure-desc {
  font-size: 0.86rem;
  color: var(--text-dim);
  margin: 0.15rem 0 0;
}

.treasure-input-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem;
  margin-top: 0.5rem;
}

.treasure-input {
  width: 120px;
}

.treasure-max {
  font-size: 0.84rem;
  color: var(--text-dim);
}

.treasure-actions {
  padding: 0.75rem 1.15rem 1rem;
  border-top: 1px solid var(--border);
  display: flex;
  gap: 0.75rem;
  align-items: center;
}

@media (max-width: 860px) {
  .settings-page {
    grid-template-columns: minmax(0, 1fr);
    gap: 1rem;
  }

  .settings-sidebar {
    top: var(--nav-h, 60px);
    z-index: 20;
    padding: 0.4rem;
  }

  .sidebar-title {
    display: none;
  }

  .settings-nav {
    flex-direction: row;
    overflow-x: auto;
  }

  .settings-nav a {
    white-space: nowrap;
    border-left: none;
    border-bottom: 2px solid transparent;
    padding: 0.4rem 0.65rem;
  }

  .settings-nav a.active {
    border-bottom-color: var(--accent);
  }
}
</style>