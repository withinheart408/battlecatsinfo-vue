<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { NAlert, NEmpty, NInput, NSelect } from '@/ui'
import type { SelectOption } from '@/ui'
import { translatorStores } from '@/domain/generated/common.mjs'
import { TextSearcher } from '@/domain/generated/search.mjs'
import { useCatalogStore } from '@/stores/catalog'
import type { TranslationRow } from '@/types'

type LangKey = 'tw' | 'jp' | 'en' | 'kr'

const STORE_LABELS: Record<string, string> = {
  tstage: '關卡',
  tcat: '貓咪',
  tenemy: '敵人',
  tterm: '名詞',
  tcombo: '聯組',
  tmedal: '獎章',
  titem: '獎勵',
}

const SCOPES: SelectOption[] = [
  { value: 'all', label: '全部' },
  ...translatorStores.map((s: string) => ({ value: s, label: `${STORE_LABELS[s] ?? s}（${s}）` })),
]

const LANGS: SelectOption[] = [
  { value: 'tw', label: '繁體中文' },
  { value: 'jp', label: '日本語' },
  { value: 'en', label: 'English' },
  { value: 'kr', label: '한국어' },
]

const catalog = useCatalogStore()
const route = useRoute()
const router = useRouter()

const query = ref('')
const target = ref('all')
const inputLang = ref<LangKey>('tw')

const groups = ref<{ store: string; rows: TranslationRow[] }[]>([])
const searching = ref(false)
const loadError = ref('')
const searched = ref(false)
const totalFound = ref(0)

let searchSeq = 0

function splitCell(value: unknown): string[] {
  return String(value ?? '').split('|')
}

function cellLines(store: string, row: TranslationRow, lang: LangKey): string[] {
  if (store === 'tcat' || store === 'tmedal') return splitCell(row[lang])
  return [String(row[lang] ?? '')]
}

async function run() {
  const seq = ++searchSeq
  const v = query.value.trim()
  const lang = inputLang.value
  const names: string[] = v
    ? (target.value === 'all' ? [...translatorStores] : [target.value])
    : (target.value === 'all' ? ['tterm'] : [target.value])

  searching.value = true
  loadError.value = ''
  try {
    const searcher = v ? (new TextSearcher(v, { fields: [lang] }) as any) : null
    const next: { store: string; rows: TranslationRow[] }[] = []
    let total = 0
    for (const name of names) {
      const data = await catalog.ensureTranslations(name)
      if (seq !== searchSeq) return
      const rows = searcher ? data.filter(row => searcher.search(row)) : data
      total += rows.length
      if (rows.length) next.push({ store: name, rows })
    }
    groups.value = next
    totalFound.value = total
    searched.value = true
  } catch (ex) {
    if (seq === searchSeq) loadError.value = (ex as Error).message ?? String(ex)
  } finally {
    if (seq === searchSeq) searching.value = false
  }
  if (seq === searchSeq) syncUrl(v)
}

function syncUrl(v: string) {
  const q: Record<string, string> = {}
  if (v) q.q = v
  if (inputLang.value !== 'tw') q.input = inputLang.value
  if (target.value !== 'all') q.target = target.value
  if (JSON.stringify(q) !== JSON.stringify(route.query)) {
    void router.replace({ path: route.path, query: q, hash: route.hash })
  }
}

function firstParam(v: unknown): string {
  if (Array.isArray(v)) return v[0] ?? ''
  return typeof v === 'string' ? v : ''
}

function initFromRoute() {
  const rq = route.query
  const t = firstParam(rq.target)
  if (t && SCOPES.some(s => s.value === t)) target.value = t
  const l = firstParam(rq.input)
  if (LANGS.some(x => x.value === l)) inputLang.value = l as LangKey
  query.value = firstParam(rq.q)
}

watch([query, target, inputLang], () => {
  void run()
})

onMounted(() => {
  initFromRoute()
  void run()
})
</script>

<template>
  <div class="container translator-page">
    <header class="page-head">
      <h1>遊戲用語對照</h1>
      <p class="muted">查詢貓咪、敵人、關卡、名詞、聯組、獎章與獎勵的中日英韓翻譯；輸入即時搜尋。</p>
    </header>

    <section class="panel controls">
      <NInput
        v-model:value="query"
        size="large"
        clearable
        placeholder="輸入要查詢的文字（留空會顯示範圍內全部內容）"
        aria-label="查詢文字"
      />
      <div class="select-row">
        <div class="field-inline">
          <span>查詢範圍</span>
          <NSelect
            :value="target"
            :options="SCOPES"
            style="min-width: 170px"
            @update:value="(v: string) => (target = v)"
          />
        </div>
        <div class="field-inline">
          <span>輸入語言</span>
          <NSelect
            :value="inputLang"
            :options="LANGS"
            style="min-width: 130px"
            @update:value="(v: string) => (inputLang = v as LangKey)"
          />
        </div>
        <span v-if="searching" class="muted small">搜尋中…</span>
        <span v-else-if="searched && query.trim()" class="result-count">共 {{ totalFound }} 筆結果</span>
      </div>
    </section>

    <NAlert v-if="loadError" type="error" :title="'載入翻譯資料失敗：' + loadError" class="state-alert" />

    <template v-else>
      <NAlert v-if="!query.trim()" type="info" :show-icon="false" class="notice-box">
        <template v-if="target === 'all'">
          無輸入內容，正在顯示所選範圍的全部內容（未選範圍時預設顯示「名詞」）
        </template>
        <template v-else>無輸入內容，正在顯示「{{ STORE_LABELS[target] ?? target }}」的全部內容</template>
      </NAlert>

      <div v-if="searched && groups.length === 0 && !searching" class="panel empty-box">
        <NEmpty description="無匹配結果" />
      </div>

      <div v-for="g in groups" :key="g.store" class="translation-group">
        <h2 v-if="target === 'all'" class="group-title">
          {{ STORE_LABELS[g.store] ?? g.store }}
          <span class="muted small">（{{ g.rows.length }}）</span>
        </h2>
        <div class="table-wrap panel">
          <table class="data-table">
            <thead>
              <tr>
                <th>繁體中文</th>
                <th>日本語</th>
                <th>English</th>
                <th>한국어</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, i) in g.rows" :key="i">
                <td v-for="lang in (['tw', 'jp', 'en', 'kr'] as LangKey[])" :key="lang" class="tr-cell">
                  <template v-for="(line, j) in cellLines(g.store, row, lang)" :key="j">
                    {{ line }}<br v-if="j < cellLines(g.store, row, lang).length - 1" />
                  </template>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.select-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem 1rem;
  align-items: center;
}

.result-count {
  font-size: 0.86rem;
  color: var(--text-dim);
}

.notice-box {
  margin-bottom: 0.9rem;
}

.translation-group {
  margin-bottom: 1.1rem;
}

.group-title {
  font-size: 1rem;
  margin: 1rem 0 0.5rem;
}

.tr-cell {
  vertical-align: top;
  line-height: 1.55;
}
</style>