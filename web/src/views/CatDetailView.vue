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
import {
  loadCat,
  units_scheme,
  type Cat,
} from '@/domain/generated/unit.mjs'
import { useCatalogStore } from '@/stores/catalog'
import { usePrefsStore } from '@/stores/prefs'
import { legacyUrl } from '@/lib/legacy'
import { optImage } from '@/lib/images'
import {
  CHINESE_NUMBERS,
  ENV_OPTIONS,
  ORB_EFFECT_OPTIONS,
  ORB_GRADE_OPTIONS,
  ORB_TRAIT_OPTIONS,
  applyEnvRows,
  applyOrbRows,
  applyTreasuresToEnv,
  buildCatCombos,
  buildCatVersion,
  buildChartSeries,
  buildObtainRows,
  buildTalentCostTable,
  buildTalentInfos,
  buildXpTable,
  catDisplayName,
  catHasSuperTalents,
  computeTalentTotals,
  formatEvolutionMaterials,
  formDisplayName,
  orbSpriteStyle,
  resetEnvOrbs,
  resetEnvOthers,
  type ChartSeries,
  type OrbRowState,
} from '@/lib/catDetail'
import type { FormattedCombo } from '@/types'
import type { MapData } from '@/lib/stage'
import FormDetailTable from '@/components/detail/FormDetailTable.vue'
import FormSimpleTable from '@/components/detail/FormSimpleTable.vue'
import StatChart from '@/components/detail/StatChart.vue'

const route = useRoute()
const router = useRouter()
const catalog = useCatalogStore()
const prefs = usePrefsStore()

const cat = shallowRef<Cat | null>(null)
const loading = ref(true)
const error = ref('')
const combos = shallowRef<Record<string, FormattedCombo[]> | null>(null)
const maps = shallowRef<Map<number, MapData> | null>(null)

const envRows = ref<{ option: number; variant: number }[]>([])
const orbRows = ref<OrbRowState[]>([])
const enableKaijin = ref(false)
const localVersion = ref(0)
const talentLevels = ref<number[]>([])
const superTalentLevels = ref<number[]>([])

const modal = ref<'xp' | 'chart' | 'imgcut' | null>(null)
const chartType = ref<0 | 1 | 2 | 3>(0)
const chartFormIndex = ref(0)
const imgcutForm = ref(0)
const notice = ref('')
let noticeTimer: ReturnType<typeof setTimeout> | undefined

const catId = computed<number | null>(() => {
  const raw = route.query.id
  const value = Number(Array.isArray(raw) ? raw[0] : raw)
  return Number.isInteger(value) && value >= 0 ? value : null
})

const layout = computed(() => (prefs.layout === 2 ? 2 : 1))
const version = computed(() => localVersion.value + prefs.version)

function bumpLocal() {
  localVersion.value++
}

function flash(text: string) {
  notice.value = text
  if (noticeTimer) clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => {
    notice.value = ''
  }, 2400)
}

onBeforeUnmount(() => {
  if (noticeTimer) clearTimeout(noticeTimer)
})

let loadToken = 0
async function load() {
  const id = catId.value
  const token = ++loadToken
  if (id === null) {
    cat.value = null
    loading.value = false
    error.value = '網址缺少有效的貓咪編號。'
    return
  }
  loading.value = true
  error.value = ''
  try {
    await catalog.ensureCats()
    const [loaded, comboData, mv] = await Promise.all([
      loadCat(id),
      catalog.ensureCombos().catch(() => null),
      catalog.ensureMapsAndStages().catch(() => null),
    ])
    if (token !== loadToken) return
    cat.value = loaded
    combos.value = comboData
    maps.value = mv ? catalog.activeMaps : null
    resetInteractive(loaded)
    document.title = `${catDisplayName(loaded).primary.replaceAll(' → ', ' ')} - 貓咪資訊`
  } catch (e) {
    if (token !== loadToken) return
    cat.value = null
    error.value = e instanceof Error ? e.message : '載入失敗'
  } finally {
    if (token === loadToken) loading.value = false
  }
}

function resetInteractive(loaded: Cat) {
  applyTreasuresToEnv(prefs.treasures)
  resetEnvOrbs()
  resetEnvOthers()
  envRows.value = []
  enableKaijin.value = false
  orbRows.value = Array.from({ length: Number(loaded.orbs) || 0 }, () => ({
    trait: 0,
    effect: 0,
    grade: 0,
  }))
  if (loaded.talents && loaded.forms[2]) {
    talentLevels.value = [...buildTalentCostTable(loaded.forms[2], false).maxLvs]
    superTalentLevels.value = catHasSuperTalents(loaded)
      ? [...buildTalentCostTable(loaded.forms[2], true).maxLvs]
      : []
  } else {
    talentLevels.value = []
    superTalentLevels.value = []
  }
  imgcutForm.value = 0
  chartFormIndex.value = 0
  bumpLocal()
}

watch(catId, load, { immediate: true })

watch(
  () => prefs.version,
  () => {
    if (!cat.value) return
    applyTreasuresToEnv(prefs.treasures)
    bumpLocal()
  },
)

watch(
  envRows,
  (rows) => {
    if (!cat.value) return
    enableKaijin.value = applyEnvRows(rows.map(r => ({ ...r })))
    bumpLocal()
  },
  { deep: true },
)

watch(
  orbRows,
  (rows) => {
    if (!cat.value) return
    applyOrbRows(rows.map(r => ({ ...r })))
    bumpLocal()
  },
  { deep: true },
)

const names = computed(() => (cat.value ? catDisplayName(cat.value) : null))
const rarityName = computed(() =>
  cat.value ? String(units_scheme.rarities[cat.value.rarity as number] ?? '') : '',
)
const versionLabel = computed(() => (cat.value ? buildCatVersion(cat.value) : null))
const isStarred = computed(() =>
  Boolean(cat.value && prefs.starCats.some(c => c.id === cat.value!.id)),
)
const obtainRows = computed(() => (cat.value ? buildObtainRows(cat.value, maps.value ?? undefined) : []))
const catCombos = computed(() => (cat.value ? buildCatCombos(cat.value.id as number, combos.value) : []))

const normalTalent = computed(() => {
  if (!cat.value?.talents || !cat.value.forms[2]) return null
  const form = cat.value.forms[2]
  return {
    infos: buildTalentInfos(form, false),
    table: buildTalentCostTable(form, false),
  }
})

const superTalent = computed(() => {
  if (!cat.value || !catHasSuperTalents(cat.value) || !cat.value.forms[2]) return null
  const form = cat.value.forms[2]
  return {
    infos: buildTalentInfos(form, true),
    table: buildTalentCostTable(form, true),
  }
})

const normalTotals = computed(() =>
  normalTalent.value
    ? computeTalentTotals(normalTalent.value.table, talentLevels.value)
    : null,
)

const superTotals = computed(() =>
  superTalent.value
    ? computeTalentTotals(superTalent.value.table, superTalentLevels.value)
    : null,
)

const xpTable = computed(() => (cat.value ? buildXpTable(cat.value) : null))

const chartSeries = computed<ChartSeries | null>(() => {
  if (!cat.value || modal.value !== 'chart') return null
  const form = cat.value.forms[Math.min(chartFormIndex.value, cat.value.forms.length - 1)]
  return buildChartSeries(cat.value, form, chartType.value)
})

const menuOptions = computed<DropdownOption[]>(() => {
  const items: DropdownOption[] = [
    { label: '複製連結', key: 'copy' },
    { label: '在 BC Database 開啟', key: 'bcdb' },
    { label: '角色成長率圖表', key: 'graph-0' },
    { label: '體力變化圖表', key: 'graph-1' },
    { label: '攻擊力變化圖表', key: 'graph-2' },
    { label: 'DPS 變化圖表', key: 'graph-3' },
    { label: '經驗值表格', key: 'xp' },
    { type: 'divider' },
    { label: '圖片拆解（ImgCut）', key: 'imgcut' },
    { label: '檢視攻擊動畫', key: 'anim' },
    { label: 'DPS 距離圖表', key: 'dpsgraph' },
    { label: 'UDP 數值', key: 'udp' },
  ]
  if (cat.value?.info?.fandom) items.push({ label: 'Miraheze Wiki', key: 'wiki' })
  return items
})

function selectMenu(key: string) {
  const c = cat.value
  if (!c) return
  if (key === 'copy') {
    const url = `${window.location.origin}/unit?id=${c.id}`
    navigator.clipboard?.writeText(url).then(
      () => flash('已複製連結'),
      () => flash(url),
    )
    return
  }
  if (key === 'bcdb') {
    window.open(c.bcdbUrl, '_blank', 'noopener')
    return
  }
  if (key.startsWith('graph-')) {
    chartType.value = Number(key.slice(6)) as 0 | 1 | 2 | 3
    modal.value = 'chart'
    return
  }
  if (key === 'xp') {
    modal.value = 'xp'
    return
  }
  if (key === 'imgcut') {
    modal.value = 'imgcut'
    return
  }
  if (key === 'anim') {
    window.open(legacyUrl(`/anim.html?id=${c.id}`), '_blank', 'noopener')
  } else if (key === 'dpsgraph') {
    window.open(legacyUrl(`/dpsgraph_svg.html?unit=${c.id}`), '_blank', 'noopener')
  } else if (key === 'udp') {
    window.open(c.udpUrl, '_blank', 'noopener')
  } else if (key === 'wiki') {
    window.open(c.fandomUrl, '_blank', 'noopener')
  }
}

function addStar() {
  const c = cat.value
  if (!c || isStarred.value) return
  prefs.setStarCats([
    ...prefs.starCats,
    {
      id: c.id as number,
      name: c.forms[0].name || c.forms[0].jpName,
      icon: c.forms[0].icon as string,
    },
  ])
  flash('已加入最愛')
}

function setTalent(col: number, level: number, isSuper: boolean) {
  const current = isSuper ? superTalentLevels.value : talentLevels.value
  const next = current.slice()
  next[col] = level
  if (isSuper) superTalentLevels.value = next
  else talentLevels.value = next
}

function onSetTalent(index: number, level: number, isSuper: boolean) {
  setTalent(index, level, isSuper)
}

function envVariantOptions(option: number): string[] {
  const value = ENV_OPTIONS[option]?.[1]
  if (Array.isArray(value)) return value
  return [String(value ?? '-')]
}

function removeEnv(idx: number) {
  envRows.value.splice(idx, 1)
}

function fruitData(form: Cat['forms'][number]) {
  const c = cat.value
  if (!c || form.lvc < 2) return null
  const ultra = form.lvc === 3
  const req = (ultra ? c.info.evol4Req : c.info.evolReq) as string | undefined
  const desc = (ultra ? c.info.evol4Desc : c.info.evolDesc) as string | undefined
  if (!req && !desc) return null
  return {
    title: ultra ? '進化素材（四階）' : `進化素材（${CHINESE_NUMBERS[form.lvc]}階）`,
    materials: formatEvolutionMaterials(req),
    desc: desc ?? '',
  }
}

function formDescLines(form: Cat['forms'][number]): string[] {
  return String(form.desc ?? '').split('|').filter(Boolean)
}

function openChart(type: 0 | 1 | 2 | 3) {
  chartType.value = type
}

function formatLabel(form: Cat['forms'][number]): string {
  return `${CHINESE_NUMBERS[form.lvc]}階：${formDisplayName(form)}`
}
</script>

<template>
  <div class="cat-detail-page">
    <div v-if="loading" class="state-panel panel">載入貓咪資料中…</div>

    <NResult
      v-else-if="!cat"
      status="404"
      title="找不到貓咪"
      :description="error || '請確認網址中的貓咪編號。'"
      class="state-panel panel"
    >
      <template #footer>
        <NButton type="primary" @click="router.push('/cats')">回貓咪搜尋</NButton>
      </template>
    </NResult>

    <template v-else>
      <header class="detail-hero panel">
        <div class="hero-top">
          <div class="hero-title">
            <RouterLink to="/cats" class="back-link">← 回貓咪搜尋</RouterLink>
            <h1>
              {{ names?.primary }}
              <span class="id-badge">#{{ cat.id }}</span>
            </h1>
            <p v-if="names?.secondary" class="jp-name">{{ names.secondary }}</p>
            <div class="hero-tags">
              <NTag size="small" :bordered="false">{{ rarityName }}</NTag>
              <NTag v-if="versionLabel" size="small" type="success" :bordered="false">
                {{ versionLabel }}
              </NTag>
              <RouterLink
                v-if="cat.collab"
                :to="`/collabs/${encodeURIComponent(cat.collab[1])}`"
                class="collab-tag"
              >
                {{ cat.collab[0] }}
              </RouterLink>
            </div>
          </div>
          <div class="hero-actions">
            <NButton v-if="!isStarred" size="small" secondary @click="addStar">★ 加入最愛</NButton>
            <NTag v-else size="small" type="warning" :bordered="false">★ 已收藏</NTag>
            <NDropdown trigger="click" :options="menuOptions" @select="selectMenu">
              <NButton size="small" secondary>更多操作 ▾</NButton>
            </NDropdown>
          </div>
        </div>

        <div class="hero-icons">
          <figure v-for="form in cat.forms" :key="form.id" class="hero-icon-item">
            <img
              :src="optImage(form.icon, 160)"
              :alt="formDisplayName(form)"
              width="156"
              height="119"
              loading="lazy"
            />
            <figcaption>{{ CHINESE_NUMBERS[form.lvc] }}階</figcaption>
          </figure>
        </div>
      </header>

      <div v-if="notice" class="notice-bar" role="status">{{ notice }}</div>
      <NAlert v-if="error" type="error" :bordered="false" class="inline-alert">{{ error }}</NAlert>

      <!-- Layout 1: detailed five-level tables (legacy Bahamut layout). -->
      <template v-if="layout === 1">
        <section v-for="form in cat.forms.slice(0, 3)" :key="form.id" class="form-section">
          <div class="section-heading">
            <h2>{{ formatLabel(form) }}</h2>
            <div v-if="formDescLines(form).length" class="form-desc">
              <p v-for="(line, i) in formDescLines(form)" :key="i">{{ line }}</p>
            </div>
          </div>

          <div v-if="fruitData(form)" class="fruit-block panel">
            <div class="fruit-title">{{ fruitData(form)!.title }}</div>
            <div v-if="fruitData(form)!.desc" class="fruit-desc" v-html="fruitData(form)!.desc" />
            <div v-if="fruitData(form)!.materials.length" class="fruit-materials">
              <div v-for="(mat, i) in fruitData(form)!.materials" :key="i" class="fruit-item">
                <img :src="optImage(mat.image, 160)" width="64" height="64" alt="" loading="lazy" />
                <span>{{ mat.count }}</span>
              </div>
            </div>
          </div>

          <FormDetailTable
            :cat="cat"
            :form="form"
            :enable-kaijin="enableKaijin"
            :version="version"
          />
        </section>

        <template v-if="normalTalent">
          <section class="talent-section panel">
            <h2>本能解放</h2>
            <div class="table-scroll">
              <table class="talent-info-table">
                <thead>
                  <tr>
                    <th>{{ formDisplayName(cat.forms[2]) }}</th>
                    <th>Lv1</th>
                    <th>Lv10</th>
                    <th>最高等級</th>
                    <th>每提升一級</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(row, i) in normalTalent.infos" :key="i">
                    <template v-if="row.info">
                      <th>{{ row.name }}</th>
                      <td v-for="(value, vi) in row.info" :key="vi">{{ vi === 3 ? `+${value}` : value }}</td>
                    </template>
                    <template v-else>
                      <th>能力新增</th>
                      <td colspan="4">{{ row.name }}</td>
                    </template>
                  </tr>
                </tbody>
              </table>
            </div>

            <h3>消耗NP一覽（點擊切換等級）</h3>
            <div class="table-scroll">
              <table class="talent-cost-table">
                <thead>
                  <tr>
                    <th>等級</th>
                    <th v-for="(name, i) in normalTalent.table.names" :key="i">{{ name }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th>無</th>
                    <td
                      v-for="(_, col) in normalTalent.table.names"
                      :key="col"
                      class="clickable"
                      :class="{ selected: talentLevels[col] === 0 }"
                      @click="setTalent(col, 0, false)"
                    >0</td>
                  </tr>
                  <tr v-for="row in normalTalent.table.rows" :key="row.lv">
                    <th>Lv{{ row.lv }}</th>
                    <td
                      v-for="(cell, col) in row.cells"
                      :key="col"
                      :class="{
                        clickable: cell !== null,
                        disabled: cell === null,
                        selected: talentLevels[col] === row.lv,
                      }"
                      @click="cell !== null && setTalent(col, row.lv, false)"
                    >{{ cell === null ? '-' : cell }}</td>
                  </tr>
                  <tr v-if="normalTotals" class="total-row">
                    <th>總計</th>
                    <td v-for="(total, i) in normalTotals.totals" :key="i">{{ total }}</td>
                  </tr>
                  <tr v-if="normalTotals" class="grand-row">
                    <th :colspan="normalTalent.table.names.length + 1">
                      共 {{ normalTotals.grandTotal }}
                    </th>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section class="form-section">
            <div class="section-heading">
              <h2>三階本能完全升滿的數值表格</h2>
            </div>
            <FormDetailTable
              :cat="cat"
              :form="cat.forms[2]"
              :talent-levels="talentLevels"
              :enable-kaijin="enableKaijin"
              :version="version"
            />
          </section>
        </template>

        <template v-if="superTalent">
          <section class="talent-section panel">
            <h2>超本能解放</h2>
            <div class="table-scroll">
              <table class="talent-info-table">
                <thead>
                  <tr>
                    <th>{{ formDisplayName(cat.forms[2]) }}</th>
                    <th>Lv1</th>
                    <th>Lv10</th>
                    <th>最高等級</th>
                    <th>每提升一級</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(row, i) in superTalent.infos" :key="i">
                    <template v-if="row.info">
                      <th>超{{ row.name }}</th>
                      <td v-for="(value, vi) in row.info" :key="vi">{{ vi === 3 ? `+${value}` : value }}</td>
                    </template>
                    <template v-else>
                      <th>能力新增</th>
                      <td colspan="4">{{ row.name }}</td>
                    </template>
                  </tr>
                </tbody>
              </table>
            </div>

            <h3>消耗NP一覽（點擊切換等級）</h3>
            <div class="table-scroll">
              <table class="talent-cost-table">
                <thead>
                  <tr>
                    <th>等級</th>
                    <th v-for="(name, i) in superTalent.table.names" :key="i">{{ name }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th>無</th>
                    <td
                      v-for="(_, col) in superTalent.table.names"
                      :key="col"
                      class="clickable"
                      :class="{ selected: superTalentLevels[col] === 0 }"
                      @click="setTalent(col, 0, true)"
                    >0</td>
                  </tr>
                  <tr v-for="row in superTalent.table.rows" :key="row.lv">
                    <th>Lv{{ row.lv }}</th>
                    <td
                      v-for="(cell, col) in row.cells"
                      :key="col"
                      :class="{
                        clickable: cell !== null,
                        disabled: cell === null,
                        selected: superTalentLevels[col] === row.lv,
                      }"
                      @click="cell !== null && setTalent(col, row.lv, true)"
                    >{{ cell === null ? '-' : cell }}</td>
                  </tr>
                  <tr v-if="superTotals" class="total-row">
                    <th>總計</th>
                    <td v-for="(total, i) in superTotals.totals" :key="i">{{ total }}</td>
                  </tr>
                  <tr v-if="superTotals" class="grand-row">
                    <th :colspan="superTalent.table.names.length + 1">
                      共 {{ superTotals.grandTotal }}
                    </th>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section class="form-section">
            <div class="section-heading">
              <h2>三階超本能完全升滿的數值表格</h2>
            </div>
            <FormDetailTable
              :cat="cat"
              :form="cat.forms[2]"
              :talent-levels="talentLevels"
              :super-talent-levels="superTalentLevels"
              :enable-kaijin="enableKaijin"
              :version="version"
            />
          </section>
        </template>

        <section v-if="cat.forms[3]" class="form-section">
          <div class="section-heading">
            <h2>{{ formatLabel(cat.forms[3]) }}</h2>
            <div v-if="formDescLines(cat.forms[3]).length" class="form-desc">
              <p v-for="(line, i) in formDescLines(cat.forms[3])" :key="i">{{ line }}</p>
            </div>
          </div>
          <div v-if="fruitData(cat.forms[3])" class="fruit-block panel">
            <div class="fruit-title">{{ fruitData(cat.forms[3])!.title }}</div>
            <div v-if="fruitData(cat.forms[3])!.desc" class="fruit-desc" v-html="fruitData(cat.forms[3])!.desc" />
            <div v-if="fruitData(cat.forms[3])!.materials.length" class="fruit-materials">
              <div v-for="(mat, i) in fruitData(cat.forms[3])!.materials" :key="i" class="fruit-item">
                <img :src="optImage(mat.image, 160)" width="64" height="64" alt="" loading="lazy" />
                <span>{{ mat.count }}</span>
              </div>
            </div>
          </div>
          <FormDetailTable
            :cat="cat"
            :form="cat.forms[3]"
            :talent-levels="talentLevels"
            :super-talent-levels="talentLevels.length && superTalentLevels.length ? superTalentLevels : null"
            :enable-kaijin="enableKaijin"
            :version="version"
          />
        </section>
      </template>

      <!-- Layout 2: compact per-form cards (legacy "mochi" layout). -->
      <template v-else>
        <div v-for="form in cat.forms" :key="form.id" class="simple-form-wrap">
          <div v-if="fruitData(form)" class="fruit-block panel">
            <div class="fruit-title">{{ fruitData(form)!.title }}</div>
            <div v-if="fruitData(form)!.desc" class="fruit-desc" v-html="fruitData(form)!.desc" />
            <div v-if="fruitData(form)!.materials.length" class="fruit-materials">
              <div v-for="(mat, i) in fruitData(form)!.materials" :key="i" class="fruit-item">
                <img :src="optImage(mat.image, 160)" width="64" height="64" alt="" loading="lazy" />
                <span>{{ mat.count }}</span>
              </div>
            </div>
          </div>
          <FormSimpleTable
            :cat="cat"
            :form="form"
            :talent-levels="talentLevels"
            :super-talent-levels="superTalentLevels"
            :enable-kaijin="enableKaijin"
            :version="version"
            @set-talent="onSetTalent"
          />
        </div>
      </template>

      <!-- Environment bonuses. -->
      <section class="detail-section panel">
        <h2>其他加成</h2>
        <p class="section-note">選擇關卡或道具提供的額外加成，數值表格會即時重算。</p>
        <div v-for="(row, i) in envRows" :key="i" class="env-row">
          <select v-model.number="row.option" aria-label="加成項目" @change="row.variant = 0">
            <option v-for="(opt, oi) in ENV_OPTIONS" :key="oi" :value="oi">{{ opt[0] }}</option>
          </select>
          <select v-model.number="row.variant" aria-label="加成效果">
            <option
              v-for="(label, vi) in envVariantOptions(row.option)"
              :key="vi"
              :value="vi"
            >{{ label }}</option>
          </select>
          <NButton size="tiny" quaternary type="error" @click="removeEnv(i)">移除</NButton>
        </div>
        <NButton size="small" dashed @click="envRows.push({ option: 0, variant: 0 })">
          + 新增加成
        </NButton>
      </section>

      <!-- Orbs. -->
      <section v-if="orbRows.length" class="detail-section panel">
        <h2>本能玉（可裝置數量: {{ orbRows.length }}）</h2>
        <div v-for="(row, i) in orbRows" :key="i" class="orb-row">
          <select v-model.number="row.trait" aria-label="本能玉屬性">
            <option v-for="(label, oi) in ORB_TRAIT_OPTIONS" :key="oi" :value="oi">{{ label }}</option>
          </select>
          <select v-model.number="row.effect" aria-label="本能玉效果">
            <option v-for="(label, oi) in ORB_EFFECT_OPTIONS" :key="oi" :value="oi">{{ label }}</option>
          </select>
          <select v-model.number="row.grade" aria-label="本能玉等級">
            <option v-for="(label, oi) in ORB_GRADE_OPTIONS" :key="oi" :value="oi">{{ label }}</option>
          </select>
          <div class="orb-preview" aria-hidden="true">
            <div v-for="sheet in (['attr', 'eff', 'gradle'] as const)" :key="sheet" class="orb-layer">
              <span
                v-if="orbSpriteStyle(sheet, sheet === 'attr' ? row.trait : sheet === 'eff' ? row.effect : row.grade)"
                :style="orbSpriteStyle(sheet, sheet === 'attr' ? row.trait : sheet === 'eff' ? row.effect : row.grade)!"
              />
            </div>
          </div>
        </div>
      </section>

      <!-- Extra info. -->
      <section class="detail-section panel">
        <h2>其他資訊</h2>
        <table class="extras-table">
          <tbody>
            <tr>
              <th>稀有度</th>
              <td>{{ rarityName }}</td>
            </tr>
            <tr>
              <th>最大基本等級</th>
              <td>{{ cat.maxBaseLv }}</td>
            </tr>
            <tr>
              <th>最大加值等級</th>
              <td>+{{ cat.maxPlusLv }}</td>
            </tr>
            <tr v-if="cat.collab">
              <th>合作活動</th>
              <td>
                <RouterLink :to="`/collabs/${encodeURIComponent(cat.collab[1])}`">
                  {{ cat.collab[0] }}
                </RouterLink>
              </td>
            </tr>
            <tr v-for="(row, i) in obtainRows" :key="`${row.kind}-${i}`">
              <th>{{ row.label }}</th>
              <td>
                {{ row.text }}
                <template v-if="row.link">
                  <RouterLink v-if="row.link.href.startsWith('/')" :to="row.link.href">
                    {{ row.link.text }}
                  </RouterLink>
                  <a v-else :href="row.link.href" target="_blank" rel="noopener">
                    {{ row.link.text }}
                  </a>
                </template>
                <template v-if="row.tail">{{ row.tail }}</template>
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <!-- Combos. -->
      <section v-if="catCombos.length" class="detail-section panel">
        <h2>聯組資訊</h2>
        <div class="combo-list">
          <div v-for="(combo, i) in catCombos" :key="`${combo.name}-${i}`" class="combo-item">
            <div class="combo-text">
              <RouterLink :to="{ path: '/combos', hash: `#${combo.name}` }" class="combo-name">
                {{ combo.name }}
              </RouterLink>
              <span>{{ combo.desc }}</span>
              <span v-if="combo.requirement" class="combo-sub">{{ combo.requirement }}</span>
              <span v-if="combo.category" class="combo-sub">{{ combo.category }}</span>
            </div>
            <div class="combo-units">
              <RouterLink v-for="[uid, lvc] in combo.units" :key="`${uid}-${lvc}`" :to="`/unit?id=${uid}`">
                <img
                  :src="optImage(`/img/u/${uid}/${lvc}.png`, 160)"
                  width="78"
                  height="59"
                  alt=""
                  loading="lazy"
                />
              </RouterLink>
            </div>
          </div>
        </div>
      </section>

      <!-- Modals. -->
      <NModal
        :show="modal === 'xp'"
        preset="card"
        title="經驗值表格"
        class="detail-modal"
        @update:show="(v) => { if (!v) modal = null }"
      >
        <div v-if="xpTable" class="table-scroll">
          <table class="xp-table">
            <thead>
              <tr>
                <th v-for="(h, i) in xpTable.headers" :key="i">{{ h }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, i) in xpTable.rows" :key="i">
                <td v-for="(cell, ci) in row" :key="ci">{{ cell }}</td>
              </tr>
              <tr v-for="(row, i) in xpTable.totals" :key="`t-${i}`" class="xp-total">
                <template v-for="(cell, ci) in row" :key="ci">
                  <th v-if="ci % 2 === 0">{{ cell }}</th>
                  <td v-else>{{ cell }}</td>
                </template>
              </tr>
            </tbody>
          </table>
        </div>
      </NModal>

      <NModal
        :show="modal === 'chart'"
        preset="card"
        :title="chartSeries?.title ?? '圖表'"
        class="detail-modal"
        @update:show="(v) => { if (!v) modal = null }"
      >
        <div class="chart-toolbar">
          <div class="chart-tabs">
            <NButton
              v-for="(label, type) in ['成長率', '體力', '攻擊力', 'DPS']"
              :key="label"
              size="small"
              :type="chartType === type ? 'primary' : 'default'"
              @click="openChart(type as 0 | 1 | 2 | 3)"
            >{{ label }}</NButton>
          </div>
          <label v-if="chartType !== 0" class="chart-form-select">
            <span>形態</span>
            <select v-model.number="chartFormIndex">
              <option v-for="(form, i) in cat.forms" :key="form.id" :value="i">
                {{ CHINESE_NUMBERS[form.lvc] }}階
              </option>
            </select>
          </label>
        </div>
        <StatChart v-if="chartSeries" :series="chartSeries" />
      </NModal>

      <NModal
        :show="modal === 'imgcut'"
        preset="card"
        title="圖片拆解（ImgCut）"
        class="detail-modal small-modal"
        @update:show="(v) => { if (!v) modal = null }"
      >
        <div class="imgcut-body">
          <div class="imgcut-preview">
            <img
              :src="optImage(cat.forms[imgcutForm].icon, 160)"
              :alt="formDisplayName(cat.forms[imgcutForm])"
              width="156"
              height="119"
            />
          </div>
          <label class="imgcut-select">
            <span>選擇形態</span>
            <select v-model.number="imgcutForm">
              <option v-for="(form, i) in cat.forms" :key="form.id" :value="i">
                {{ CHINESE_NUMBERS[form.lvc] }}階 — {{ formDisplayName(form) }}
              </option>
            </select>
          </label>
          <NButton
            type="primary"
            tag="a"
            :href="legacyUrl(`/imgcut.html?unit=${cat.id}&form=${imgcutForm}`)"
            target="_blank"
            rel="noopener"
          >開啟 ImgCut</NButton>
        </div>
      </NModal>
    </template>
  </div>
</template>

<style scoped>
.cat-detail-page {
  max-width: 1180px;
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

.detail-hero {
  padding: 0.95rem 1.1rem 0.85rem;
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
}

.hero-top {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.hero-title h1 {
  font-size: clamp(1.25rem, 3vw, 1.65rem);
  margin: 0.15rem 0 0.1rem;
  line-height: 1.28;
}

.back-link {
  color: var(--accent-strong);
  font-size: 0.82rem;
  text-decoration: none;
}

.id-badge {
  font-size: 0.78rem;
  color: var(--text-dim);
  font-weight: 400;
  margin-left: 0.25rem;
}

.jp-name {
  margin: 0.1rem 0;
  color: var(--text-dim);
  font-size: 0.86rem;
}

.hero-tags {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin-top: 0.35rem;
}

.collab-tag {
  font-size: 0.78rem;
  color: var(--accent-strong);
}

.hero-actions {
  display: flex;
  align-items: flex-start;
  gap: 0.4rem;
  flex-wrap: wrap;
}

.hero-icons {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: clamp(0.4rem, 2vw, 1.2rem);
  flex-wrap: wrap;
}

.hero-icon-item {
  margin: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.15rem;
  font-size: 0.74rem;
  color: var(--text-dim);
}

.hero-icon-item img {
  width: 112px;
  height: 85px;
  object-fit: contain;
}

.notice-bar {
  padding: 0.5rem 0.8rem;
  border-radius: var(--radius-sm);
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-size: 0.86rem;
}

.inline-alert {
  margin-bottom: 0.25rem;
}

.form-section {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.section-heading h2,
.talent-section h2,
.detail-section h2 {
  margin: 0;
  font-size: 1.08rem;
  line-height: 1.35;
}

.section-heading {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.form-desc p {
  margin: 0.1rem 0;
  font-size: 0.86rem;
  color: var(--text-dim);
  line-height: 1.5;
}

.fruit-block {
  padding: 0.65rem 0.85rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  text-align: center;
  margin-bottom: 0.25rem;
}

.fruit-title {
  font-size: 0.85rem;
  font-weight: 600;
}

.fruit-desc {
  font-size: 0.84rem;
  line-height: 1.55;
}

.fruit-materials {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.6rem;
}

.fruit-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  font-size: 0.76rem;
  color: var(--text-dim);
}

.fruit-item img {
  width: 56px;
  height: 56px;
  object-fit: contain;
}

.talent-section {
  padding: 0.85rem 0.95rem;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.talent-section h3 {
  margin: 0.25rem 0 0;
  font-size: 0.92rem;
}

.table-scroll {
  overflow-x: auto;
}

.talent-info-table,
.talent-cost-table,
.xp-table,
.extras-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.86rem;
  font-variant-numeric: tabular-nums;
}

.talent-info-table th,
.talent-info-table td,
.talent-cost-table th,
.talent-cost-table td,
.xp-table th,
.xp-table td,
.extras-table th,
.extras-table td {
  border: 1px solid var(--border);
  padding: 0.38rem 0.5rem;
  text-align: center;
}

.talent-info-table th,
.talent-cost-table th,
.xp-table th,
.extras-table th {
  background: var(--bg-soft);
  font-weight: 600;
}

.talent-info-table th:first-child,
.talent-cost-table th:first-child,
.extras-table th {
  text-align: left;
  white-space: nowrap;
  color: var(--text-dim);
}

.talent-cost-table td.clickable {
  cursor: pointer;
}

.talent-cost-table td.clickable:hover {
  background: var(--accent-soft);
}

.talent-cost-table td.selected {
  background: var(--accent);
  color: var(--accent-contrast);
  font-weight: 600;
}

.talent-cost-table td.disabled {
  color: var(--text-dim);
  background: var(--bg-soft);
}

.talent-cost-table .total-row td {
  font-weight: 600;
  background: var(--bg-soft);
}

.talent-cost-table .grand-row th {
  text-align: center;
}

.simple-form-wrap {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.detail-section {
  padding: 0.85rem 0.95rem;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.section-note {
  margin: 0;
  font-size: 0.8rem;
  color: var(--text-dim);
}

.env-row,
.orb-row {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  flex-wrap: wrap;
}

.env-row select,
.orb-row select,
.chart-form-select select,
.imgcut-select select {
  padding: 0.32rem 0.45rem;
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  background: var(--surface);
  color: var(--text);
  font-size: 0.84rem;
  max-width: 100%;
}

.orb-preview {
  position: relative;
  width: 42px;
  height: 42px;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-soft);
}

.orb-layer {
  position: absolute;
  inset: 0;
  overflow: hidden;
}

.orb-layer span {
  display: block;
  width: 435px;
  height: 174px;
  background-repeat: no-repeat;
  transform: scale(0.494);
  transform-origin: 0 0;
}

.extras-table td {
  text-align: left;
}

.combo-list {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.combo-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
  padding-top: 0.5rem;
  border-top: 1px solid var(--border);
}

.combo-item:first-child {
  border-top: 0;
  padding-top: 0;
}

.combo-text {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  font-size: 0.86rem;
  min-width: 0;
}

.combo-name {
  font-weight: 600;
  color: var(--accent-strong);
}

.combo-sub {
  font-size: 0.76rem;
  color: var(--text-dim);
}

.combo-units {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
}

.combo-units img {
  width: 78px;
  height: 59px;
  object-fit: contain;
  border-radius: 6px;
  background: var(--bg-soft);
}

.detail-modal {
  max-width: min(760px, 94vw);
}

.small-modal {
  max-width: min(460px, 94vw);
}

.xp-total th,
.xp-total td {
  font-weight: 600;
  background: var(--bg-soft);
}

.chart-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-bottom: 0.6rem;
}

.chart-tabs {
  display: flex;
  gap: 0.3rem;
  flex-wrap: wrap;
}

.chart-form-select,
.imgcut-select {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.82rem;
  color: var(--text-dim);
}

.imgcut-body {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
  text-align: center;
}

.imgcut-preview img {
  width: 156px;
  height: 119px;
  object-fit: contain;
}

@media (max-width: 640px) {
  .cat-detail-page {
    padding-top: 0.65rem;
  }
  .hero-actions {
    width: 100%;
  }
  .hero-icon-item img {
    width: 88px;
    height: 67px;
  }
  .combo-item {
    align-items: flex-start;
  }
}
</style>