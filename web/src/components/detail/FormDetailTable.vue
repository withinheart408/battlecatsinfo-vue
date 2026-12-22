<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Cat, CatForm } from '@/domain/generated/unit.mjs'
import {
  computeDetailedTable,
  defaultDetailedLevels,
  type DetailedFormTable,
  type StatCell,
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

const levels = ref<number[]>(defaultDetailedLevels(props.cat, props.form, !!props.superTalentLevels))

watch(
  () => [props.cat, props.form, props.superTalentLevels],
  () => {
    levels.value = defaultDetailedLevels(props.cat, props.form, !!props.superTalentLevels)
  },
)

const table = computed<DetailedFormTable>(() => {
  void props.version
  return computeDetailedTable({
    cat: props.cat,
    form: props.form,
    levels: levels.value,
    talentLevels: props.talentLevels,
    superTalentLevels: props.superTalentLevels,
    enableKaijin: props.enableKaijin,
  })
})

interface StatRow {
  label: string
  cells: StatCell[]
  plus: StatCell
}

const statRows = computed<StatRow[]>(() => {
  const t = table.value
  const pick = (cells: StatCell[]): { cells: StatCell[]; plus: StatCell } => ({
    cells: cells.slice(0, levels.value.length),
    plus: cells[levels.value.length] ?? { lines: ['-'] },
  })
  const hp = pick(t.hp)
  const hpKb = pick(t.hpKb)
  const atk = pick(t.atk)
  const dps = pick(t.dps)
  return [
    { label: 'HP', ...hp },
    { label: '硬度', ...hpKb },
    { label: '攻擊力', ...atk },
    { label: 'DPS', ...dps },
  ]
})

function onLevelChange(index: number, event: Event) {
  const raw = Number((event.target as HTMLInputElement).value)
  const max = props.cat.maxLevel as number
  const value = Number.isFinite(raw) ? Math.round(raw) : 1
  levels.value[index] = Math.min(Math.max(value, 1), max)
  ;(event.target as HTMLInputElement).value = String(levels.value[index])
}
</script>

<template>
  <section class="form-detail">
    <div class="form-table-wrap">
      <table class="form-table">
        <thead>
          <tr>
            <th class="label-col">等級</th>
            <th v-for="(lv, i) in levels" :key="i" class="level-col">
              <input
                class="level-input"
                type="number"
                :value="lv"
                :min="1"
                :max="cat.maxLevel"
                :aria-label="`第 ${i + 1} 個等級`"
                @change="onLevelChange(i, $event)"
              />
            </th>
            <th class="plus-col">每提升一級</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in statRows" :key="row.label">
            <th class="label-col">{{ row.label }}</th>
            <td v-for="(cell, i) in row.cells" :key="i" class="stat-cell">
              <div v-for="(line, li) in cell.lines" :key="li" :class="{ dim: li > 0 }">{{ line }}</div>
            </td>
            <td class="stat-cell plus-cell">
              <div v-for="(line, li) in row.plus.lines" :key="li" :class="{ dim: li > 0 }">{{ line }}</div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="detail-meta panel">
      <div class="meta-grid">
        <div class="meta-cell">
          <span class="meta-label">攻擊週期</span>
          <span>{{ table.attackF }}</span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">出招時間</span>
          <span>{{ table.pre }}</span>
        </div>
        <div class="meta-cell range-cell">
          <span class="meta-label">射程</span>
          <span>
            <template v-for="(line, i) in table.rangeLines" :key="i">
              {{ line }}<br v-if="i < table.rangeLines.length - 1" />
            </template>
          </span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">攻擊間隔</span>
          <span>{{ table.tba }}</span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">收招時間</span>
          <span>{{ table.backswing }}</span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">攻擊類型</span>
          <span class="inline-icons">
            <img
              v-for="(icon, i) in table.attackTypeIcons"
              :key="i"
              :src="optImage(icon, 40)"
              width="28"
              height="28"
              alt=""
              loading="lazy"
            />
            {{ table.attackType }}
          </span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">KB</span>
          <span>{{ table.kb }}</span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">跑速</span>
          <span>{{ table.speed }}</span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">再生產</span>
          <span>{{ table.cd }}</span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">召喚金額</span>
          <span class="price-list">
            <span>一章 {{ table.prices[0] }}</span>
            <span>二章(傳說) {{ table.prices[1] }}</span>
            <span>三章 {{ table.prices[2] }}</span>
          </span>
        </div>
      </div>

      <div class="meta-row">
        <span class="meta-label">攻擊對象</span>
        <div class="meta-value">
          <div v-if="table.consecutiveAttack" class="attack-line">
            <img :src="optImage('/img/i/o/5.png', 40)" width="28" height="28" alt="" loading="lazy" />
            <span>{{ table.consecutiveAttack }}</span>
          </div>
          <div class="inline-icons">
            <img
              v-for="(icon, i) in table.traitIcons"
              :key="i"
              :src="optImage(icon, 40)"
              width="28"
              height="28"
              alt=""
              loading="lazy"
            />
            <span v-if="table.kbRevenge">擊退反擊</span>
          </div>
        </div>
      </div>

      <div v-if="table.immunity.length || table.resists.length" class="meta-row">
        <span class="meta-label">抗性</span>
        <div class="meta-value">
          <UnitStatusItems :immunity="table.immunity" :resists="table.resists" />
        </div>
      </div>

      <div v-if="table.abilities.length" class="meta-row">
        <span class="meta-label">能力</span>
        <div class="meta-value">
          <AbilityList :entries="table.abilities" />
        </div>
      </div>

      <div v-if="table.effects.length" class="meta-row">
        <span class="meta-label">效果</span>
        <div class="meta-value">
          <AbilityList :entries="table.effects" />
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.form-detail {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  margin-bottom: 1.5rem;
}

.form-table-wrap {
  overflow-x: auto;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
}

.form-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.9rem;
  font-variant-numeric: tabular-nums;
}

.form-table th,
.form-table td {
  border: 1px solid var(--border);
  padding: 0.45rem 0.55rem;
  text-align: center;
  vertical-align: middle;
}

.form-table th {
  background: var(--surface-2);
  font-weight: 600;
}

.form-table .label-col {
  min-width: 96px;
  white-space: nowrap;
  color: var(--text-dim);
}

.form-table .level-col {
  min-width: 92px;
}

.form-table .plus-col {
  min-width: 150px;
}

.level-input {
  width: 4.8rem;
  padding: 0.2rem 0.35rem;
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  background: var(--surface);
  text-align: center;
}

.stat-cell {
  line-height: 1.4;
  white-space: nowrap;
}

.plus-cell {
  background: var(--surface-2);
}

.dim {
  font-size: 0.78rem;
  color: var(--text-dim);
}

.detail-meta {
  padding: 0.8rem 0.95rem;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.meta-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(165px, 1fr));
  gap: 0.45rem 0.9rem;
}

.meta-cell {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  font-size: 0.88rem;
  font-variant-numeric: tabular-nums;
}

.meta-label {
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--text-dim);
  white-space: nowrap;
}

.price-list {
  display: flex;
  flex-direction: column;
  gap: 0.05rem;
}

.meta-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  gap: 0.5rem;
  align-items: start;
  padding-top: 0.45rem;
  border-top: 1px solid var(--border);
  font-size: 0.88rem;
}

.meta-value {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.inline-icons,
.attack-line {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.25rem;
}

.inline-icons img,
.attack-line img {
  object-fit: contain;
}

@media (max-width: 640px) {
  .meta-row {
    grid-template-columns: 1fr;
    gap: 0.15rem;
  }
}
</style>