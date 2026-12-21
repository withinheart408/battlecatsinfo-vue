<script setup lang="ts">
import { computed, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import {
  numStr,
  numStrT,
  numStrX,
  round,
  displayRange,
  displaySpeed,
} from '@/domain/generated/common.mjs'
import { TextSearcher } from '@/domain/generated/search.mjs'
import {
  ATK_KB_REVENGE,
  ATK_LD,
  ATK_OMNI,
  ATK_RANGE,
  TB_DEMON,
  units_scheme,
} from '@/domain/generated/unit.mjs'
import { useCatalogStore } from '@/stores/catalog'
import { MAX_COMPARE, useCompareStore, type CompareEntry } from '@/stores/compare'
import { usePrefsStore } from '@/stores/prefs'
import { legacyUrl } from '@/lib/legacy'
import { optImage } from '@/lib/images'
import { NAlert, NButton, NInput, NSelect, NSpin } from '@/ui'
import type { SelectOption } from '@/ui'

const ADD_FORM_OPTIONS: SelectOption[] = [
  { label: '最高型態', value: 5 },
  { label: '第一型態', value: 1 },
  { label: '第二型態', value: 2 },
  { label: '第三型態', value: 3 },
  { label: '第四型態', value: 4 },
]

interface IconItem {
  icon: string
  name?: string
  text?: string
  abNo?: number
  super?: boolean
}

interface ResolvedEntry {
  key: string
  cat: any
  formIndex: number
  form: any
  level: number
  traits: IconItem[]
  abilities: IconItem[]
  resists: IconItem[]
  immunes: IconItem[]
  talents: IconItem[]
}

interface ValueRow {
  group: string
  label: string
  numeric?: boolean
  raw?: (entry: ResolvedEntry) => number
  better?: 'max' | 'min'
  bestLabel?: string
  gapLabel?: string
  formatGap?: (diff: number) => string
  value: (entry: ResolvedEntry) => string
}

interface StatCell {
  best: boolean
  same: boolean
  width: number
  note: string
  title: string
}

const catalog = useCatalogStore()
const compare = useCompareStore()
const prefs = usePrefsStore()
const route = useRoute()
const router = useRouter()

const loading = ref(true)
const loadError = ref('')
const allCats = shallowRef<any[] | null>(null)
const query = ref('')
const addForm = ref(5)
const addNotice = ref('')
const levels = reactive<Record<string, number>>({})
let urlReady = false

function entryKey(entry: CompareEntry): string {
  return `${entry.id}-${entry.formIndex}`
}

function firstParam(value: unknown): string {
  if (Array.isArray(value)) return value[0] ?? ''
  return typeof value === 'string' ? value : ''
}

const catById = computed(() => {
  const map = new Map<number, any>()
  for (const cat of allCats.value ?? []) map.set(cat.id as number, cat)
  return map
})

function defaultLevel(cat: any): number {
  const max = Number(cat?.maxLevel) || 60
  return Math.min(60, Math.max(1, max))
}

function formLabel(index: number): string {
  const names = ['一', '二', '三', '四', '五', '六']
  return `第${names[index] ?? index + 1}型態`
}

function displayName(cat: any): string {
  const last = cat?.forms?.[cat.forms.length - 1]
  return last?.name || last?.jpName || `#${cat?.id ?? '?'}`
}

function ensureLevels() {
  const seen = new Set<string>()
  for (const entry of compare.entries) {
    const key = entryKey(entry)
    seen.add(key)
    if (levels[key] === undefined) {
      levels[key] = defaultLevel(catById.value.get(entry.id))
    }
  }
  for (const key of Object.keys(levels)) {
    if (!seen.has(key)) delete levels[key]
  }
}

function syncUrl() {
  if (!urlReady) return
  const next: Record<string, string> = {}
  if (compare.entries.length) {
    next.forms = compare.entries.map(e => `${e.id}-${e.formIndex}`).join(',')
  }
  if (JSON.stringify(next) !== JSON.stringify(route.query)) {
    void router.replace({ path: '/compare', query: next })
  }
}

function initFromRoute() {
  const rawList: CompareEntry[] = []

  const formsRaw = firstParam(route.query.forms)
  if (formsRaw) {
    for (const part of formsRaw.split(',')) {
      const pair = part.split('-')
      if (pair.length !== 2) continue
      const id = parseInt(pair[0], 10)
      const formIndex = parseInt(pair[1], 10)
      if (Number.isInteger(id) && Number.isInteger(formIndex) && id >= 0 && formIndex >= 0) {
        rawList.push({ id, formIndex })
      }
    }
  }

  const targetsRaw = firstParam(route.query.targets)
  if (!rawList.length && targetsRaw) {
    for (const part of targetsRaw.split(',')) {
      const id = parseInt(part, 10)
      if (!Number.isInteger(id) || id < 0) continue
      const cat = catById.value.get(id)
      if (cat) rawList.push({ id, formIndex: Math.max(0, cat.forms.length - 1) })
    }
  }

  const source = rawList.length ? rawList : compare.entries
  const normalized: CompareEntry[] = []
  for (const entry of source) {
    const cat = catById.value.get(entry.id)
    if (!cat) continue
    const formIndex = Math.min(Math.max(entry.formIndex, 0), cat.forms.length - 1)
    if (normalized.some(e => e.id === entry.id && e.formIndex === formIndex)) continue
    normalized.push({ id: entry.id, formIndex })
    if (normalized.length >= MAX_COMPARE) break
  }

  compare.replace(normalized)
  ensureLevels()
  urlReady = true
  syncUrl()
}

const addResults = computed(() => {
  const key = query.value.trim().toLowerCase()
  if (!key || !allCats.value) return []
  const qid = /^\d+$/.test(key) ? parseInt(key, 10) : null
  const searcher = new TextSearcher(key) as any
  const out: any[] = []
  for (const cat of allCats.value) {
    if (cat.id === qid || cat.forms.some((form: any) => searcher.search(form))) {
      out.push(cat)
      if (out.length >= 8) break
    }
  }
  return out
})

function showAddNotice(message: string) {
  addNotice.value = message
}

function addCat(cat: any) {
  let formIndex = cat.forms.length - 1
  const wanted = addForm.value
  if (wanted >= 1 && wanted <= 4) {
    if (wanted - 1 < cat.forms.length) {
      formIndex = wanted - 1
    } else {
      showAddNotice(`${displayName(cat)} 沒有${formLabel(wanted - 1)}，已改用最高型態`)
    }
  } else {
    addNotice.value = ''
  }

  if (compare.has(cat.id, formIndex)) {
    showAddNotice('這隻貓咪的這個型態已經在比較清單中')
    return
  }
  if (compare.full) {
    showAddNotice(`一次最多比較 ${MAX_COMPARE} 隻貓咪，請先移除一隻`)
    return
  }
  compare.add({ id: cat.id, formIndex })
  levels[entryKey({ id: cat.id, formIndex })] = defaultLevel(cat)
  query.value = ''
  if (!addNotice.value) showAddNotice('')
}

function addFirst() {
  if (addResults.value.length) addCat(addResults.value[0])
}

function removeEntry(entry: ResolvedEntry) {
  compare.remove(entry.cat.id, entry.formIndex)
}

function clearAll() {
  compare.clear()
  addNotice.value = ''
}

function onLevelChange(entry: ResolvedEntry, event: Event) {
  const input = event.target as HTMLInputElement
  const parsed = parseInt(input.value, 10)
  const max = Math.max(1, Number(entry.cat.maxLevel) || 60)
  const next = Math.min(Math.max(Number.isFinite(parsed) ? parsed : 1, 1), max)
  levels[entry.key] = next
  input.value = String(next)
}

function traitList(form: any): IconItem[] {
  const mask = Number(form.trait) || 0
  if (!mask) return []
  const out: IconItem[] = []
  const names = units_scheme?.traits?.names ?? []
  let index = 0
  for (let bit = 1; bit <= TB_DEMON; bit <<= 1, index++) {
    if (!(mask & bit)) continue
    out.push({
      icon: `/img/i/e/${index}.png`,
      name: names[index] ?? `屬性 ${index + 1}`,
    })
  }
  return out
}

function abilityList(form: any): IconItem[] {
  try {
    const entries = form.abilityDescriptions ? form.abilityDescriptions(2) : []
    return [...entries].map((item: any) => ({
      abNo: item.abNo,
      icon: `/img/i/a/${item.abNo}.png`,
      text: item.text,
    }))
  } catch {
    return []
  }
}

function resistList(form: any): IconItem[] {
  const res = form.res
  if (!res) return []
  const templates = units_scheme?.resists ?? []
  return Object.entries(res).map(([k, v]) => ({
    icon: `/img/i/r/${k}.png`,
    text: String(templates[Number(k)] ?? `抗性 #${k}`).replace('$', String(v)),
  }))
}

function immuneList(form: any): IconItem[] {
  const mask = Number(form.imu) || 0
  if (!mask) return []
  const names = units_scheme?.immunes ?? []
  const out: IconItem[] = []
  let index = 0
  for (let bit = 1; bit <= 2048; bit <<= 1, index++) {
    if (!(mask & bit)) continue
    out.push({ icon: `/img/i/m/${index}.png`, text: names[index] ?? `無效 #${index}` })
  }
  return out
}

function talentList(cat: any): IconItem[] {
  const talents = cat?.talents
  if (!talents) return []
  const names = units_scheme?.talents?.names ?? []
  const out: IconItem[] = []
  for (let i = 1; i < 155 && talents[i]; i += 14) {
    const type = talents[i]
    out.push({
      icon: `/img/i/t/${type}.png`,
      name: names[type] ?? `本能 #${type}`,
      super: talents[i + 13] === 1,
    })
  }
  return out
}

const resolved = computed<ResolvedEntry[]>(() => {
  void prefs.version
  const out: ResolvedEntry[] = []
  for (const entry of compare.entries) {
    const cat = catById.value.get(entry.id)
    if (!cat) continue
    const formIndex = Math.min(Math.max(entry.formIndex, 0), cat.forms.length - 1)
    const rawForm = cat.forms[formIndex]
    if (!rawForm) continue
    const key = `${entry.id}-${formIndex}`
    const level = levels[key] ?? defaultLevel(cat)
    let form = rawForm
    try {
      form = rawForm.clone()
      form.level = level
    } catch {
      form = rawForm
    }
    out.push({
      key,
      cat,
      formIndex,
      form,
      level,
      traits: traitList(form),
      abilities: abilityList(form),
      resists: resistList(form),
      immunes: immuneList(form),
      talents: talentList(cat),
    })
  }
  return out
})

const hasTraits = computed(() => resolved.value.some(entry => entry.traits.length > 0))
const hasAbilities = computed(() => resolved.value.some(entry => entry.abilities.length > 0))
const hasResists = computed(() => resolved.value.some(entry => entry.resists.length > 0))
const hasImmunes = computed(() => resolved.value.some(entry => entry.immunes.length > 0))
const hasTalents = computed(() => resolved.value.some(entry => entry.talents.length > 0))

function formatPre(form: any): string {
  const unit = prefs.unit === 'F' ? ' F' : ' 秒'
  if (form.pre1) {
    let text = `①${numStrX(form.pre)}②${numStrX(form.pre1)}`
    if (form.pre2) text += `③${numStrX(form.pre2)}`
    return `${text}${unit}`
  }
  return form.pre ? `${numStrX(form.pre)}${unit}` : '—'
}

function formatRange(form: any): string {
  let text = displayRange(form.range)
  if (form.lds && form.lds.length) {
    const parts: string[] = []
    for (let i = 0; i < form.lds.length; i++) {
      const a = form.lds[i] + (form.ldr?.[i] ?? 0)
      const b = form.lds[i]
      const lo = Math.min(a, b)
      const hi = Math.max(a, b)
      parts.push(`${'①②③'[i] ?? ''}${displayRange(lo)}~${displayRange(hi)}`)
    }
    if (parts.length) text += `（${parts.join(' ')}）`
  }
  return text
}

function formatAtkType(form: any): string {
  const type = Number(form.atkType) || 0
  const parts: string[] = []
  if (type & ATK_OMNI) parts.push('全方位')
  else if (type & ATK_LD) parts.push('遠方')
  parts.push(type & ATK_RANGE ? '範圍攻擊' : '單體攻擊')
  if (type & ATK_KB_REVENGE) parts.push('擊退反擊')
  return parts.join('・')
}

const valueRows = computed<ValueRow[]>(() => {
  void prefs.version
  return [
    {
      group: '基本數值',
      label: 'HP',
      numeric: true,
      raw: e => Number(e.form.hp) || 0,
      better: 'max',
      bestLabel: '最高',
      gapLabel: '少',
      formatGap: d => numStr(d),
      value: e => numStr(e.form.hp),
    },
    {
      group: '基本數值',
      label: '攻擊力',
      numeric: true,
      raw: e => Number(e.form.atkm) || 0,
      better: 'max',
      bestLabel: '最高',
      gapLabel: '少',
      formatGap: d => numStr(d),
      value: e => numStr(e.form.atkm),
    },
    {
      group: '基本數值',
      label: 'DPS',
      numeric: true,
      raw: e => round(e.form.dps),
      better: 'max',
      bestLabel: '最高',
      gapLabel: '少',
      formatGap: d => numStr(d),
      value: e => String(round(e.form.dps)),
    },
    {
      group: '基本數值',
      label: 'KB',
      numeric: true,
      raw: e => Number(e.form.kb) || 0,
      better: 'max',
      bestLabel: '最多',
      gapLabel: '少',
      formatGap: d => String(round(d)),
      value: e => String(e.form.kb),
    },
    {
      group: '基本數值',
      label: '射程',
      numeric: true,
      raw: e => Number(e.form.range) || 0,
      better: 'max',
      bestLabel: '最遠',
      gapLabel: '短',
      formatGap: d => displayRange(d),
      value: e => formatRange(e.form),
    },
    {
      group: '基本數值',
      label: '跑速',
      numeric: true,
      raw: e => Number(e.form.speed) || 0,
      better: 'max',
      bestLabel: '最快',
      gapLabel: '慢',
      formatGap: d => displaySpeed(d),
      value: e => displaySpeed(e.form.speed),
    },
    {
      group: '戰鬥參數',
      label: '攻擊週期',
      numeric: true,
      raw: e => Number(e.form.attackF) || 0,
      better: 'min',
      bestLabel: '最短',
      gapLabel: '慢',
      formatGap: d => numStrT(d),
      value: e => numStrT(e.form.attackF),
    },
    {
      group: '戰鬥參數',
      label: '出招前搖',
      numeric: true,
      raw: e => Number(e.form.pre) || 0,
      better: 'min',
      bestLabel: '最短',
      gapLabel: '慢',
      formatGap: d => numStrT(d),
      value: e => formatPre(e.form),
    },
    {
      group: '戰鬥參數',
      label: '生產時間',
      numeric: true,
      raw: e => Number(e.form.cd) || 0,
      better: 'min',
      bestLabel: '最短',
      gapLabel: '慢',
      formatGap: d => numStrT(d),
      value: e => numStrT(e.form.cd),
    },
    {
      group: '戰鬥參數',
      label: '價格',
      numeric: true,
      raw: e => Number(e.form.price) || 0,
      better: 'min',
      bestLabel: '最低',
      gapLabel: '貴',
      formatGap: d => `${numStr(d)} 元`,
      value: e => `${numStr(e.form.price)} 元`,
    },
    { group: '戰鬥參數', label: '攻擊類型', value: e => formatAtkType(e.form) },
  ]
})

function formatPct(pct: number): string {
  if (pct >= 10) return String(Math.round(pct))
  if (pct >= 1) return String(round(pct, 1))
  return String(round(pct, 2))
}

const statMap = computed(() => {
  const map = new Map<string, Map<string, StatCell>>()
  const entries = resolved.value
  if (entries.length < 2) return map
  for (const row of valueRows.value) {
    if (!row.numeric || !row.raw) continue
    const values = entries.map(entry => {
      const raw = row.raw!(entry)
      return Number.isFinite(raw) && raw > 0 ? raw : 0
    })
    const positive = values.filter(value => value > 0)
    const max = positive.length ? Math.max(...positive) : 0
    const min = positive.length ? Math.min(...positive) : 0
    const same = values.every(value => value === values[0])
    const mode = row.better ?? 'max'
    const bestValue = mode === 'max' ? max : min
    const cells = new Map<string, StatCell>()
    entries.forEach((entry, index) => {
      const value = values[index]
      const bestLabel = row.bestLabel ?? (mode === 'max' ? '最高' : '最低')
      if (!same && mode === 'min' && value <= 0) {
        cells.set(entry.key, {
          best: false,
          same: false,
          width: 0,
          note: '—',
          title: `${row.label}：${row.value(entry)}（無有效數值）`,
        })
        return
      }
      const isBest = !same && value === bestValue
      const diff = same ? 0 : mode === 'max' ? bestValue - value : value - bestValue
      const pct = same || bestValue <= 0 ? 0 : (diff / bestValue) * 100
      let ratio: number
      if (same) ratio = 1
      else if (mode === 'max') ratio = bestValue > 0 ? value / bestValue : 0
      else ratio = value > 0 ? bestValue / value : 0
      const width = same ? 100 : value > 0 ? Math.min(100, Math.max(3, ratio * 100)) : 0
      const gapText = row.formatGap ? row.formatGap(diff) : String(round(diff))
      const bestEntry = entries[values.indexOf(bestValue)]
      let note = ''
      if (same) note = '相同'
      else if (isBest) note = bestLabel
      else note = `${row.gapLabel ?? (mode === 'max' ? '少' : '多')} ${gapText}`
      const sign = mode === 'max' ? '−' : '+'
      cells.set(entry.key, {
        best: isBest,
        same,
        width: round(width, 1),
        note,
        title: same
          ? `${row.label}：${row.value(entry)}（相同）`
          : isBest
            ? `${row.label}：${row.value(entry)}（${bestLabel}）`
            : `${row.label}：${row.value(entry)}；與最佳 ${row.value(bestEntry)} 相差 ${gapText}（${sign}${formatPct(pct)}%）`,
      })
    })
    map.set(`${row.group}|${row.label}`, cells)
  }
  return map
})

const EMPTY_STAT: StatCell = { best: false, same: false, width: 100, note: '', title: '' }

function statFor(row: ValueRow, entry: ResolvedEntry): StatCell {
  return statMap.value.get(`${row.group}|${row.label}`)?.get(entry.key) ?? EMPTY_STAT
}

watch(
  () => compare.entries,
  () => {
    if (!urlReady) return
    ensureLevels()
    syncUrl()
  },
  { deep: true, flush: 'sync' }
)

onMounted(async () => {
  try {
    allCats.value = await catalog.ensureCats()
    initFromRoute()
  } catch (ex) {
    loadError.value = (ex as Error).message ?? String(ex)
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="container compare-page">
    <header class="page-head compare-head">
      <div>
        <h1>貓咪比較</h1>
        <p class="muted">最多並排比較 4 隻貓咪；調整等級後數值會即時更新，也能比較型態、能力與本能。</p>
      </div>
      <div class="head-actions">
        <NButton v-if="resolved.length" size="small" secondary @click="clearAll">清除全部</NButton>
        <RouterLink to="/cats" class="back-link">← 回貓咪搜尋</RouterLink>
      </div>
    </header>

    <NAlert v-if="loadError" type="error" :title="'載入貓咪資料失敗：' + loadError" class="state-alert" />

    <div v-else-if="loading" class="panel state-box">
      <NSpin size="small" />
      <span>載入貓咪資料中…</span>
    </div>

    <template v-else>
      <section class="panel add-panel">
        <div class="add-row">
          <NInput
            v-model:value="query"
            class="add-search"
            clearable
            placeholder="搜尋貓咪名稱或 ID，例如：巴哈姆特 / 77"
            aria-label="搜尋要加入比較的貓咪"
            @keydown.enter.prevent="addFirst"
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
            <span>加入型態</span>
            <NSelect v-model:value="addForm" size="small" :options="ADD_FORM_OPTIONS" style="width: 122px" />
          </label>
        </div>

        <div v-if="query.trim()" class="add-results-wrap">
          <button
            v-for="cat in addResults"
            :key="cat.id"
            type="button"
            class="add-result"
            @click="addCat(cat)"
          >
            <img
              :src="optImage(cat.forms[cat.forms.length - 1].icon)"
              :alt="displayName(cat)"
              width="52"
              height="40"
              loading="lazy"
            />
            <span class="add-name">{{ displayName(cat) }}</span>
            <span class="add-meta">#{{ cat.id }} · {{ cat.forms.length }} 種型態</span>
          </button>
          <p v-if="!addResults.length" class="muted add-empty">找不到符合的貓咪，換個關鍵字或輸入 ID 試試。</p>
        </div>
        <p v-if="addNotice" class="add-notice">{{ addNotice }}</p>
      </section>

      <div v-if="resolved.length === 0" class="panel empty-box compare-empty">
        <div class="empty-emoji" aria-hidden="true">⚖️</div>
        <p class="empty-title">尚未加入貓咪</p>
        <p class="muted">
          可以在上方搜尋新增，或先到
          <RouterLink to="/cats">貓咪搜尋</RouterLink>
          點「+ 比較」勾選多隻後一起比較。
        </p>
      </div>

      <template v-else>
        <p class="compare-tip muted small">
          已加入 {{ resolved.length }}/{{ MAX_COMPARE }} 隻<span v-if="resolved.length > 2">；手機上 3 隻以上可左右滑動表格</span>。
        </p>
        <p v-if="resolved.length > 1" class="compare-legend muted small">
          <span class="legend-swatch" aria-hidden="true"></span>
          <span>長條越長＝越接近同列最佳；粗體數值為該列最佳，下方小字是與最佳的實際差距。</span>
        </p>

        <div class="compare-wrap">
          <table class="compare-table" :style="{ '--cols': resolved.length }">
            <thead>
              <tr>
                <th class="row-label corner" scope="col">項目</th>
                <th v-for="entry in resolved" :key="entry.key" class="cat-head" scope="col">
                  <NButton
                    quaternary
                    size="tiny"
                    class="cat-remove"
                    :aria-label="`移除 ${entry.form.name || entry.form.jpName}`"
                    :title="`移除 ${entry.form.name || entry.form.jpName}`"
                    @click="removeEntry(entry)"
                  >
                    移除
                  </NButton>
                  <a :href="legacyUrl('/unit.html?id=' + entry.cat.id)" class="cat-thumb-link">
                    <img
                      :src="optImage(entry.form.icon)"
                      :alt="entry.form.name || entry.form.jpName || ''"
                      width="104"
                      height="79"
                      loading="lazy"
                    />
                  </a>
                  <div class="cat-name">{{ entry.form.name || entry.form.jpName }}</div>
                  <div class="cat-sub">#{{ entry.cat.id }} · {{ formLabel(entry.formIndex) }}</div>
                  <label class="level-control">
                    <span>Lv</span>
                    <input
                      class="level-input"
                      type="number"
                      inputmode="numeric"
                      min="1"
                      :max="entry.cat.maxLevel"
                      :value="entry.level"
                      :aria-label="`${entry.form.name || entry.form.jpName} 等級`"
                      @change="onLevelChange(entry, $event)"
                    />
                  </label>
                </th>
              </tr>
            </thead>
            <tbody>
              <template v-for="(row, index) in valueRows" :key="row.group + row.label">
                <tr v-if="index === 0 || valueRows[index - 1].group !== row.group" class="group-row">
                  <th :colspan="resolved.length + 1" scope="rowgroup">{{ row.group }}</th>
                </tr>
                <tr>
                  <th class="row-label" scope="row">{{ row.label }}</th>
                  <td v-for="entry in resolved" :key="entry.key" :class="{ 'num-cell': row.numeric }">
                    <template v-if="row.numeric && row.raw">
                      <span class="num-val" :class="{ best: statFor(row, entry).best }">{{ row.value(entry) }}</span>
                      <template v-if="resolved.length > 1">
                        <div class="stat-bar" aria-hidden="true">
                          <span
                            class="stat-bar-fill"
                            :class="{ best: statFor(row, entry).best }"
                            :style="{ width: statFor(row, entry).width + '%' }"
                          ></span>
                        </div>
                        <span
                          class="stat-delta"
                          :class="{ best: statFor(row, entry).best, same: statFor(row, entry).same }"
                          :title="statFor(row, entry).title"
                        >{{ statFor(row, entry).note }}</span>
                      </template>
                    </template>
                    <template v-else>{{ row.value(entry) }}</template>
                  </td>
                </tr>
              </template>

              <tr v-if="hasTraits">
                <th class="row-label" scope="row">敵人屬性</th>
                <td v-for="entry in resolved" :key="entry.key">
                  <div v-if="entry.traits.length" class="icon-list">
                    <span v-for="trait in entry.traits" :key="trait.icon" class="icon-tag" :title="trait.name">
                      <img :src="optImage(trait.icon)" alt="" width="24" height="24" loading="lazy" />
                      <span>{{ trait.name }}</span>
                    </span>
                  </div>
                  <span v-else class="none">—</span>
                </td>
              </tr>

              <tr v-if="hasAbilities">
                <th class="row-label" scope="row">能力 / 效果</th>
                <td v-for="entry in resolved" :key="entry.key">
                  <ul v-if="entry.abilities.length" class="ability-list">
                    <li v-for="ability in entry.abilities" :key="ability.abNo">
                      <img :src="optImage(ability.icon)" alt="" width="24" height="24" loading="lazy" />
                      <span>{{ ability.text }}</span>
                    </li>
                  </ul>
                  <span v-else class="none">—</span>
                </td>
              </tr>

              <tr v-if="hasResists">
                <th class="row-label" scope="row">抗性</th>
                <td v-for="entry in resolved" :key="entry.key">
                  <ul v-if="entry.resists.length" class="ability-list">
                    <li v-for="resist in entry.resists" :key="resist.icon + resist.text">
                      <img :src="optImage(resist.icon)" alt="" width="24" height="24" loading="lazy" />
                      <span>{{ resist.text }}</span>
                    </li>
                  </ul>
                  <span v-else class="none">—</span>
                </td>
              </tr>

              <tr v-if="hasImmunes">
                <th class="row-label" scope="row">無效</th>
                <td v-for="entry in resolved" :key="entry.key">
                  <ul v-if="entry.immunes.length" class="ability-list">
                    <li v-for="immune in entry.immunes" :key="immune.icon">
                      <img :src="optImage(immune.icon)" alt="" width="24" height="24" loading="lazy" />
                      <span>{{ immune.text }}</span>
                    </li>
                  </ul>
                  <span v-else class="none">—</span>
                </td>
              </tr>

              <tr v-if="hasTalents">
                <th class="row-label" scope="row">本能</th>
                <td v-for="entry in resolved" :key="entry.key">
                  <ul v-if="entry.talents.length" class="ability-list talent-list">
                    <li v-for="talent in entry.talents" :key="talent.icon + talent.name" :class="{ super: talent.super }">
                      <img :src="optImage(talent.icon)" alt="" width="24" height="24" loading="lazy" />
                      <span>
                        {{ talent.name }}
                        <span v-if="talent.super" class="super-mark">超本能</span>
                      </span>
                    </li>
                  </ul>
                  <span v-else class="none">—</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </template>
  </div>
</template>

<style scoped>
.compare-page {
  padding-bottom: 3.5rem;
}

.compare-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.75rem 1rem;
}

.compare-head p {
  max-width: 48em;
}

.head-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem;
}

.back-link {
  font-size: 0.88rem;
  white-space: nowrap;
}

.add-panel {
  padding: 0.85rem 0.95rem;
  margin-bottom: 0.9rem;
}

.add-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem 0.9rem;
}

.add-search {
  flex: 1 1 280px;
  min-width: 200px;
}

.input-ico {
  width: 15px;
  height: 15px;
  fill: var(--text-dim);
}

.add-results-wrap {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  margin-top: 0.55rem;
  padding-top: 0.45rem;
  border-top: 1px solid var(--border);
  max-height: 19rem;
  overflow-y: auto;
}

.add-result {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  width: 100%;
  padding: 0.35rem 0.45rem;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--text);
  text-align: left;
  cursor: pointer;
}

.add-result:hover {
  background: var(--accent-soft);
}

.add-result img {
  width: 52px;
  height: 40px;
  object-fit: contain;
  flex-shrink: 0;
}

.add-name {
  font-weight: 600;
}

.add-meta {
  margin-left: auto;
  font-size: 0.78rem;
  color: var(--text-dim);
  white-space: nowrap;
}

.add-empty {
  margin: 0.35rem 0.4rem;
  font-size: 0.86rem;
}

.add-notice {
  margin: 0.45rem 0 0;
  font-size: 0.84rem;
  color: var(--warn);
}

.compare-empty {
  padding: 2.6rem 1rem;
}

.empty-emoji {
  font-size: 2rem;
  margin-bottom: 0.25rem;
}

.empty-title {
  margin: 0 0 0.35rem;
  font-weight: 700;
  color: var(--text);
}

.compare-tip {
  margin: 0 0 0.5rem;
}

.compare-legend {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin: -0.15rem 0 0.6rem;
  font-size: 0.78rem;
  line-height: 1.35;
}

.legend-swatch {
  position: relative;
  display: inline-block;
  width: 28px;
  height: 6px;
  border-radius: 999px;
  background: var(--accent-soft);
  overflow: hidden;
  flex-shrink: 0;
}

.legend-swatch::after {
  content: '';
  position: absolute;
  inset: 0;
  width: 70%;
  border-radius: inherit;
  background: var(--accent);
  opacity: 0.85;
}

.compare-wrap {
  overflow-x: auto;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface);
  box-shadow: var(--shadow-sm);
}

.compare-table {
  width: 100%;
  min-width: calc(86px + var(--cols, 2) * 128px);
  border-collapse: separate;
  border-spacing: 0;
  font-size: 0.9rem;
}

.compare-table th,
.compare-table td {
  padding: 0.55rem 0.65rem;
  text-align: center;
  vertical-align: top;
  border-right: 1px solid var(--border);
  border-bottom: 1px solid var(--border);
  background: var(--surface);
}

.compare-table th:last-child,
.compare-table td:last-child {
  border-right: 0;
}

.compare-table tbody tr:last-child th,
.compare-table tbody tr:last-child td {
  border-bottom: 0;
}

.compare-table thead th {
  background: var(--surface-2);
  border-bottom: 1px solid var(--border-strong);
}

.compare-table .row-label {
  position: sticky;
  left: 0;
  z-index: 1;
  width: 100px;
  min-width: 100px;
  max-width: 100px;
  text-align: left;
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--text-dim);
  background: var(--surface-2);
  white-space: nowrap;
}

.compare-table thead .row-label.corner {
  z-index: 3;
  vertical-align: middle;
}

.compare-table .cat-head {
  position: relative;
  min-width: 132px;
  padding-top: 0.45rem;
  padding-bottom: 0.65rem;
}

.compare-table .cat-remove {
  position: absolute;
  top: 0.15rem;
  right: 0.15rem;
  font-size: 0.72rem;
  color: var(--text-dim);
}

.cat-thumb-link {
  display: block;
  width: fit-content;
  margin: 0 auto 0.25rem;
}

.cat-thumb-link img {
  display: block;
  width: 104px;
  height: 79px;
  object-fit: contain;
}

.cat-name {
  font-weight: 700;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.cat-sub {
  margin-top: 0.15rem;
  font-size: 0.74rem;
  color: var(--text-dim);
}

.level-control {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  margin-top: 0.35rem;
  font-size: 0.76rem;
  color: var(--text-dim);
}

.level-input {
  width: 58px;
  padding: 0.16rem 0.28rem;
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  background: var(--surface);
  color: var(--text);
  text-align: center;
  font: inherit;
  font-size: 0.8rem;
}

.compare-table .group-row th {
  padding: 0.38rem 0.65rem;
  text-align: left;
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: var(--accent-strong);
  background: var(--surface-2);
  white-space: normal;
}

.compare-table td.num-cell {
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.num-val {
  display: block;
  font-weight: 500;
}

.num-val.best {
  color: var(--accent-strong);
  font-weight: 700;
}

.stat-bar {
  height: 5px;
  margin: 0.28rem 0 0.16rem;
  border-radius: 999px;
  background: var(--accent-soft);
  overflow: hidden;
}

.stat-bar-fill {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--accent);
  opacity: 0.32;
  transition: width 0.18s ease;
}

.stat-bar-fill.best {
  opacity: 1;
}

.stat-delta {
  display: block;
  font-size: 0.68rem;
  line-height: 1.25;
  color: var(--text-dim);
  white-space: nowrap;
}

.stat-delta.best {
  color: var(--accent-strong);
  font-weight: 600;
}

.stat-delta.same {
  font-weight: 400;
}

.compare-table td {
  overflow-wrap: anywhere;
}

.icon-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  text-align: left;
}

.icon-tag {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.78rem;
  line-height: 1.3;
}

.icon-tag img,
.ability-list img {
  width: 24px;
  height: 24px;
  border-radius: 4px;
  object-fit: contain;
  flex-shrink: 0;
}

.ability-list {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  margin: 0;
  padding: 0;
  list-style: none;
  text-align: left;
}

.ability-list li {
  display: flex;
  align-items: flex-start;
  gap: 0.3rem;
  line-height: 1.35;
}

.talent-list li.super {
  color: var(--danger);
  font-weight: 600;
}

.super-mark {
  display: inline-block;
  margin-left: 0.2rem;
  padding: 0 0.25rem;
  border: 1px solid currentColor;
  border-radius: 4px;
  font-size: 0.66rem;
  line-height: 1.25;
  vertical-align: 0.05em;
}

.none {
  color: var(--text-dim);
}

@media (max-width: 640px) {
  .compare-table {
    font-size: 0.8rem;
  }

  .compare-table th,
  .compare-table td {
    padding: 0.42rem 0.4rem;
  }

  .compare-table .row-label {
    width: 86px;
    min-width: 86px;
    max-width: 86px;
    font-size: 0.76rem;
    white-space: normal;
  }

  .compare-table .cat-head {
    min-width: 128px;
  }

  .cat-thumb-link img {
    width: 86px;
    height: 65px;
  }

  .cat-name {
    font-size: 0.86rem;
  }

  .icon-tag {
    font-size: 0.72rem;
  }

  .icon-tag img,
  .ability-list img {
    width: 20px;
    height: 20px;
  }

  .ability-list {
    font-size: 0.74rem;
  }

  .add-meta {
    display: none;
  }

  .stat-bar {
    height: 4px;
    margin-top: 0.24rem;
  }

  .stat-delta {
    font-size: 0.64rem;
  }
}
</style>