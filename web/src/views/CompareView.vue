<script setup lang="ts">
import { computed, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { isSummonSpirit, searchCatList } from '@/lib/catSearch'
import type { Cat, CatForm } from '@/domain/generated/unit.mjs'
import {
  abilityList,
  buildValueRows,
  computeAbilityBoost,
  computeStatMap,
  immuneList,
  resistList,
  talentList,
  traitList,
  type ResolvedEntry,
  type StatCell,
  type ValueRow,
} from '@/lib/compareMetrics'
import { useCatalogStore } from '@/stores/catalog'
import { MAX_COMPARE, useCompareStore, type CompareEntry } from '@/stores/compare'
import { usePrefsStore } from '@/stores/prefs'
import { optImage } from '@/lib/images'
import { NAlert, NButton, NSelect, NSpin } from '@/ui'
import type { SelectOption } from '@/ui'
import CatSearchInput from '@/components/CatSearchInput.vue'
import CatFilterIcon from '@/components/CatFilterIcon.vue'
import SimilarCatsDialog from '@/components/SimilarCatsDialog.vue'

const ADD_FORM_OPTIONS: SelectOption[] = [
  { label: '最高型態', value: 5 },
  { label: '第一型態', value: 1 },
  { label: '第二型態', value: 2 },
  { label: '第三型態', value: 3 },
  { label: '第四型態', value: 4 },
]

const catalog = useCatalogStore()
const compare = useCompareStore()
const prefs = usePrefsStore()
const route = useRoute()
const router = useRouter()

const loading = ref(true)
const loadError = ref('')
const allCats = shallowRef<Cat[] | null>(null)
const query = ref('')
const addForm = ref(5)
const addNotice = ref('')
const similarTarget = ref<ResolvedEntry | null>(null)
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
  const map = new Map<number, Cat>()
  for (const cat of allCats.value ?? []) map.set(cat.id, cat)
  return map
})

function defaultLevel(cat: Cat | null | undefined): number {
  const max = Number(cat?.maxLevel) || 60
  return Math.min(60, Math.max(1, max))
}

function formLabel(index: number): string {
  const names = ['一', '二', '三', '四', '五', '六']
  return `第${names[index] ?? index + 1}型態`
}

function displayName(cat: Cat | null | undefined): string {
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
  if (!query.value.trim() || !allCats.value) return []
  return searchCatList(allCats.value, query.value)
})

function showAddNotice(message: string) {
  addNotice.value = message
}

function addCat(cat: Cat) {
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
    let form: CatForm
    try {
      form = rawForm.clone() as CatForm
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
      abilityBoost: computeAbilityBoost(form),
    })
  }
  return out
})

const hasTraits = computed(() => resolved.value.some(entry => entry.traits.length > 0))
const hasAbilities = computed(() => resolved.value.some(entry => entry.abilities.length > 0))
const hasResists = computed(() => resolved.value.some(entry => entry.resists.length > 0))
const hasImmunes = computed(() => resolved.value.some(entry => entry.immunes.length > 0))
const hasTalents = computed(() => resolved.value.some(entry => entry.talents.length > 0))
const hasAbilityBoosts = computed(() =>
  resolved.value.some(entry =>
    Boolean(entry.abilityBoost?.hpAbilities.length || entry.abilityBoost?.atkAbilities.length),
  ),
)

const valueRows = computed<ValueRow[]>(() => {
  void prefs.version
  return buildValueRows(prefs.unit)
})

const statMap = computed(() => computeStatMap(resolved.value, valueRows.value))

const EMPTY_STAT: StatCell = { best: false, same: false, width: 100, note: '', title: '' }

function statFor(row: ValueRow, entry: ResolvedEntry): StatCell {
  return statMap.value.get(`${row.group}|${row.label}`)?.get(entry.key) ?? EMPTY_STAT
}

function rowHasBoost(row: ValueRow): boolean {
  if (!row.tagAbilities) return false
  return resolved.value.some(entry => row.tagAbilities!(entry).length > 0)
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
        <p class="muted">最多並排比較 4 隻貓咪，調整等級即時更新。</p>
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
          <CatSearchInput
            v-model="query"
            class="add-search"
            placeholder="搜尋貓咪名稱或 ID，例如：巴哈姆特 / 77"
            aria-label="搜尋要加入比較的貓咪"
            @enter="addFirst"
          />
          <label class="field-inline">
            <span>加入型態</span>
            <NSelect v-model:value="addForm" size="small" :options="ADD_FORM_OPTIONS" style="width: 122px" />
          </label>
        </div>

        <div v-if="query.trim()" class="add-results-wrap">
          <p v-if="addResults.length" class="muted add-count">共 {{ addResults.length }} 筆符合，全部列出（可上下捲動）</p>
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
            <span class="add-meta">
              #{{ cat.id }} · {{ isSummonSpirit(cat) ? '召喚精靈' : `${cat.forms.length} 種型態` }}
            </span>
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
        <div class="compare-meta">
          <span class="compare-tip muted small">已加入 {{ resolved.length }}/{{ MAX_COMPARE }} 隻</span>
          <details v-if="resolved.length > 1" class="compare-help">
            <summary>數值說明</summary>
            <div class="compare-help-body muted small">
              <p class="compare-legend">
                <span class="legend-swatch" aria-hidden="true"></span>
                <span>長條越長＝越接近同列最佳；粗體數值與皇冠為該列最佳，下方小字是與最佳的實際差距。</span>
              </p>
              <p v-if="hasAbilityBoosts" class="compare-legend ability-note">
                <span>HP／攻擊力／DPS 已計入能力加成：敵方屬性符合目標屬性時，套用善攻／大傷／耐打、超獸／超賢者等對屬能力，以及增攻、暴擊、波動／烈波／爆波、渾身、攻擊無效、降攻等效果；增攻以觸發後計算，DPS 按期望值計。主值取最高組合；下方「基本」為原始數值，逐列為各能力與組合的加成值（含主值組合及攻擊力／DPS，與舊站算法一致）；數值下方的圖示為生效能力（滑過可看名稱，點擊可篩選擁有該能力的貓咪）。</span>
              </p>
            </div>
          </details>
        </div>

        <div class="compare-wrap">
          <table class="compare-table" :style="{ '--cols': resolved.length }">
            <thead>
              <tr>
                <th class="row-label corner" scope="col">項目</th>
                <th v-for="entry in resolved" :key="entry.key" class="cat-head" scope="col">
                  <NButton
                    quaternary
                    size="tiny"
                    class="cat-similar"
                    :aria-label="`找與 ${entry.form.name || entry.form.jpName} 相似的貓咪`"
                    :title="`找與 ${entry.form.name || entry.form.jpName} 相似的貓咪`"
                    @click="similarTarget = entry"
                  >
                    相似
                  </NButton>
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
                  <a :href="`/unit?id=${entry.cat.id}`" class="cat-thumb-link">
                    <img
                      :src="optImage(entry.form.icon)"
                      :alt="entry.form.name || entry.form.jpName || ''"
                      width="104"
                      height="79"
                      loading="lazy"
                    />
                  </a>
                  <div class="cat-name">{{ entry.form.name || entry.form.jpName }}</div>
                  <div class="cat-sub">#{{ entry.cat.id }}</div>
                  <div v-if="entry.traits.length" class="cat-traits" aria-label="攻擊對象">
                    <CatFilterIcon
                      v-for="trait in entry.traits"
                      :key="trait.icon"
                      :icon="trait.icon"
                      :label="trait.name"
                    >
                      <img
                        class="cat-trait-icon"
                        :src="optImage(trait.icon)"
                        :alt="trait.name || ''"
                        :title="`攻擊對象：${trait.name || ''}`"
                        width="18"
                        height="18"
                        loading="lazy"
                      />
                    </CatFilterIcon>
                  </div>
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
                  <td
                    v-for="entry in resolved"
                    :key="entry.key"
                    :class="{ 'num-cell': row.numeric, 'has-boost-row': row.numeric && rowHasBoost(row) }"
                  >
                    <template v-if="row.numeric && row.raw">
                      <span class="num-val" :class="{ best: statFor(row, entry).best }">{{ row.value(entry) }}</span>
                      <span v-if="rowHasBoost(row)" class="boost-tags">
                        <template v-if="row.tagAbilities">
                          <CatFilterIcon
                            v-for="ability in row.tagAbilities(entry)"
                            :key="ability.abNo"
                            :icon="`/img/i/a/${ability.abNo}.png`"
                            :label="ability.name"
                          >
                            <img
                              class="boost-icon"
                              :src="optImage(`/img/i/a/${ability.abNo}.png`)"
                              :alt="ability.name"
                              :title="ability.name"
                              width="24"
                              height="24"
                            />
                          </CatFilterIcon>
                        </template>
                      </span>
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
                        >
                          <span v-if="statFor(row, entry).best" class="best-mark">
                            <svg class="best-crown" viewBox="0 0 16 16" aria-hidden="true">
                              <path d="M2.1 4.5 5.2 7.2 8 3l2.8 4.2 3.1-2.7-.9 7.2H3L2.1 4.5Z" fill="currentColor" />
                              <rect x="3.1" y="12.2" width="9.8" height="1.5" rx=".4" fill="currentColor" />
                            </svg>
                            {{ statFor(row, entry).note }}
                          </span>
                          <template v-else>{{ statFor(row, entry).note }}</template>
                        </span>
                      </template>
                      <span v-if="row.sub && row.sub(entry)" class="base-sub">{{ row.sub(entry) }}</span>
                      <div v-if="row.breakdown && row.breakdown(entry).length" class="breakdown-lines">
                        <div v-for="line in row.breakdown(entry)" :key="line.key" class="breakdown-line">
                          <span class="breakdown-label">{{ line.label }}</span>
                          <span class="breakdown-val">{{ line.text }}</span>
                        </div>
                      </div>
                    </template>
                    <template v-else>{{ row.value(entry) }}</template>
                  </td>
                </tr>
              </template>

              <tr v-if="hasTraits">
                <th class="row-label" scope="row">敵人屬性</th>
                <td v-for="entry in resolved" :key="entry.key">
                  <div v-if="entry.traits.length" class="icon-list">
                    <CatFilterIcon
                      v-for="trait in entry.traits"
                      :key="trait.icon"
                      class="icon-tag"
                      :icon="trait.icon"
                      :label="trait.name"
                    >
                      <img :src="optImage(trait.icon)" alt="" width="24" height="24" loading="lazy" />
                      <span>{{ trait.name }}</span>
                    </CatFilterIcon>
                  </div>
                  <span v-else class="none">—</span>
                </td>
              </tr>

              <tr v-if="hasAbilities">
                <th class="row-label" scope="row">能力 / 效果</th>
                <td v-for="entry in resolved" :key="entry.key">
                  <ul v-if="entry.abilities.length" class="ability-list">
                    <li v-for="ability in entry.abilities" :key="ability.abNo">
                      <CatFilterIcon :icon="ability.icon" :label="ability.text">
                        <img :src="optImage(ability.icon)" alt="" width="24" height="24" loading="lazy" />
                      </CatFilterIcon>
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
                      <CatFilterIcon :icon="resist.icon" :label="resist.text">
                        <img :src="optImage(resist.icon)" alt="" width="24" height="24" loading="lazy" />
                      </CatFilterIcon>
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
                      <CatFilterIcon :icon="immune.icon" :label="immune.text">
                        <img :src="optImage(immune.icon)" alt="" width="24" height="24" loading="lazy" />
                      </CatFilterIcon>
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

      <SimilarCatsDialog
        :show="similarTarget !== null"
        :cat-id="similarTarget?.cat.id ?? 0"
        :form-index="similarTarget?.formIndex ?? 0"
        @update:show="(v: boolean) => { if (!v) similarTarget = null }"
      />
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

.add-count {
  margin: 0 0 0.15rem;
  padding: 0 0.45rem;
  font-size: 0.78rem;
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

.compare-meta {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0.25rem 0.75rem;
  margin: 0 0 0.6rem;
}

.compare-tip {
  margin: 0;
}

.compare-help {
  font-size: 0.8rem;
}

.compare-help summary {
  cursor: pointer;
  color: var(--accent);
  user-select: none;
}

.compare-help-body {
  margin-top: 0.45rem;
  padding: 0.55rem 0.7rem;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface);
}

.compare-legend {
  display: flex;
  align-items: flex-start;
  gap: 0.4rem;
  margin: 0 0 0.4rem;
  font-size: 0.78rem;
  line-height: 1.45;
}

.compare-legend:last-child {
  margin-bottom: 0;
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
  margin-top: 0.32rem;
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
  table-layout: fixed;
  min-width: calc(100px + var(--cols, 2) * 132px);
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

.compare-table .cat-similar {
  position: absolute;
  top: 0.15rem;
  left: 0.15rem;
  font-size: 0.72rem;
  color: var(--accent-strong);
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

.cat-traits {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.18rem;
  margin-top: 0.24rem;
}

.cat-trait-icon {
  width: 18px;
  height: 18px;
  object-fit: contain;
  flex-shrink: 0;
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

.best-mark {
  display: inline-flex;
  align-items: center;
  gap: 0.2em;
}

.best-crown {
  width: 0.82rem;
  height: 0.82rem;
  flex-shrink: 0;
}

.ability-note {
  margin-top: -0.25rem;
  align-items: flex-start;
}

.boost-tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 0.16rem;
  height: 24px;
  margin-top: 0.12rem;
}

.boost-icon {
  width: 24px;
  height: 24px;
  object-fit: contain;
  flex-shrink: 0;
}

.base-sub {
  display: block;
  margin-top: 0.12rem;
  font-size: 0.64rem;
  line-height: 1.25;
  color: var(--text-dim);
  white-space: nowrap;
}

.breakdown-lines {
  display: flex;
  flex-direction: column;
  gap: 0.06rem;
  margin-top: 0.14rem;
  padding-top: 0.14rem;
  border-top: 1px dashed var(--border);
}

.breakdown-line {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0 0.28em;
  font-size: 0.6rem;
  line-height: 1.25;
}

.breakdown-label {
  color: var(--text-dim);
}

.breakdown-val {
  color: var(--text);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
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
    min-width: calc(76px + var(--cols, 2) * 118px);
    font-size: 0.78rem;
  }

  .compare-table th,
  .compare-table td {
    padding: 0.38rem 0.3rem;
  }

  .compare-table .row-label {
    width: 76px;
    min-width: 76px;
    max-width: 76px;
    padding-left: 0.32rem;
    padding-right: 0.25rem;
    font-size: 0.74rem;
    white-space: normal;
  }

  .compare-table .cat-head {
    min-width: 118px;
    padding-top: 1.15rem;
  }

  .cat-remove {
    top: 0.05rem;
    right: 0.08rem;
    font-size: 0.68rem;
  }

  .cat-similar {
    top: 0.05rem;
    left: 0.08rem;
    font-size: 0.68rem;
  }

  .cat-thumb-link img {
    width: 68px;
    height: 52px;
  }

  .cat-name {
    font-size: 0.84rem;
  }

  .cat-traits {
    gap: 0.14rem;
    margin-top: 0.18rem;
  }

  .cat-trait-icon {
    width: 16px;
    height: 16px;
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
    margin-top: 0.2rem;
  }

  .stat-delta {
    font-size: 0.64rem;
  }

  .best-crown {
    width: 0.76rem;
    height: 0.76rem;
  }

  .boost-tags {
    height: 22px;
    gap: 0.12rem;
    margin-top: 0.08rem;
  }

  .boost-icon {
    width: 22px;
    height: 22px;
  }

  .base-sub {
    margin-top: 0.08rem;
    font-size: 0.6rem;
  }

  .breakdown-lines {
    margin-top: 0.1rem;
    padding-top: 0.1rem;
  }

  .breakdown-line {
    font-size: 0.56rem;
  }
}
</style>