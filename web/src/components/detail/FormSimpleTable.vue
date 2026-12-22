<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Cat, CatForm } from '@/domain/generated/unit.mjs'
import {
  catHasSuperTalents,
  computeSimpleStats,
  defaultSimpleLevel,
  formDisplayName,
  type AbilityEntry,
  type SimpleFormStats,
} from '@/lib/catDetail'
import { optImage } from '@/lib/images'
import AbilityList from './AbilityList.vue'
import UnitStatusItems from './UnitStatusItems.vue'

const props = withDefaults(defineProps<{
  cat: Cat
  form: CatForm
  talentLevels?: number[] | null
  superTalentLevels?: number[] | null
  enableKaijin?: boolean
  version?: number
}>(), {
  talentLevels: null,
  superTalentLevels: null,
  enableKaijin: false,
  version: 0,
})

const emit = defineEmits<{
  setTalent: [index: number, level: number, superTalent: boolean]
}>()

const hasSuper = computed(() => catHasSuperTalents(props.cat))
const level = ref(defaultSimpleLevel(props.form, hasSuper.value))
const selected = ref<number[]>([])

watch(
  () => props.form,
  (form) => {
    level.value = defaultSimpleLevel(form, hasSuper.value)
    selected.value = []
  },
)

const stats = computed<SimpleFormStats>(() => {
  void props.version
  return computeSimpleStats({
    cat: props.cat,
    form: props.form,
    level: level.value,
    selectedAbilities: new Set(selected.value),
    talentLevels: props.talentLevels,
    superTalentLevels: props.superTalentLevels,
    enableKaijin: props.enableKaijin,
  })
})

const allAbilities = computed<AbilityEntry[]>(() => [
  ...stats.value.abilities,
  ...stats.value.effects,
])

const talentRows = computed(() => {
  if (props.form.lvc < 2 || !props.cat.talents) return { normal: [], super: [] }
  const normal: { name: string; maxLv: number; level: number; index: number }[] = []
  const superRows: { name: string; maxLv: number; level: number; index: number }[] = []
  let idx = 0
  for (const talent of props.form.forEachTalent(false)) {
    normal.push({
      name: talent.name as string,
      maxLv: talent.maxLv as number,
      level: props.talentLevels?.[idx] ?? (talent.maxLv as number),
      index: idx++,
    })
  }
  if (hasSuper.value) {
    let sIdx = 0
    for (const talent of props.form.forEachTalent(true)) {
      superRows.push({
        name: talent.name as string,
        maxLv: talent.maxLv as number,
        level: props.superTalentLevels?.[sIdx] ?? (talent.maxLv as number),
        index: sIdx++,
      })
    }
  }
  return { normal, super: superRows }
})

function toggleAbility(abNo: number) {
  const idx = selected.value.indexOf(abNo)
  if (idx >= 0) selected.value.splice(idx, 1)
  else selected.value.push(abNo)
}

function onLevelChange(event: Event) {
  const raw = Number((event.target as HTMLInputElement).value)
  const max = props.cat.maxLevel as number
  const value = Number.isFinite(raw) ? Math.round(raw) : 1
  level.value = Math.min(Math.max(value, 1), max)
  ;(event.target as HTMLInputElement).value = String(level.value)
}

function onTalentChange(index: number, maxLv: number, superTalent: boolean, event: Event) {
  const raw = Number((event.target as HTMLInputElement).value)
  const value = Number.isFinite(raw) ? Math.round(raw) : 0
  emit('setTalent', index, Math.min(Math.max(value, 0), maxLv), superTalent)
}
</script>

<template>
  <section class="simple-form panel">
    <header class="simple-head">
      <img
        class="simple-icon"
        :src="optImage(form.icon, 160)"
        :alt="formDisplayName(form)"
        width="104"
        height="79"
        loading="lazy"
      />
      <div class="simple-title">
        <span class="id-tag">{{ form.id }}-{{ form.lvc + 1 }}</span>
        <strong>{{ formDisplayName(form) }}</strong>
        <span v-if="form.jpName && form.name" class="jp-name">{{ form.jpName }}</span>
      </div>
      <label class="level-control">
        <span>等級</span>
        <input
          class="level-input"
          type="number"
          :value="level"
          :min="1"
          :max="cat.maxLevel"
          @change="onLevelChange"
        />
      </label>
    </header>

    <div class="simple-grid">
      <div class="simple-cell">
        <span class="cell-label">體力</span>
        <div v-for="(line, i) in stats.hp" :key="i" :class="{ dim: i > 0 }">{{ line }}</div>
      </div>
      <div class="simple-cell">
        <span class="cell-label">擊退</span>
        <span>{{ stats.kb }}</span>
      </div>
      <div class="simple-cell">
        <span class="cell-label">攻擊週期</span>
        <span>{{ stats.attackF }}</span>
      </div>
      <div class="simple-cell">
        <span class="cell-label">攻擊力</span>
        <div v-for="(line, i) in stats.atk" :key="i" :class="{ dim: i > 0 }">{{ line }}</div>
      </div>
      <div class="simple-cell">
        <span class="cell-label">移動速度</span>
        <span>{{ stats.speed }}</span>
      </div>
      <div class="simple-cell">
        <span class="cell-label">出招時間</span>
        <span>{{ stats.pre }}</span>
      </div>
      <div class="simple-cell">
        <span class="cell-label">每秒傷害</span>
        <div v-for="(line, i) in stats.dps" :key="i" :class="{ dim: i > 0 }">{{ line }}</div>
      </div>
      <div class="simple-cell">
        <span class="cell-label">射程</span>
        <span>{{ stats.range }}</span>
      </div>
      <div class="simple-cell">
        <span class="cell-label">收招時間</span>
        <span>{{ stats.backswing }}</span>
      </div>
      <div class="simple-cell">
        <span class="cell-label">生產成本</span>
        <span>{{ stats.price }}</span>
      </div>
      <div class="simple-cell">
        <span class="cell-label">再生產</span>
        <span>{{ stats.cd }}</span>
      </div>
      <div class="simple-cell">
        <span class="cell-label">攻擊間隔</span>
        <span>{{ stats.tba }}</span>
      </div>
    </div>

    <div class="simple-row">
      <span class="row-label">攻擊對象</span>
      <div class="row-value">
        <div v-if="stats.consecutiveAttack" class="inline-line">
          <img :src="optImage('/img/i/o/5.png', 40)" width="28" height="28" alt="" loading="lazy" />
          <span>{{ stats.consecutiveAttack }}</span>
        </div>
        <div class="inline-line">
          <img
            v-for="(icon, i) in stats.attackTypeIcons"
            :key="`type-${i}`"
            :src="optImage(icon, 40)"
            width="28"
            height="28"
            alt=""
            loading="lazy"
          />
          <span>{{ stats.attackType }}</span>
          <span v-if="stats.ranges.length">（{{ stats.ranges.join(' / ') }}）</span>
        </div>
        <div class="inline-line">
          <img
            v-for="(icon, i) in stats.traitIcons"
            :key="`trait-${i}`"
            :src="optImage(icon, 40)"
            width="28"
            height="28"
            alt=""
            loading="lazy"
          />
        </div>
      </div>
    </div>

    <div v-if="stats.immunity.length || stats.resists.length" class="simple-row">
      <span class="row-label">抗性</span>
      <div class="row-value">
        <UnitStatusItems :immunity="stats.immunity" :resists="stats.resists" />
      </div>
    </div>

    <div v-if="allAbilities.length" class="simple-row">
      <span class="row-label">效果與能力</span>
      <div class="row-value">
        <AbilityList
          :entries="allAbilities"
          :selected="selected"
          interactive
          @toggle="toggleAbility"
        />
      </div>
    </div>

    <div v-if="talentRows.normal.length" class="talent-controls">
      <div class="talent-title">本能</div>
      <div class="talent-grid">
        <label v-for="t in talentRows.normal" :key="`n-${t.index}`" class="talent-control">
          <span>{{ t.name }}</span>
          <input
            type="number"
            :value="t.level"
            min="0"
            :max="t.maxLv"
            :aria-label="t.name"
            @change="onTalentChange(t.index, t.maxLv, false, $event)"
          />
        </label>
        <label v-for="t in talentRows.super" :key="`s-${t.index}`" class="talent-control super">
          <span>超{{ t.name }}</span>
          <input
            type="number"
            :value="t.level"
            min="0"
            :max="t.maxLv"
            :aria-label="`超${t.name}`"
            @change="onTalentChange(t.index, t.maxLv, true, $event)"
          />
        </label>
      </div>
    </div>
  </section>
</template>

<style scoped>
.simple-form {
  margin-bottom: 1rem;
  overflow: hidden;
}

.simple-head {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.65rem 0.85rem;
  background: var(--bg-soft);
  border-bottom: 1px solid var(--border);
  flex-wrap: wrap;
}

.simple-icon {
  width: 78px;
  height: 59px;
  object-fit: contain;
  flex: 0 0 auto;
}

.simple-title {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
}

.id-tag {
  font-size: 0.72rem;
  color: var(--text-dim);
}

.jp-name {
  font-size: 0.78rem;
  color: var(--text-dim);
}

.level-control {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.82rem;
  color: var(--text-dim);
}

.level-input {
  width: 4.8rem;
  padding: 0.2rem 0.35rem;
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  background: var(--surface);
  text-align: center;
}

.simple-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  border-bottom: 1px solid var(--border);
}

.simple-cell {
  padding: 0.5rem 0.7rem;
  border-right: 1px solid var(--border);
  border-bottom: 1px solid var(--border);
  font-size: 0.88rem;
  font-variant-numeric: tabular-nums;
  min-width: 0;
  line-height: 1.4;
}

.simple-grid .simple-cell:nth-child(3n) {
  border-right: 0;
}

.cell-label,
.row-label {
  display: block;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--text-dim);
  margin-bottom: 0.1rem;
}

.dim {
  font-size: 0.78rem;
  color: var(--text-dim);
}

.simple-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  gap: 0.5rem;
  padding: 0.55rem 0.75rem;
  border-bottom: 1px solid var(--border);
  font-size: 0.88rem;
}

.simple-row:last-child {
  border-bottom: 0;
}

.simple-row .row-label {
  margin: 0;
}

.row-value {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
}

.inline-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.25rem;
}

.inline-line img {
  object-fit: contain;
}

.talent-controls {
  padding: 0.65rem 0.75rem;
  border-top: 1px solid var(--border);
  background: var(--bg-soft);
}

.talent-title {
  font-size: 0.82rem;
  font-weight: 600;
  margin-bottom: 0.4rem;
}

.talent-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 0.4rem 0.9rem;
}

.talent-control {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem;
  font-size: 0.82rem;
}

.talent-control.super {
  color: var(--gold);
}

.talent-control input {
  width: 3.6rem;
  padding: 0.15rem 0.3rem;
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  background: var(--surface);
  text-align: center;
}

@media (max-width: 560px) {
  .simple-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .simple-grid .simple-cell:nth-child(3n) {
    border-right: 1px solid var(--border);
  }
  .simple-grid .simple-cell:nth-child(2n) {
    border-right: 0;
  }
  .simple-row {
    grid-template-columns: 1fr;
    gap: 0.2rem;
  }
}
</style>