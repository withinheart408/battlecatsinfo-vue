<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { numStr, numStrT, round } from '@/domain/generated/common.mjs'
import { TextSearcher } from '@/domain/generated/search.mjs'
import { enemySpecies, useCatalogStore } from '@/stores/catalog'
import type { Enemy } from '@/domain/generated/unit.mjs'
import { usePrefsStore } from '@/stores/prefs'
import { optImage } from '@/lib/images'
import { useMediaQuery } from '@/lib/useMediaQuery'
import { compileExpression, joinTokens, orderedSelection, parseTokenList, simplify } from '@/lib/expr'
import {
  ATK_ITEMS,
  ENEMY_ABILITY_ITEMS,
  ENEMY_TRAIT_ITEMS,
  type FilterItem,
} from '@/lib/filters'
import { NAlert, NButton, NInput, NSelect, NSpin, NTag } from '@/ui'
import type { SelectOption } from '@/ui'
import ChipFilterGroup from '@/components/ChipFilterGroup.vue'
import PagerBar from '@/components/PagerBar.vue'

const PER_PAGES = [10, 25, 50, 100, 9999]
const PER_OPTIONS: SelectOption[] = PER_PAGES.map(n => ({ label: String(n), value: n }))
const TRAIT_EXPRS = ENEMY_TRAIT_ITEMS.map(i => i.expr)
const ATK_EXPRS = ATK_ITEMS.map(i => i.expr)
const ABILITY_EXPRS = ENEMY_ABILITY_ITEMS.map(i => i.expr)

const SPECIES_ITEMS: FilterItem[] = enemySpecies.map(s => ({
  expr: s.ids.map(id => `id==${id}`).join('||'),
  label: s.name,
}))
const SPECIES_EXPRS = SPECIES_ITEMS.map(i => i.expr)

interface EnemyRow {
  value: number
  form: Enemy
}

const SORT_COLUMNS: { key: string; label: string }[] = [
  { key: 'hp', label: 'HP' },
  { key: 'atkm', label: '攻擊力' },
  { key: 'dps', label: 'DPS' },
  { key: 'kb', label: 'KB' },
  { key: 'range', label: '射程' },
  { key: 'attackF', label: '攻擊週期' },
  { key: 'speed', label: '跑速' },
  { key: 'earn', label: '獎金' },
]

const catalog = useCatalogStore()
const prefs = usePrefsStore()
const route = useRoute()
const router = useRouter()

const loading = ref(true)
const loadError = ref('')
const allEnemies = shallowRef<Enemy[] | null>(null)

const query = ref('')
const perPage = ref(10)
const page = ref(1)

const traitSel = ref<Set<string>>(new Set())
const speciesSel = ref<Set<string>>(new Set())
const atkSel = ref<Set<string>>(new Set())
const abilitySel = ref<Set<string>>(new Set())
const traitMode = ref<'AND' | 'OR'>('AND')
const atkMode = ref<'AND' | 'OR'>('AND')
const abilityMode = ref<'AND' | 'OR'>('AND')

const filterExpr = ref('')
const oriExpr = ref('1')
const sortExpr = ref('')
const filterMode = ref<'auto' | 'manual'>('auto')
const filterError = ref('')
const filtersOpen = ref(true)
const isDesktop = useMediaQuery('(min-width: 1024px)')
// Keep the expression/sort panel folded by default on phones and desktop;
// it is an advanced tool and should not push the results down.
const advancedOpen = ref(false)

const sortedResults = shallowRef<EnemyRow[]>([])

// ---------- formatting helpers (track prefs.version for live updates) ----------

function fmtRound(n: number): string {
  void prefs.version
  return String(round(n))
}

function fmtNum(n: number): string {
  void prefs.version
  return numStr(n)
}

function fmtAttackCycle(n: number): string {
  void prefs.version
  return numStrT(n).replace('秒', '秒/下')
}

const sortedField = computed(() => {
  const s = simplify(sortExpr.value)
  if (!s || s === '1') return { key: '', dir: 0 }
  if (s.startsWith('-')) return { key: s.slice(1), dir: 1 }
  return { key: s, dir: -1 }
})

const filteredResults = computed<EnemyRow[]>(() => {
  const key = query.value.toLowerCase().trim()
  const results = sortedResults.value
  if (!key) return results
  const qid = /^\d+$/.test(key) ? parseInt(key, 10) : null
  // Keep simplified Chinese queries working like the cat search page.
  const searcher = new TextSearcher(key, { hansCrossSearch: true })
  return results.filter(r => r.form.id === qid || searcher.search(r.form))
})

const totalPages = computed(() => Math.max(1, Math.ceil(filteredResults.value.length / perPage.value)))

const pagedResults = computed<EnemyRow[]>(() => {
  const H = perPage.value * page.value
  return filteredResults.value.slice(H - perPage.value, H)
})

const statusTip = computed(() => {
  const total = filteredResults.value.length
  if (total === 0) return `沒有符合條件的敵人！（共 ${allEnemies.value?.length ?? 0} 個敵人）`
  const start = perPage.value * (page.value - 1) + 1
  const end = Math.min(total, perPage.value * page.value)
  return `顯示第 ${start} 到 ${end} 個結果，共有 ${total} 個結果（共 ${allEnemies.value?.length ?? 0} 個敵人）`
})

function buildQuery(): Record<string, string> {
  const q: Record<string, string> = {}
  if (query.value.trim()) q.q = query.value.trim()
  if (filterMode.value === 'manual') {
    q.filter = simplify(filterExpr.value)
  } else {
    const traits = orderedSelection(traitSel.value, TRAIT_EXPRS)
    if (traits.length) q.traits = traits.join(' ')
    const kinds = orderedSelection(speciesSel.value, SPECIES_EXPRS)
    if (kinds.length) q.kinds = kinds.join(' ')
    const atks = orderedSelection(atkSel.value, ATK_EXPRS)
    if (atks.length) q.atks = atks.join(' ')
    const abs = orderedSelection(abilitySel.value, ABILITY_EXPRS)
    if (abs.length) q.abs = abs.join(' ')
  }
  const ao = `${atkMode.value === 'OR' ? 1 : 0}${traitMode.value === 'OR' ? 1 : 0}${abilityMode.value === 'OR' ? 1 : 0}`
  if (ao !== '000') q.ao = ao
  if (perPage.value !== 10) q.per = String(perPage.value)
  const s = simplify(sortExpr.value)
  if (s && s !== '1') q.sort = s
  if (page.value > 1) q.page = String(page.value)
  return q
}

function syncUrl() {
  const next = { path: route.path, query: buildQuery(), hash: route.hash }
  if (JSON.stringify(next.query) !== JSON.stringify(route.query)) {
    void router.replace(next)
  }
}

function buildAutoCode(): string {
  const codes: string[] = []
  const traits = orderedSelection(traitSel.value, TRAIT_EXPRS)
  if (traits.length) codes.push(joinTokens(traits, traitMode.value))
  const kinds = orderedSelection(speciesSel.value, SPECIES_EXPRS)
  if (kinds.length) codes.push(kinds.join('||'))
  const atks = orderedSelection(atkSel.value, ATK_EXPRS)
  if (atks.length) codes.push(joinTokens(atks, atkMode.value))
  const abs = orderedSelection(abilitySel.value, ABILITY_EXPRS)
  if (abs.length) codes.push(joinTokens(abs, abilityMode.value))
  return codes.length ? codes.map(x => `(${x})`).join('&&') : '1'
}

function calculate(manualCode?: string, opts: { updateUrl?: boolean; keepPage?: boolean } = {}) {
  const updateUrl = opts.updateUrl !== false
  filterError.value = ''
  let code: string
  if (manualCode !== undefined && manualCode.length) {
    filterMode.value = 'manual'
    code = manualCode
  } else {
    filterMode.value = 'auto'
    code = buildAutoCode()
    oriExpr.value = code
  }

  const enemies = allEnemies.value ?? []
  let results: Enemy[]
  try {
    const fn = compileExpression(code)
    results = enemies.filter(form => fn(form))
  } catch (ex) {
    filterError.value = `篩選表達式錯誤：${(ex as Error).message ?? ex}`
    return
  }

  let rows: EnemyRow[]
  try {
    const sortCode = simplify(sortExpr.value) || '1'
    const fn = compileExpression(sortCode)
    rows = results
      .map((form) => {
        const x = fn(form) as unknown
        const n = typeof x === 'number' ? x : Number(x)
        return { value: Number.isFinite(n) ? n : 0, form }
      })
      .sort((a, b) => b.value - a.value)
  } catch (ex) {
    filterError.value = `排序表達式錯誤：${(ex as Error).message ?? ex}`
    return
  }

  sortedResults.value = rows
  if (!opts.keepPage) page.value = 1
  if (page.value > totalPages.value) page.value = totalPages.value
  if (updateUrl) {
    syncUrl()
    scrollToTop()
  }
}

function scrollToTop() {
  requestAnimationFrame(() => {
    const el = document.querySelector('.results-status')
    if (el && el.getBoundingClientRect().top < 0) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  })
}

function recalculate() {
  calculate(filterMode.value === 'manual' ? simplify(filterExpr.value) : undefined)
}

function toggleIn(target: typeof traitSel, expr: string) {
  const next = new Set(target.value)
  if (next.has(expr)) next.delete(expr)
  else next.add(expr)
  target.value = next
  calculate()
}

function toggleTrait(expr: string) {
  toggleIn(traitSel, expr)
}
function toggleSpecies(expr: string) {
  toggleIn(speciesSel, expr)
}
function toggleAtk(expr: string) {
  toggleIn(atkSel, expr)
}
function toggleAbility(expr: string) {
  toggleIn(abilitySel, expr)
}

function toggleTraitMode() {
  traitMode.value = traitMode.value === 'AND' ? 'OR' : 'AND'
  calculate()
}
function toggleAtkMode() {
  atkMode.value = atkMode.value === 'AND' ? 'OR' : 'AND'
  calculate()
}
function toggleAbilityMode() {
  abilityMode.value = abilityMode.value === 'AND' ? 'OR' : 'AND'
  calculate()
}

function applyManual() {
  calculate(simplify(filterExpr.value))
}

function clearFilters() {
  traitSel.value = new Set()
  speciesSel.value = new Set()
  atkSel.value = new Set()
  abilitySel.value = new Set()
  traitMode.value = 'AND'
  atkMode.value = 'AND'
  abilityMode.value = 'AND'
  filterExpr.value = ''
  sortExpr.value = ''
  oriExpr.value = '1'
  calculate()
}

function clearTraits() {
  traitSel.value = new Set()
  traitMode.value = 'AND'
  calculate()
}

function clearSpecies() {
  speciesSel.value = new Set()
  calculate()
}

function clearAtks() {
  atkSel.value = new Set()
  atkMode.value = 'AND'
  calculate()
}

function clearAbilities() {
  abilitySel.value = new Set()
  abilityMode.value = 'AND'
  calculate()
}

function onAdvancedToggle(event: Event) {
  advancedOpen.value = (event.target as HTMLDetailsElement).open
}

function onPerPageChange() {
  page.value = 1
  syncUrl()
}

function onReadonlyFocus(event: FocusEvent) {
  const el = event.target as HTMLInputElement | null
  el?.select?.()
}

function onPageChange(p: number) {
  page.value = p
  syncUrl()
  scrollToTop()
}

function toggleSort(key: string) {
  const cur = simplify(sortExpr.value)
  sortExpr.value = cur === key ? `-${key}` : key
  recalculate()
}

function sortArrow(key: string): string {
  const { key: k, dir } = sortedField.value
  if (k !== key) return ''
  return dir === -1 ? '▼' : '▲'
}

function firstParam(v: unknown): string {
  if (Array.isArray(v)) return v[0] ?? ''
  return typeof v === 'string' ? v : ''
}

function initFromRoute() {
  const q = route.query
  query.value = firstParam(q.q)
  filterExpr.value = firstParam(q.filter)
  sortExpr.value = firstParam(q.sort)

  const ao = firstParam(q.ao)
  atkMode.value = ao[0] === '1' ? 'OR' : 'AND'
  traitMode.value = ao[1] === '1' ? 'OR' : 'AND'
  abilityMode.value = ao[2] === '1' ? 'OR' : 'AND'

  traitSel.value = new Set(parseTokenList(q.traits, TRAIT_EXPRS))
  speciesSel.value = new Set(parseTokenList(q.kinds, SPECIES_EXPRS))
  atkSel.value = new Set(parseTokenList(q.atks, ATK_EXPRS))
  abilitySel.value = new Set(parseTokenList(q.abs, ABILITY_EXPRS))

  // Legacy enemy page has no per param; keep a sensible default.
  const per = parseInt(firstParam(q.per), 10)
  perPage.value = PER_PAGES.includes(per) ? per : 10

  if (filterExpr.value) {
    oriExpr.value = buildAutoCode()
    calculate(simplify(filterExpr.value), { updateUrl: false })
  } else {
    calculate(undefined, { updateUrl: false })
  }
  const p = parseInt(firstParam(q.page), 10)
  if (Number.isFinite(p) && p > 1) page.value = Math.min(p, totalPages.value)
}

onMounted(async () => {
  try {
    allEnemies.value = await catalog.ensureEnemies()
    initFromRoute()
  } catch (ex) {
    loadError.value = (ex as Error).message ?? String(ex)
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="container-wide search-page">
    <header class="page-head">
      <h1>敵人搜尋</h1>
      <p class="muted">依敵人屬性、種類、攻擊類型與能力篩選全部敵人，點擊表頭可排序。</p>
    </header>

    <NAlert v-if="loadError" type="error" :title="'載入敵人資料失敗：' + loadError" class="state-alert" />

    <div v-else-if="loading" class="panel state-box">
      <NSpin size="small" />
      <span>載入敵人資料中…</span>
    </div>

    <template v-else>
      <div class="search-layout">
        <aside class="search-side">
          <section class="panel controls">
            <div class="search-row">
              <NInput
                v-model:value="query"
                class="grow"
                clearable
                placeholder="搜尋名稱或 ID（支援簡體跨搜）"
                aria-label="搜尋敵人名稱或 ID"
              >
                <template #prefix>
                  <svg class="input-ico" viewBox="0 0 50 50" aria-hidden="true">
                    <path
                      d="M 21 3 C 11.621094 3 4 10.621094 4 20 C 4 29.378906 11.621094 37 21 37 C 24.710938 37 28.140625 35.804688 30.9375 33.78125 L 44.09375 46.90625 L 46.90625 44.09375 L 33.90625 31.0625 C 36.460938 28.085938 38 24.222656 38 20 C 38 10.621094 30.378906 3 21 3 Z M 21 5 C 29.296875 5 36 11.703125 36 20 C 36 28.296875 29.296875 35 21 35 C 12.703125 35 6 28.296875 6 20 C 6 11.703125 12.703125 5 21 5 Z"
                    />
                  </svg>
                </template>
              </NInput>
              <label class="field-inline">
                <span>每頁</span>
                <NSelect
                  size="small"
                  :value="perPage"
                  :options="PER_OPTIONS"
                  style="width: 100px"
                  @update:value="(v: number) => { perPage = v; onPerPageChange() }"
                />
              </label>
              <NButton class="filter-toggle" size="small" secondary @click="filtersOpen = !filtersOpen">
                {{ filtersOpen ? '收合篩選 ▲' : '展開篩選 ▼' }}
              </NButton>
            </div>

            <div v-show="filtersOpen || isDesktop" class="filter-panels">
              <ChipFilterGroup
                title="敵人屬性"
                :items="ENEMY_TRAIT_ITEMS"
                :selected="traitSel"
                :mode="traitMode"
                :mode-labels="['且 (AND)', '或 (OR)']"
                :initial-open="!isDesktop"
                @toggle="toggleTrait"
                @mode-toggle="toggleTraitMode"
                @clear="clearTraits"
              />
              <ChipFilterGroup
                v-if="SPECIES_ITEMS.length"
                title="敵人種類"
                :items="SPECIES_ITEMS"
                :selected="speciesSel"
                :initial-open="!isDesktop"
                @toggle="toggleSpecies"
                @clear="clearSpecies"
              />
              <ChipFilterGroup
                title="攻擊類型"
                :items="ATK_ITEMS"
                :selected="atkSel"
                :mode="atkMode"
                :mode-labels="['且 (AND)', '或 (OR)']"
                :initial-open="!isDesktop"
                @toggle="toggleAtk"
                @mode-toggle="toggleAtkMode"
                @clear="clearAtks"
              />
              <ChipFilterGroup
                title="能力、效果與抗性"
                :items="ENEMY_ABILITY_ITEMS"
                :selected="abilitySel"
                :mode="abilityMode"
                :mode-labels="['且 (AND)', '或 (OR)']"
                :initial-open="!isDesktop"
                @toggle="toggleAbility"
                @mode-toggle="toggleAbilityMode"
                @clear="clearAbilities"
              />
            </div>

            <details class="advanced-panel" :open="advancedOpen" @toggle="onAdvancedToggle">
              <summary class="advanced-summary">
                <span>進階篩選（篩選式、排序式）</span>
                <NTag v-if="filterMode === 'manual'" type="warning" size="tiny" :bordered="false">手動中</NTag>
              </summary>
              <div class="advanced-body">
                <div class="btn-row">
                  <NButton type="primary" size="small" @click="applyManual">套用手動篩選式</NButton>
                  <NButton size="small" secondary @click="clearFilters">清除全部</NButton>
                </div>
                <label class="field">
                  <span>自動篩選式（由上方按鈕產生）</span>
                  <NInput class="code" size="small" readonly :value="oriExpr" @focus="onReadonlyFocus" />
                </label>
                <label class="field">
                  <span>手動篩選式</span>
                  <NInput
                    v-model:value="filterExpr"
                    class="code"
                    type="textarea"
                    :autosize="{ minRows: 2, maxRows: 5 }"
                    spellcheck="false"
                    placeholder="例如：trait&RED && hp >= 1000"
                  />
                </label>
                <label class="field">
                  <span>排序式（留空維持預設順序）</span>
                  <NInput
                    v-model:value="sortExpr"
                    class="code"
                    size="small"
                    spellcheck="false"
                    placeholder="例如：hp 或 -hp"
                    @change="recalculate"
                  />
                </label>
                <NAlert v-if="filterError" type="warning" :show-icon="false" class="filter-error">{{ filterError }}</NAlert>
              </div>
            </details>
          </section>
        </aside>

        <section class="results search-main">
        <div class="results-status">{{ statusTip }}</div>

        <div v-if="filteredResults.length === 0" class="panel empty-box">沒有符合條件的敵人！</div>

        <div v-else class="table-wrap panel">
          <table class="data-table enemies-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>圖示</th>
                <th>名稱</th>
                <th v-for="col in SORT_COLUMNS" :key="col.key">
                  <NButton
                    text
                    size="tiny"
                    class="sort-btn"
                    :class="{ active: sortedField.key === col.key }"
                    @click="toggleSort(col.key)"
                  >
                    {{ col.label }} <span class="arrow">{{ sortArrow(col.key) }}</span>
                  </NButton>
                </th>
                <th>排序值</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in pagedResults" :key="row.form.id">
                <td class="nowrap">{{ row.form.id }}</td>
                <td>
                  <a :href="`/enemy?id=${row.form.id}`" class="icon-link">
                    <img :src="optImage(row.form.icon)" :alt="row.form.name || row.form.jpName || '?'" width="64" height="64" loading="lazy" class="enemy-icon" />
                  </a>
                </td>
                <td>
                  <a :href="`/enemy?id=${row.form.id}`" class="unit-name">{{ row.form.name || row.form.jpName || '?' }}</a>
                  <span v-if="row.form.name && row.form.jpName" class="jp-name">{{ row.form.jpName }}</span>
                </td>
                <td class="num">{{ fmtNum(row.form.hp) }}</td>
                <td class="num">{{ fmtNum(row.form.atkm) }}</td>
                <td class="num">{{ fmtRound(row.form.dps) }}</td>
                <td class="num">{{ row.form.kb }}</td>
                <td class="num">{{ row.form.range }}</td>
                <td class="num">{{ fmtAttackCycle(row.form.attackF) }}</td>
                <td class="num">{{ row.form.speed }}</td>
                <td class="num">{{ row.form.earn }}</td>
                <td class="num">{{ fmtNum(row.value) }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <PagerBar :page="page" :max="totalPages" @update:page="onPageChange" />
        </section>
      </div>
    </template>
  </div>
</template>

<style scoped>
.search-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  align-items: center;
}

.grow {
  flex: 1 1 260px;
  min-width: 220px;
}

.input-ico {
  width: 15px;
  height: 15px;
  fill: var(--text-dim);
}

.code :deep(.n-input__input-el),
.code :deep(.n-input__textarea-el) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.86rem;
  text-align: left;
}

.filter-error {
  margin-top: 0.2rem;
}

.results-status {
  font-size: 0.9rem;
  color: var(--text-dim);
  margin: 0.9rem 0 0.5rem;
}

.sort-btn {
  font-weight: 700;
  color: inherit;
  white-space: nowrap;
}

.sort-btn:hover,
.sort-btn.active {
  color: var(--accent-strong);
}

.sort-btn .arrow {
  font-size: 0.72em;
}

.icon-link {
  display: inline-block;
}

.enemy-icon {
  display: block;
  width: 64px;
  height: 64px;
  object-fit: contain;
}

.unit-name {
  font-weight: 600;
}

.jp-name {
  display: block;
  font-size: 0.78rem;
  color: var(--text-dim);
}

.num {
  text-align: right;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
</style>