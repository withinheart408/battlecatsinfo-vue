<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { config, numStr, numStrT, round } from '@/domain/generated/common.mjs'
import { createCatQueryMatcher, searchCatMatches } from '@/lib/catSearch'
import { useCatalogStore } from '@/stores/catalog'
import { MAX_COMPARE, useCompareStore } from '@/stores/compare'
import { usePrefsStore } from '@/stores/prefs'
import { legacyUrl } from '@/lib/legacy'
import { optImage } from '@/lib/images'
import { useMediaQuery } from '@/lib/useMediaQuery'
import { compileExpression, joinTokens, orderedSelection, parseTokenList, simplify } from '@/lib/expr'
import {
  ATK_ITEMS,
  CAT_ABILITY_ITEMS,
  CAT_TRAIT_ITEMS,
  RARITY_ITEMS,
  type FilterItem,
} from '@/lib/filters'
import { NAlert, NButton, NCheckbox, NInput, NInputNumber, NSelect, NSpin, NTag } from '@/ui'
import type { SelectOption } from '@/ui'
import ChipFilterGroup from '@/components/ChipFilterGroup.vue'
import CatSearchInput from '@/components/CatSearchInput.vue'
import PagerBar from '@/components/PagerBar.vue'

const PER_PAGES = [10, 25, 50, 100, 9999]
const PER_OPTIONS: SelectOption[] = PER_PAGES.map(n => ({ label: String(n), value: n }))
const FORM_OPTIONS: SelectOption[] = [
  { label: '全型態', value: 0 },
  { label: '第一型態', value: 1 },
  { label: '第二型態', value: 2 },
  { label: '第三型態', value: 3 },
  { label: '第四型態', value: 4 },
  { label: '最高型態', value: 5 },
]
const RARITY_EXPRS = RARITY_ITEMS.map(i => i.expr)
const TRAIT_EXPRS = CAT_TRAIT_ITEMS.map(i => i.expr)
const ATK_EXPRS = ATK_ITEMS.map(i => i.expr)
const ABILITY_EXPRS = CAT_ABILITY_ITEMS.map(i => i.expr)

interface CatRow {
  value: number
  form: any
}

const SORT_COLUMNS: { key: string; label: string }[] = [
  { key: 'hp', label: 'HP' },
  { key: 'atkm', label: '攻擊力' },
  { key: 'dps', label: 'DPS' },
  { key: 'kb', label: 'KB' },
  { key: 'range', label: '射程' },
  { key: 'attackF', label: '攻擊週期' },
  { key: 'speed', label: '跑速' },
  { key: 'price', label: '價格' },
]

const catalog = useCatalogStore()
const prefs = usePrefsStore()
const compare = useCompareStore()
const route = useRoute()
const router = useRouter()

const loading = ref(true)
const loadError = ref('')
const allCats = shallowRef<any[] | null>(null)
const compareNotice = ref('')
let compareNoticeTimer: ReturnType<typeof setTimeout> | undefined

const query = ref('')
const formSelect = ref(5)
const perPage = ref(10)
const page = ref(1)
const defLv = ref(60)
const plusLv = ref(0)
const onlyFav = ref(false)

const raritySel = ref<Set<string>>(new Set())
const traitSel = ref<Set<string>>(new Set())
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
const advancedOpen = ref(!isDesktop.value)
watch(isDesktop, desktop => {
  advancedOpen.value = !desktop
})

const sortedResults = shallowRef<CatRow[]>([])

// ---------- helpers ----------

function fmtNum(n: number): string {
  void prefs.version
  return numStr(n)
}

function fmtTime(n: number): string {
  void prefs.version
  return numStrT(n)
}

function fmtRound(n: number): string {
  void prefs.version
  return String(round(n))
}

const activeCats = computed<any[]>(() => {
  const all = allCats.value ?? []
  if (!onlyFav.value) return all
  const ids = new Set(prefs.starCats.map(c => c.id))
  return all.filter(c => ids.has(c.id))
})

const activeCount = computed(() => activeCats.value.length)

const sortedField = computed(() => {
  const s = simplify(sortExpr.value)
  if (!s || s === '1') return { key: '', dir: 0 }
  if (s.startsWith('-')) return { key: s.slice(1), dir: 1 }
  return { key: s, dir: -1 }
})

const filteredResults = computed<CatRow[]>(() => {
  const results = sortedResults.value
  const matcher = createCatQueryMatcher(query.value)
  if (!matcher) return results

  const uniqueCats: any[] = []
  const seen = new Set<number>()
  for (const row of results) {
    const cat = row.form?.base
    if (!cat || seen.has(cat.id)) continue
    seen.add(cat.id)
    uniqueCats.push(cat)
  }
  const matches = searchCatMatches(uniqueCats, query.value)
  const matchById = new Map(matches.map(match => [match.cat.id, match]))
  const matched = results.filter(row => {
    const cat = row.form?.base
    const hit = cat ? matchById.get(cat.id) : undefined
    if (!hit) return false
    if (formSelect.value === 0) {
      return hit.direct ? matcher.matchesForm(row.form) : true
    }
    return true
  })

  // Keep an explicit table-column sort when the user picked one.
  if (sortedField.value.key) return matched

  const scoreRow = (row: CatRow): number => {
    const hit = matchById.get(row.form.base.id)
    if (!hit) return 0
    if (hit.related) return hit.score
    return formSelect.value === 0
      ? matcher.scoreForm(row.form)
      : matcher.scoreCat(row.form.base, row.form)
  }
  return matched
    .map((row, index) => ({ row, index, score: scoreRow(row) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(item => item.row)
})

function onQueryInput(value: string) {
  query.value = value
  if (page.value !== 1) {
    page.value = 1
    syncUrl()
  }
}

const totalPages = computed(() => Math.max(1, Math.ceil(filteredResults.value.length / perPage.value)))

const pagedResults = computed<CatRow[]>(() => {
  const H = perPage.value * page.value
  return filteredResults.value.slice(H - perPage.value, H)
})

const statusTip = computed(() => {
  const total = filteredResults.value.length
  if (total === 0) return `沒有符合條件的貓咪！（共 ${activeCount.value} 隻）`
  const start = perPage.value * (page.value - 1) + 1
  const end = Math.min(total, perPage.value * page.value)
  return `顯示第 ${start} 到 ${end} 個結果，共有 ${total} 個結果（共 ${activeCount.value} 隻貓咪）`
})

// ---------- URL sync ----------

function buildQuery(): Record<string, string> {
  const q: Record<string, string> = {}
  if (query.value.trim()) q.q = query.value.trim()
  if (filterMode.value === 'manual') {
    q.filter = simplify(filterExpr.value)
  } else {
    const cattypes = orderedSelection(raritySel.value, RARITY_EXPRS)
    if (cattypes.length) q.cattypes = cattypes.join(' ')
    const traits = orderedSelection(traitSel.value, TRAIT_EXPRS)
    if (traits.length) q.traits = traits.join(' ')
    const atks = orderedSelection(atkSel.value, ATK_EXPRS)
    if (atks.length) q.atks = atks.join(' ')
    const abs = orderedSelection(abilitySel.value, ABILITY_EXPRS)
    if (abs.length) q.abs = abs.join(' ')
  }
  if (traitMode.value === 'OR' || atkMode.value === 'OR' || abilityMode.value === 'OR') {
    q.ao = `${traitMode.value === 'OR' ? 1 : 0}${atkMode.value === 'OR' ? 1 : 0}${abilityMode.value === 'OR' ? 1 : 0}`
  }
  if (formSelect.value !== 5) q.form = String(formSelect.value)
  if (perPage.value !== 10) q.per = String(perPage.value)
  if (defLv.value !== 50) q.deflv = String(defLv.value)
  if (plusLv.value) q.pluslv = String(plusLv.value)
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

// ---------- filtering ----------

function buildAutoCode(): string {
  const codes: string[] = []
  const cattypes = orderedSelection(raritySel.value, RARITY_EXPRS)
  if (cattypes.length) codes.push(cattypes.join('||'))
  const traits = orderedSelection(traitSel.value, TRAIT_EXPRS)
  if (traits.length) codes.push(joinTokens(traits, traitMode.value))
  const atks = orderedSelection(atkSel.value, ATK_EXPRS)
  if (atks.length) codes.push(joinTokens(atks, atkMode.value))
  const abs = orderedSelection(abilitySel.value, ABILITY_EXPRS)
  if (abs.length) codes.push(joinTokens(abs, abilityMode.value))
  return codes.length ? codes.map(x => `(${x})`).join('&&') : '1'
}

/** `manualCode` is passed when the user explicitly applied a hand-written filter. */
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

  defLv.value = Math.min(Math.max(parseInt(String(defLv.value), 10) || 60, 1), 60)
  plusLv.value = Math.min(Math.max(parseInt(String(plusLv.value), 10) || 0, 0), 90)

  let results: any[] = []
  try {
    const fn = compileExpression(code)
    const cats = activeCats.value
    switch (formSelect.value) {
      case 0:
        for (const c of cats) results.push(...c.forms)
        break
      case 1:
      case 2:
      case 3:
      case 4:
        for (const c of cats) {
          const F = c.forms[formSelect.value - 1]
          if (F) results.push(F)
        }
        break
      case 5:
        for (const c of cats) results.push(c.forms[c.forms.length - 1])
        break
    }
    results = results.filter(form => {
      form.baseLv = defLv.value
      form.plusLv = plusLv.value
      return fn(form)
    })
  } catch (ex) {
    filterError.value = `篩選表達式錯誤：${(ex as Error).message ?? ex}`
    return
  }

  let rows: CatRow[]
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
  // Wait for DOM update after list change.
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

// ---------- interactions ----------

function toggleIn(target: typeof raritySel, expr: string) {
  const next = new Set(target.value)
  if (next.has(expr)) next.delete(expr)
  else next.add(expr)
  target.value = next
  calculate()
}

function toggleRarity(expr: string) {
  toggleIn(raritySel, expr)
}
function toggleTrait(expr: string) {
  toggleIn(traitSel, expr)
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
  raritySel.value = new Set()
  traitSel.value = new Set()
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

function clearRarity() {
  raritySel.value = new Set()
  calculate()
}

function clearTraits() {
  traitSel.value = new Set()
  traitMode.value = 'AND'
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

function onFormChange() {
  recalculate()
}

function onLevelChange() {
  recalculate()
}

function onOptionsChange() {
  // onlyFav checkbox changed
  calculate()
}

function onReadonlyFocus(event: FocusEvent) {
  const el = event.target as HTMLInputElement | null
  el?.select?.()
}

function onPerPageChange() {
  page.value = 1
  syncUrl()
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

function isFav(id: number): boolean {
  return prefs.starCats.some(c => c.id === id)
}

function toggleFav(form: any) {
  const id = form.id as number
  if (isFav(id)) {
    prefs.removeStarCat(id)
  } else {
    prefs.setStarCats([
      ...prefs.starCats,
      { id, name: form.name || form.jpName || String(id), icon: form.icon },
    ])
  }
}

// ---------- compare list ----------

function showCompareNotice(message: string) {
  compareNotice.value = message
  if (compareNoticeTimer) clearTimeout(compareNoticeTimer)
  compareNoticeTimer = setTimeout(() => { compareNotice.value = '' }, 2600)
}

function isCompared(form: any): boolean {
  return compare.has(form.id as number, form.lvc as number)
}

function toggleCompare(form: any) {
  const result = compare.toggle({ id: form.id as number, formIndex: form.lvc as number })
  if (result === 'full') showCompareNotice(`一次最多比較 ${MAX_COMPARE} 隻貓咪，請先移除一隻`)
}

function goCompare() {
  if (!compare.count) return
  void router.push('/compare')
}

const compareThumbs = computed(() => {
  const list = allCats.value ?? []
  if (!list.length) return []
  const byId = new Map(list.map(c => [c.id as number, c]))
  return compare.entries.map(entry => {
    const cat = byId.get(entry.id)
    const form = cat?.forms?.[entry.formIndex] ?? cat?.forms?.[cat.forms.length - 1]
    return {
      key: `${entry.id}-${entry.formIndex}`,
      name: form?.name || form?.jpName || `#${entry.id}`,
      icon: form?.icon || '',
    }
  })
})

// ---------- init from URL ----------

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
  traitMode.value = ao[0] === '1' ? 'OR' : 'AND'
  atkMode.value = ao[1] === '1' ? 'OR' : 'AND'
  abilityMode.value = ao[2] === '1' ? 'OR' : 'AND'

  raritySel.value = new Set(parseTokenList(q.cattypes, RARITY_EXPRS))
  traitSel.value = new Set(parseTokenList(q.traits, TRAIT_EXPRS))
  atkSel.value = new Set(parseTokenList(q.atks, ATK_EXPRS))
  abilitySel.value = new Set(parseTokenList(q.abs, ABILITY_EXPRS))

  const form = parseInt(firstParam(q.form), 10)
  formSelect.value = Number.isFinite(form) && form >= 0 && form <= 5 ? form : 5
  const per = parseInt(firstParam(q.per), 10)
  perPage.value = PER_PAGES.includes(per) ? per : 10
  const dl = parseInt(firstParam(q.deflv), 10)
  defLv.value = Number.isFinite(dl) ? Math.min(Math.max(dl, 1), 60) : 60
  const pl = parseInt(firstParam(q.pluslv), 10)
  plusLv.value = Number.isFinite(pl) ? Math.min(Math.max(pl, 0), 90) : 0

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
  // Ensure legacy config defaults are loaded (safe no-op).
  void config
  try {
    allCats.value = await catalog.ensureCats()
    initFromRoute()
  } catch (ex) {
    loadError.value = (ex as Error).message ?? String(ex)
  } finally {
    loading.value = false
  }
})

onBeforeUnmount(() => {
  if (compareNoticeTimer) clearTimeout(compareNoticeTimer)
})
</script>

<template>
  <div class="container-wide search-page" :class="{ 'has-compare-tray': compare.count > 0 }">
    <header class="page-head">
      <h1>貓咪搜尋</h1>
      <p class="muted">依稀有度、敵人屬性、攻擊類型與能力篩選全部貓咪，點擊表頭可排序。</p>
    </header>

    <NAlert v-if="loadError" type="error" :title="'載入貓咪資料失敗：' + loadError" class="state-alert" />

    <div v-else-if="loading" class="panel state-box">
      <NSpin size="small" />
      <span>載入貓咪資料中…</span>
    </div>

    <template v-else>
      <div class="search-layout">
        <aside class="search-side">
          <section class="panel controls">
            <div class="search-row">
              <CatSearchInput
                :model-value="query"
                class="grow"
                placeholder="搜尋名稱或 ID（支援簡體跨搜）"
                aria-label="搜尋貓咪名稱或 ID"
                @update:model-value="onQueryInput"
              />
              <NCheckbox
                :checked="onlyFav"
                @update:checked="(v: boolean) => { onlyFav = v; onOptionsChange() }"
              >
                只看我的最愛
              </NCheckbox>
              <NButton class="filter-toggle" size="small" secondary @click="filtersOpen = !filtersOpen">
                {{ filtersOpen ? '收合篩選 ▲' : '展開篩選 ▼' }}
              </NButton>
            </div>

            <div v-show="filtersOpen || isDesktop" class="filter-panels">
              <div class="options-row">
                <label class="field-col">
                  <span>預設等級</span>
                  <NInputNumber
                    size="small"
                    :value="defLv"
                    :min="1"
                    :max="60"
                    style="width: 110px"
                    @update:value="(v: number | null) => { defLv = v ?? 1; onLevelChange() }"
                  />
                </label>
                <label class="field-col">
                  <span>加值等級</span>
                  <NInputNumber
                    size="small"
                    :value="plusLv"
                    :min="0"
                    :max="90"
                    style="width: 110px"
                    @update:value="(v: number | null) => { plusLv = v ?? 0; onLevelChange() }"
                  />
                </label>
                <label class="field-col">
                  <span>型態</span>
                  <NSelect
                    size="small"
                    :value="formSelect"
                    :options="FORM_OPTIONS"
                    style="width: 130px"
                    @update:value="(v: number) => { formSelect = v; onFormChange() }"
                  />
                </label>
                <label class="field-col">
                  <span>每頁</span>
                  <NSelect
                    size="small"
                    :value="perPage"
                    :options="PER_OPTIONS"
                    style="width: 100px"
                    @update:value="(v: number) => { perPage = v; onPerPageChange() }"
                  />
                </label>
              </div>

              <ChipFilterGroup
                title="稀有度"
                :items="RARITY_ITEMS"
                :selected="raritySel"
                :initial-open="!isDesktop"
                @toggle="toggleRarity"
                @clear="clearRarity"
              />
              <ChipFilterGroup
                title="敵人屬性"
                :items="CAT_TRAIT_ITEMS"
                :selected="traitSel"
                :mode="traitMode"
                :mode-labels="['且 (AND)', '或 (OR)']"
                :initial-open="!isDesktop"
                @toggle="toggleTrait"
                @mode-toggle="toggleTraitMode"
                @clear="clearTraits"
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
                :items="CAT_ABILITY_ITEMS"
                :selected="abilitySel"
                :mode="abilityMode"
                :mode-labels="['且 (AND)', '或 (OR)']"
                :initial-open="!isDesktop"
                @toggle="toggleAbility"
                @mode-toggle="toggleAbilityMode"
                @clear="clearAbilities"
              />
            </div>
          </section>

          <details class="panel code-panel advanced-panel" :open="advancedOpen" @toggle="onAdvancedToggle">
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
                  placeholder="例如：rarity==4 && trait&RED && hp >= 1000"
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
        </aside>

        <section class="results search-main">
          <div class="results-head">
            <div class="results-status">{{ statusTip }}</div>
            <div class="results-actions">
              <span v-if="compareNotice" class="compare-notice">{{ compareNotice }}</span>
              <NButton size="small" secondary :disabled="!compare.count" @click="goCompare">
                貓咪比較{{ compare.count ? ` (${compare.count})` : '' }}
              </NButton>
            </div>
          </div>

        <div v-if="filteredResults.length === 0" class="panel empty-box">
          <template v-if="onlyFav && prefs.starCats.length === 0">
            尚未加入任何最愛貓咪，先取消「只看我的最愛」再點擊表格中的 ☆ 加入。
          </template>
          <template v-else>沒有符合條件的貓咪！</template>
        </div>

        <div v-else class="table-wrap panel">
          <table class="data-table cats-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Lv</th>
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
                <th><span class="sr-only">比較</span></th>
                <th><span class="sr-only">最愛</span></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in pagedResults" :key="`${row.form.id}-${row.form.lvc}`">
                <td class="nowrap">{{ row.form.id }}-{{ row.form.lvc + 1 }}</td>
                <td class="nowrap">Lv {{ row.form.baseLv }} + {{ row.form.plusLv }}</td>
                <td>
                  <a :href="legacyUrl('/unit.html?id=' + row.form.id)" class="icon-link">
                    <img :src="optImage(row.form.icon)" :alt="row.form.name || row.form.jpName" width="104" height="79" loading="lazy" class="unit-icon" />
                  </a>
                </td>
                <td>
                  <a :href="legacyUrl('/unit.html?id=' + row.form.id)" class="unit-name">{{ row.form.name || row.form.jpName }}</a>
                  <span v-if="row.form.name && row.form.jpName" class="jp-name">{{ row.form.jpName }}</span>
                </td>
                <td class="num">{{ fmtNum(row.form.hp) }}</td>
                <td class="num">{{ fmtNum(row.form.atkm) }}</td>
                <td class="num">{{ fmtRound(row.form.dps) }}</td>
                <td class="num">{{ row.form.kb }}</td>
                <td class="num">{{ row.form.range }}</td>
                <td class="num">{{ fmtTime(row.form.attackF) }}</td>
                <td class="num">{{ row.form.speed }}</td>
                <td class="num">{{ fmtNum(row.form.price) }}</td>
                <td class="num">{{ fmtNum(row.value) }}</td>
                <td>
                  <NButton
                    quaternary
                    size="tiny"
                    class="compare-btn"
                    :class="{ active: isCompared(row.form) }"
                    :aria-pressed="isCompared(row.form)"
                    :aria-label="isCompared(row.form) ? '移出比較' : '加入比較'"
                    :title="isCompared(row.form) ? '移出比較' : '加入比較'"
                    @click="toggleCompare(row.form)"
                  >
                    {{ isCompared(row.form) ? '✓ 已選' : '+ 比較' }}
                  </NButton>
                </td>
                <td>
                  <NButton
                    quaternary
                    circle
                    size="tiny"
                    class="fav-btn"
                    :class="{ active: isFav(row.form.id) }"
                    :aria-label="isFav(row.form.id) ? '移除最愛' : '加入最愛'"
                    :title="isFav(row.form.id) ? '移除最愛' : '加入最愛'"
                    @click="toggleFav(row.form)"
                  >
                    {{ isFav(row.form.id) ? '★' : '☆' }}
                  </NButton>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <PagerBar :page="page" :max="totalPages" @update:page="onPageChange" />
        </section>
      </div>

      <div v-if="compare.count" class="compare-tray" role="region" aria-label="比較清單">
        <div class="compare-tray-info">
          <span class="compare-tray-count">比較清單 {{ compare.count }}/{{ MAX_COMPARE }}</span>
          <div class="compare-tray-thumbs">
            <span v-for="item in compareThumbs" :key="item.key" class="compare-thumb" :title="item.name">
              <img v-if="item.icon" :src="optImage(item.icon)" alt="" width="40" height="30" loading="lazy" />
              <span class="compare-thumb-name">{{ item.name }}</span>
            </span>
          </div>
        </div>
        <div class="compare-tray-actions">
          <NButton type="primary" size="small" @click="goCompare">開始比較 →</NButton>
          <NButton size="small" secondary @click="compare.clear()">清空</NButton>
        </div>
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

.unit-icon {
  display: block;
  width: 104px;
  height: 79px;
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

.fav-btn {
  font-size: 1.15rem;
  line-height: 1;
  color: var(--text-dim);
}

.fav-btn.active {
  color: #eab308;
}

.results-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem 0.8rem;
  margin-bottom: 0.55rem;
}

.results-head .results-status {
  margin: 0;
}

.results-actions {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.compare-notice {
  font-size: 0.78rem;
  color: var(--warn);
}

.compare-btn {
  font-weight: 600;
  color: var(--text-dim);
  white-space: nowrap;
}

.compare-btn.active {
  color: var(--accent-strong);
  background: var(--accent-soft);
}

.has-compare-tray {
  padding-bottom: 4.6rem;
}

.compare-tray {
  position: fixed;
  z-index: 45;
  left: 50%;
  bottom: max(0.75rem, env(safe-area-inset-bottom));
  transform: translateX(-50%);
  width: min(920px, calc(100vw - 1.5rem));
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.55rem 0.75rem;
  border: 1px solid var(--border-strong);
  border-radius: 14px;
  background: color-mix(in srgb, var(--surface) 96%, transparent);
  box-shadow: var(--shadow);
  backdrop-filter: blur(10px);
}

.compare-tray-info {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  min-width: 0;
  flex: 1 1 auto;
}

.compare-tray-count {
  flex-shrink: 0;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--text);
}

.compare-tray-thumbs {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  min-width: 0;
  overflow: hidden;
}

.compare-thumb {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  min-width: 0;
  flex-shrink: 1;
}

.compare-thumb img {
  width: 40px;
  height: 30px;
  object-fit: contain;
  flex-shrink: 0;
}

.compare-thumb-name {
  font-size: 0.76rem;
  color: var(--text-dim);
  max-width: 4.8em;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.compare-tray-actions {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  flex-shrink: 0;
}

@media (max-width: 640px) {
  .compare-tray {
    align-items: stretch;
    flex-direction: column;
    gap: 0.45rem;
    padding: 0.55rem 0.65rem;
  }

  .compare-tray-info {
    justify-content: space-between;
  }

  .compare-tray-actions {
    justify-content: flex-end;
  }

  .compare-thumb-name {
    display: none;
  }
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
</style>