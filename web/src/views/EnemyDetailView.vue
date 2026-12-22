<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import {
  NAlert,
  NButton,
  NDropdown,
  NModal,
  NResult,
  NTag,
  type DropdownOption,
} from '@/ui'
import { loadEnemy, type Enemy } from '@/domain/generated/unit.mjs'
import { useCatalogStore } from '@/stores/catalog'
import { useStageStore } from '@/stores/stage'
import { legacyUrl } from '@/lib/legacy'
import { optImage } from '@/lib/images'
import {
  buildEnemyStats,
  findEnemyAppearances,
  parseEnemyQuery,
  type EnemyAbilityItem,
  type EnemyAppearanceGroup,
} from '@/lib/enemyDetail'

const route = useRoute()
const router = useRouter()
const catalog = useCatalogStore()
const stageStore = useStageStore()

const enemy = shallowRef<Enemy | null>(null)
const loading = ref(true)
const error = ref('')
const selected = ref<number[]>([])

const initialMultipliers = parseEnemyQuery(route.query)
const stageMult = ref(initialMultipliers.stageMult)
const stageAtkMult = ref(initialMultipliers.stageAtkMult)
const stageCrownMult = ref(initialMultipliers.stageCrownMult)

const modal = ref<'appears' | null>(null)
const appearances = ref<EnemyAppearanceGroup[]>([])
const appearancesLoading = ref(false)
const appearancesError = ref('')
const notice = ref('')
let noticeTimer: ReturnType<typeof setTimeout> | undefined

const enemyId = computed<number | null>(() => {
  const raw = route.query.id
  const value = Number(Array.isArray(raw) ? raw[0] : raw)
  return Number.isInteger(value) && value >= 0 ? value : null
})

const selectedSet = computed(() => new Set(selected.value))

const stats = computed(() => {
  if (!enemy.value) return null
  return buildEnemyStats(
    enemy.value,
    {
      stageMult: stageMult.value,
      stageAtkMult: stageAtkMult.value,
      stageCrownMult: stageCrownMult.value,
    },
    selectedSet.value,
  )
})

const menuOptions = computed<DropdownOption[]>(() => {
  const e = enemy.value
  if (!e) return []
  const items: DropdownOption[] = [
    { label: '複製連結', key: 'copy' },
    { label: '在超絕（BC Database）開啟', key: 'bcdb' },
  ]
  if (e.info?.fandom) items.push({ label: 'Miraheze Wiki', key: 'wiki' })
  items.push(
    { label: '搜尋出現關卡', key: 'appears' },
    { label: '圖片拆解（ImgCut）', key: 'imgcut' },
    { label: '檢視攻擊動畫', key: 'anim' },
    { label: '寶物科技設定', key: 'settings' },
    { label: 'DPS-距離圖表', key: 'dpsgraph' },
  )
  return items
})

watch(
  () => route.query,
  (query, previous) => {
    if (previous && query.id !== previous.id) return
    const next = parseEnemyQuery(query)
    stageMult.value = next.stageMult
    stageAtkMult.value = next.stageAtkMult
    stageCrownMult.value = next.stageCrownMult
  },
)

let loadToken = 0
async function load() {
  const id = enemyId.value
  const token = ++loadToken
  if (id === null) {
    enemy.value = null
    loading.value = false
    error.value = '網址缺少有效的敵人編號。'
    return
  }
  loading.value = true
  error.value = ''
  try {
    await catalog.ensureEnemies()
    const loaded = await loadEnemy(id)
    if (token !== loadToken) return
    if (!loaded) throw new Error('找不到敵人')
    enemy.value = loaded
    selected.value = []
    const next = parseEnemyQuery(route.query)
    stageMult.value = next.stageMult
    stageAtkMult.value = next.stageAtkMult
    stageCrownMult.value = next.stageCrownMult
    document.title = `${loaded.name || loaded.jpName || '?'} - 敵人資料`
  } catch (e) {
    if (token !== loadToken) return
    enemy.value = null
    error.value = e instanceof Error ? e.message : '載入失敗'
  } finally {
    if (token === loadToken) loading.value = false
  }
}

watch(enemyId, load, { immediate: true })

onBeforeUnmount(() => {
  if (noticeTimer) clearTimeout(noticeTimer)
})

function flash(text: string) {
  notice.value = text
  if (noticeTimer) clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => {
    notice.value = ''
  }, 2400)
}

function toggleAbility(item: EnemyAbilityItem) {
  if (item.kind !== 'interactive' && item.kind !== 'shield') return
  if (item.abNo === undefined) return
  const idx = selected.value.indexOf(item.abNo)
  if (idx >= 0) selected.value.splice(idx, 1)
  else selected.value.push(item.abNo)
}

function parseMult(raw: string, fallback: number): number {
  const value = parseInt(raw, 10)
  return Number.isNaN(value) ? fallback : Math.max(0, value)
}

function onMultChange(event: Event) {
  const value = parseMult((event.target as HTMLInputElement).value, 100)
  stageMult.value = value
  stageAtkMult.value = value
  ;(event.target as HTMLInputElement).value = String(value)
}

function onAtkMultChange(event: Event) {
  const value = parseMult((event.target as HTMLInputElement).value, stageMult.value)
  stageAtkMult.value = value
  ;(event.target as HTMLInputElement).value = String(value)
}

function onCrownMultChange(event: Event) {
  const value = parseMult((event.target as HTMLInputElement).value, 100)
  stageCrownMult.value = value
  ;(event.target as HTMLInputElement).value = String(value)
}

function bcdbHref(): string {
  const e = enemy.value
  if (!e) return '#'
  const url = new URL(e.bcdbUrl)
  if (stageMult.value !== 100) url.searchParams.set('mag', String(stageMult.value))
  return url.href
}

async function openAppearances() {
  modal.value = 'appears'
  if (!enemy.value) return
  appearancesLoading.value = true
  appearancesError.value = ''
  try {
    const bundle = await stageStore.ensureLoaded()
    const mapById = new Map(bundle.maps.map(m => [m.id, m]))
    appearances.value = findEnemyAppearances(
      enemy.value.id as number,
      bundle.stages,
      mapById,
      bundle.schemes.grpName,
    )
  } catch (e) {
    appearancesError.value = e instanceof Error ? e.message : '搜尋失敗'
  } finally {
    appearancesLoading.value = false
  }
}

function selectMenu(key: string) {
  const e = enemy.value
  if (!e) return
  switch (key) {
    case 'copy': {
      const url = window.location.href
      navigator.clipboard?.writeText(url).then(
        () => flash('已複製連結'),
        () => flash(url),
      )
      break
    }
    case 'bcdb':
      window.open(bcdbHref(), '_blank', 'noopener')
      break
    case 'wiki':
      window.open(e.fandomUrl, '_blank', 'noopener')
      break
    case 'appears':
      void openAppearances()
      break
    case 'imgcut':
      window.open(legacyUrl(`/imgcut.html?unit=${-(Number(e.id) + 1)}`), '_blank', 'noopener')
      break
    case 'anim':
      window.open(legacyUrl(`/anim.html?id=${e.id}`), '_blank', 'noopener')
      break
    case 'settings':
      router.push({ path: '/settings', hash: '#treasure' })
      break
    case 'dpsgraph':
      window.open(legacyUrl(`/dpsgraph_svg.html?units=${e.id}`), '_blank', 'noopener')
      break
  }
}
</script>

<template>
  <div class="enemy-detail-page">
    <div v-if="loading" class="state-panel panel">載入敵人資料中…</div>

    <NResult
      v-else-if="!enemy || !stats"
      status="404"
      title="找不到敵人"
      :description="error || '請確認網址中的敵人編號。'"
      class="state-panel panel"
    >
      <template #footer>
        <NButton type="primary" @click="router.push('/enemies')">回敵人搜尋</NButton>
      </template>
    </NResult>

    <template v-else>
      <header class="enemy-hero panel">
        <div class="hero-main">
          <div class="hero-title">
            <RouterLink to="/enemies" class="back-link">← 回敵人搜尋</RouterLink>
            <h1>
              {{ stats.name }}
              <span class="id-badge">#{{ stats.id }}</span>
            </h1>
            <p v-if="stats.jpName" class="jp-name">{{ stats.jpName }}</p>
            <div v-if="stats.traits" class="traits">
              <NTag v-for="trait in stats.traits.split('・')" :key="trait" size="small" :bordered="false">
                {{ trait }}
              </NTag>
            </div>
          </div>
          <div class="hero-actions">
            <NButton size="small" secondary @click="openAppearances">搜尋出現關卡</NButton>
            <NDropdown trigger="click" :options="menuOptions" @select="selectMenu">
              <NButton size="small" secondary>更多操作 ▾</NButton>
            </NDropdown>
          </div>
        </div>

        <div class="multiplier-row">
          <label class="mult-field">
            <span>倍率</span>
            <input
              type="number"
              :value="stageMult"
              min="0"
              step="10"
              aria-label="關卡倍率"
              @change="onMultChange"
            />
            <span>%</span>
          </label>
          <label class="mult-field">
            <span>攻擊倍率</span>
            <input
              type="number"
              :value="stageAtkMult"
              min="0"
              step="10"
              aria-label="攻擊倍率"
              @change="onAtkMultChange"
            />
            <span>%</span>
          </label>
          <label class="mult-field">
            <span>★倍率</span>
            <input
              type="number"
              :value="stageCrownMult"
              min="0"
              step="10"
              aria-label="星級倍率"
              @change="onCrownMultChange"
            />
            <span>%</span>
          </label>
        </div>
        <p class="mult-hint">倍率會即時套用到 HP、攻擊力、DPS 與惡魔盾；也可以直接調整日版星星倍率。</p>
      </header>

      <div v-if="notice" class="notice-bar" role="status">{{ notice }}</div>
      <NAlert v-if="error" type="error" :bordered="false">{{ error }}</NAlert>

      <section class="enemy-stats panel">
        <div class="stats-layout">
          <div class="enemy-icon-box">
            <img
              :src="optImage(stats.icon, 160)"
              :alt="stats.name"
              width="96"
              height="96"
              loading="lazy"
            />
          </div>
          <div class="stats-grid">
            <div class="stat-cell">
              <span class="stat-label">HP</span>
              <strong>{{ stats.hp }}</strong>
            </div>
            <div class="stat-cell">
              <span class="stat-label">攻擊力</span>
              <strong>{{ stats.atk }}</strong>
            </div>
            <div class="stat-cell">
              <span class="stat-label">DPS</span>
              <strong>{{ stats.dps }}</strong>
            </div>
            <div class="stat-cell">
              <span class="stat-label">KB</span>
              <span>{{ stats.kb }}</span>
            </div>
            <div class="stat-cell">
              <span class="stat-label">射程</span>
              <span>{{ stats.range }}</span>
            </div>
            <div class="stat-cell">
              <span class="stat-label">速度</span>
              <span>{{ stats.speed }}</span>
            </div>
            <div class="stat-cell">
              <span class="stat-label">出招時間</span>
              <span>{{ stats.pre }}</span>
            </div>
            <div class="stat-cell">
              <span class="stat-label">收招時間</span>
              <span>{{ stats.backswing }}</span>
            </div>
            <div class="stat-cell">
              <span class="stat-label">攻擊間隔</span>
              <span>{{ stats.tba }}</span>
            </div>
            <div class="stat-cell">
              <span class="stat-label">攻擊週期</span>
              <span>{{ stats.attackF }}</span>
            </div>
            <div class="stat-cell">
              <span class="stat-label">獎金</span>
              <span>{{ stats.earn }}</span>
            </div>
            <div class="stat-cell wide">
              <span class="stat-label">屬性</span>
              <span>{{ stats.traits || '—' }}</span>
            </div>
          </div>
        </div>

        <div class="meta-row">
          <span class="meta-label">其他</span>
          <div class="meta-value">
            <div v-if="stats.consecutiveAttack" class="attack-line">
              <img :src="optImage('/img/i/o/5.png', 40)" width="28" height="28" alt="" loading="lazy" />
              <span>{{ stats.consecutiveAttack }}</span>
            </div>
            <div class="attack-line">
              <img
                v-for="(icon, i) in stats.attackTypeIcons"
                :key="i"
                :src="optImage(icon, 40)"
                width="28"
                height="28"
                alt=""
                loading="lazy"
              />
              <span>{{ stats.attackTypeText }}</span>
            </div>
            <div v-if="stats.abilities.length" class="ability-list">
              <div
                v-for="item in stats.abilities"
                :key="item.key"
                class="ability-item"
                :class="{
                  selectable: item.kind === 'interactive' || item.kind === 'shield',
                  selected: item.selected,
                }"
                :title="item.kind === 'interactive' || item.kind === 'shield' ? '點擊切換此能力' : undefined"
                @click="toggleAbility(item)"
              >
                <img
                  v-for="(icon, i) in item.icons"
                  :key="i"
                  :src="optImage(icon, 40)"
                  width="28"
                  height="28"
                  alt=""
                  loading="lazy"
                />
                <span>{{ item.text }}</span>
              </div>
            </div>
          </div>
        </div>

        <div class="meta-row">
          <span class="meta-label">描述</span>
          <div class="meta-value desc-lines">
            <p v-for="(line, i) in stats.descLines" :key="i">{{ line }}</p>
          </div>
        </div>
      </section>

      <NModal
        :show="modal === 'appears'"
        preset="card"
        title="出現關卡"
        class="appears-modal"
        @update:show="(v) => { if (!v) modal = null }"
      >
        <div v-if="appearancesLoading" class="modal-state">搜尋中…</div>
        <NAlert v-else-if="appearancesError" type="error" :bordered="false">
          {{ appearancesError }}
        </NAlert>
        <div v-else-if="!appearances.length" class="modal-state">找不到出現此敵人的關卡。</div>
        <div v-else class="appears-list">
          <div v-for="group in appearances" :key="group.groupName" class="appears-group">
            <h3>{{ group.groupName }}</h3>
            <div v-for="map in group.rows" :key="map.mapId" class="appears-map">
              <div class="map-name">{{ map.name }}</div>
              <div class="stage-links">
                <RouterLink
                  v-for="stage in map.stages"
                  :key="stage.id"
                  :to="stage.href"
                  @click="modal = null"
                >
                  {{ stage.name }}
                </RouterLink>
              </div>
            </div>
          </div>
        </div>
      </NModal>
    </template>
  </div>
</template>

<style scoped>
.enemy-detail-page {
  max-width: 1100px;
  margin: 0 auto;
  padding: 1rem clamp(0.75rem, 2vw, 1.5rem) 3rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.state-panel {
  padding: 2.5rem 1rem;
  text-align: center;
}

.enemy-hero {
  padding: 0.95rem 1.1rem;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.hero-main {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.hero-title h1 {
  margin: 0.15rem 0 0.1rem;
  font-size: clamp(1.25rem, 3vw, 1.65rem);
  line-height: 1.28;
}

.hero-actions {
  display: flex;
  align-items: flex-start;
  gap: 0.4rem;
  flex-wrap: wrap;
}

.back-link {
  color: var(--accent-strong);
  font-size: 0.82rem;
  text-decoration: none;
}

.id-badge {
  font-size: 0.78rem;
  font-weight: 400;
  color: var(--text-dim);
  margin-left: 0.25rem;
}

.jp-name {
  margin: 0.1rem 0;
  color: var(--text-dim);
  font-size: 0.86rem;
}

.traits {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  margin-top: 0.3rem;
}

.multiplier-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem 1rem;
  padding-top: 0.55rem;
  border-top: 1px solid var(--border);
}

.mult-field {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.85rem;
  color: var(--text-dim);
}

.mult-field input {
  width: 4.6rem;
  padding: 0.25rem 0.35rem;
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  background: var(--surface);
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.mult-hint {
  margin: 0;
  font-size: 0.76rem;
  color: var(--text-dim);
}

.notice-bar {
  padding: 0.5rem 0.8rem;
  border-radius: var(--radius-sm);
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-size: 0.86rem;
}

.enemy-stats {
  padding: 0.85rem 0.95rem;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.stats-layout {
  display: flex;
  align-items: flex-start;
  gap: 0.85rem;
}

.enemy-icon-box {
  flex: 0 0 auto;
  width: 112px;
  height: 112px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  background: var(--bg-soft);
  display: flex;
  align-items: center;
  justify-content: center;
}

.enemy-icon-box img {
  max-width: 96px;
  max-height: 96px;
  object-fit: contain;
}

.stats-grid {
  flex: 1;
  min-width: 0;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
  gap: 0.4rem;
}

.stat-cell {
  padding: 0.4rem 0.55rem;
  border: 1px solid var(--border);
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  font-size: 0.88rem;
  font-variant-numeric: tabular-nums;
  min-width: 0;
}

.stat-cell.wide {
  grid-column: span 2;
}

.stat-label {
  font-size: 0.74rem;
  color: var(--text-dim);
}

.meta-row {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr);
  gap: 0.5rem;
  align-items: start;
  padding-top: 0.55rem;
  border-top: 1px solid var(--border);
  font-size: 0.88rem;
}

.meta-label {
  font-weight: 600;
  font-size: 0.78rem;
  color: var(--text-dim);
}

.meta-value {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.attack-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.25rem;
}

.attack-line img,
.ability-item img {
  object-fit: contain;
  flex: 0 0 auto;
}

.ability-list {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.ability-item {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.1rem 0.25rem;
  border-radius: 6px;
  line-height: 1.45;
}

.ability-item.selectable {
  cursor: pointer;
  user-select: none;
}

.ability-item.selectable:hover {
  background: var(--bg-soft);
}

.ability-item.selected {
  background: rgba(92, 171, 210, 0.35);
}

.desc-lines p {
  margin: 0;
  line-height: 1.55;
}

.appears-modal {
  max-width: min(760px, 94vw);
}

.modal-state {
  padding: 1.5rem 0.5rem;
  text-align: center;
  color: var(--text-dim);
  font-size: 0.88rem;
}

.appears-list {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  max-height: 62vh;
  overflow-y: auto;
}

.appears-group h3 {
  margin: 0 0 0.35rem;
  font-size: 0.92rem;
}

.appears-map {
  display: grid;
  grid-template-columns: minmax(120px, 0.8fr) minmax(0, 1.6fr);
  gap: 0.5rem;
  padding: 0.35rem 0;
  border-top: 1px solid var(--border);
  font-size: 0.84rem;
}

.map-name {
  color: var(--text-dim);
}

.stage-links {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 0.65rem;
}

.stage-links a {
  color: var(--accent-strong);
}

@media (max-width: 640px) {
  .stats-layout {
    flex-direction: column;
    align-items: center;
  }
  .stats-grid {
    width: 100%;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .stat-cell.wide {
    grid-column: span 2;
  }
  .meta-row {
    grid-template-columns: 1fr;
    gap: 0.15rem;
  }
  .appears-map {
    grid-template-columns: 1fr;
    gap: 0.15rem;
  }
}
</style>