<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { NButton, NModal, NSpin, NTag } from '@/ui'
import { displayRange, numStr } from '@/domain/generated/common.mjs'
import type { Cat } from '@/domain/generated/unit.mjs'
import { CHINESE_NUMBERS } from '@/lib/catDetail'
import { optImage } from '@/lib/images'
import { findSimilarCats, type SimilarCatMatch } from '@/lib/similarCats'
import { useCatalogStore } from '@/stores/catalog'
import { MAX_COMPARE, useCompareStore } from '@/stores/compare'

const RARITY_NAMES = ['基本', 'EX', '稀有', '激稀有', '超激稀有', '傳說稀有']

const props = withDefaults(defineProps<{
  show: boolean
  catId: number
  formIndex?: number
}>(), {
  formIndex: 0,
})

const emit = defineEmits<{
  'update:show': [value: boolean]
}>()

const catalog = useCatalogStore()
const compare = useCompareStore()
const loading = ref(false)
const loadError = ref('')
const allCats = shallowRef<Cat[] | null>(null)
let loadToken = 0

watch(
  () => props.show,
  async show => {
    if (!show) return
    const token = ++loadToken
    loading.value = true
    loadError.value = ''
    try {
      const list = await catalog.ensureCats()
      if (token === loadToken) allCats.value = list
    } catch (error) {
      if (token === loadToken) loadError.value = error instanceof Error ? error.message : String(error)
    } finally {
      if (token === loadToken) loading.value = false
    }
  },
  { immediate: true },
)

const target = computed(() => {
  if (!allCats.value) return null
  return allCats.value.find(cat => cat.id === props.catId) ?? null
})

const targetFormIndex = computed(() => {
  const cat = target.value
  if (!cat || !cat.forms.length) return 0
  return Math.min(Math.max(props.formIndex, 0), cat.forms.length - 1)
})

const targetForm = computed(() => target.value?.forms[targetFormIndex.value] ?? null)

const modalTitle = computed(() => {
  const form = targetForm.value
  if (!form) return '相似貓咪'
  const name = form.name || form.jpName || `#${props.catId}`
  return `與「${name}」相似的貓咪`
})

const matches = computed<SimilarCatMatch[]>(() => {
  if (!allCats.value) return []
  return findSimilarCats(allCats.value, props.catId, props.formIndex, { limit: 12 })
})

function close() {
  emit('update:show', false)
}

function unitLink(match: SimilarCatMatch) {
  const query: Record<string, string> = { id: String(match.cat.id) }
  if (match.formIndex > 0) query.form = String(match.formIndex + 1)
  return { path: '/unit', query }
}

function formTier(index: number): string {
  return `${CHINESE_NUMBERS[index] ?? index + 1}階`
}

function sharedLabel(match: SimilarCatMatch): string {
  const names = match.sharedAbilities.slice(0, 2).map(item => item.name).join('、')
  return match.sharedAbilities.length > 2 ? `${names} 等 ${match.sharedAbilities.length} 項` : names
}

function nonAbilityReasons(match: SimilarCatMatch): string[] {
  return match.reasons.filter(reason => !reason.startsWith('共同能力：'))
}

function addToCompare(match: SimilarCatMatch) {
  if (compare.has(match.cat.id, match.formIndex) || compare.full) return
  compare.add({ id: match.cat.id, formIndex: match.formIndex })
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="modalTitle"
    class="similar-modal"
    :style="{ width: 'min(720px, 94vw)' }"
    @update:show="(value: boolean) => emit('update:show', value)"
  >
    <div v-if="targetForm" class="similar-target">
      <img
        :src="optImage(targetForm.icon, 80)"
        :alt="targetForm.name || targetForm.jpName || ''"
        width="52"
        height="40"
      />
      <div class="similar-target-text">
        <strong>{{ targetForm.name || targetForm.jpName }}</strong>
        <span>
          #{{ target!.id }} · {{ formTier(targetFormIndex) }} · 依能力、攻擊對象與滿級數值綜合排序，顯示最相近的 {{ matches.length || 12 }} 隻
        </span>
      </div>
    </div>

    <div v-if="loading" class="similar-state">
      <NSpin size="small" />
      <span>比對貓咪資料中…</span>
    </div>
    <p v-else-if="loadError" class="similar-state similar-error">載入失敗：{{ loadError }}</p>
    <div v-else class="similar-list">
      <article v-for="match in matches" :key="match.cat.id" class="similar-row">
        <RouterLink :to="unitLink(match)" class="similar-thumb" @click="close">
          <img
            :src="optImage(match.form.icon, 160)"
            :alt="match.form.name || match.form.jpName || ''"
            width="72"
            height="55"
          />
        </RouterLink>

        <div class="similar-main">
          <div class="similar-head">
            <div class="similar-title">
              <RouterLink :to="unitLink(match)" class="similar-name" @click="close">
                {{ match.form.name || match.form.jpName }}
              </RouterLink>
              <span class="similar-id">#{{ match.cat.id }}</span>
              <NTag size="tiny" :bordered="false" class="similar-rarity-tag">{{ RARITY_NAMES[match.cat.rarity] ?? '未知' }}</NTag>
            </div>
            <span class="similar-score"><strong>{{ match.score }}%</strong> 相似</span>
          </div>

          <div class="similar-reasons">
            <span v-if="match.sharedAbilities.length" class="shared-abilities">
              <img
                v-for="ability in match.sharedAbilities.slice(0, 3)"
                :key="ability.abNo"
                :src="optImage(`/img/i/a/${ability.abNo}.png`, 40)"
                :alt="ability.name"
                :title="ability.name"
                width="18"
                height="18"
              />
              <span>共同能力：{{ sharedLabel(match) }}</span>
            </span>
            <span v-for="reason in nonAbilityReasons(match).slice(0, 2)" :key="reason" class="reason-tag">
              {{ reason }}
            </span>
          </div>

          <div class="similar-stats">
            <span>HP {{ numStr(match.stats.hp) }}</span>
            <span>DPS {{ numStr(Math.floor(match.stats.dps)) }}</span>
            <span>射程 {{ displayRange(match.stats.range) }}</span>
            <span>價格 {{ numStr(match.stats.price) }} 元</span>
            <span class="similar-rarity-inline">{{ RARITY_NAMES[match.cat.rarity] ?? '未知' }}</span>
            <span>{{ formTier(match.formIndex) }} Lv{{ match.level }}</span>
          </div>
        </div>

        <div class="similar-actions">
          <NTag v-if="compare.has(match.cat.id, match.formIndex)" size="tiny" :bordered="false">
            已比較
          </NTag>
          <NButton
            v-else
            size="tiny"
            secondary
            :disabled="compare.full"
            :title="compare.full ? `比較清單已滿（最多 ${MAX_COMPARE} 隻）` : ''"
            @click="addToCompare(match)"
          >
            加入比較
          </NButton>
          <RouterLink :to="unitLink(match)" class="similar-view" @click="close">查看 →</RouterLink>
        </div>
      </article>

      <p v-if="!matches.length && !loading" class="similar-state">找不到相似的貓咪。</p>
    </div>
  </NModal>
</template>

<style scoped>
.similar-modal {
  max-width: min(720px, 94vw);
}

.similar-target {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.5rem 0.6rem;
  margin-bottom: 0.65rem;
  border-radius: var(--radius-sm);
  background: var(--surface-2);
}

.similar-target img {
  width: 52px;
  height: 40px;
  object-fit: contain;
  border-radius: 4px;
  flex-shrink: 0;
}

.similar-target-text {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  min-width: 0;
  font-size: 0.8rem;
}

.similar-target-text span {
  color: var(--text-dim);
  font-size: 0.72rem;
  line-height: 1.35;
}

.similar-state {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  padding: 1.2rem 0.5rem;
  color: var(--text-dim);
  font-size: 0.82rem;
}

.similar-error {
  color: var(--danger);
}

.similar-list {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  max-height: min(68vh, 620px);
  overflow-y: auto;
  padding-right: 0.1rem;
}

.similar-row {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.6rem;
  padding: 0.5rem;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface);
}

.similar-thumb {
  display: block;
  line-height: 0;
}

.similar-thumb img {
  width: 72px;
  height: 55px;
  object-fit: contain;
  border-radius: 6px;
  background: var(--bg-soft);
}

.similar-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.similar-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.3rem;
  line-height: 1.3;
}

.similar-title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.2rem 0.4rem;
  min-width: 0;
}

.similar-name {
  font-weight: 600;
  font-size: 0.88rem;
  color: var(--text);
  text-decoration: none;
}

.similar-name:hover {
  color: var(--accent-strong);
}

.similar-id {
  font-size: 0.72rem;
  color: var(--text-dim);
}

.similar-score {
  flex-shrink: 0;
  font-size: 0.7rem;
  color: var(--text-dim);
  white-space: nowrap;
}

.similar-score strong {
  color: var(--accent-strong);
  font-size: 0.86rem;
}

.similar-reasons {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.2rem 0.35rem;
  font-size: 0.7rem;
  color: var(--text-dim);
}

.shared-abilities {
  display: inline-flex;
  align-items: center;
  gap: 0.18rem;
  color: var(--text);
}

.shared-abilities img {
  width: 18px;
  height: 18px;
  object-fit: contain;
  flex-shrink: 0;
}

.reason-tag {
  padding: 0 0.3rem;
  border-radius: 4px;
  background: var(--surface-2);
  white-space: nowrap;
}

.similar-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 0.1rem 0.55rem;
  font-size: 0.68rem;
  color: var(--text-dim);
  font-variant-numeric: tabular-nums;
}

.similar-rarity-inline {
  display: none;
}

.similar-actions {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.25rem;
  white-space: nowrap;
}

.similar-view {
  font-size: 0.7rem;
  color: var(--accent-strong);
  text-decoration: none;
}

.similar-view:hover {
  text-decoration: underline;
}

@media (max-width: 520px) {
  .similar-row {
    grid-template-columns: 56px minmax(0, 1fr);
    align-items: start;
    gap: 0.45rem;
    padding: 0.45rem;
  }

  .similar-thumb img {
    width: 56px;
    height: 43px;
  }

  .similar-actions {
    grid-column: 2;
    flex-direction: row;
    align-items: center;
    justify-content: flex-start;
    gap: 0.45rem;
  }

  .similar-rarity-tag {
    display: none;
  }

  .similar-rarity-inline {
    display: inline;
  }

  .similar-stats {
    gap: 0.1rem 0.4rem;
  }
}
</style>