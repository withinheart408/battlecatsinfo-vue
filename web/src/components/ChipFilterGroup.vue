<script setup lang="ts">
import { computed, ref } from 'vue'
import { NButton } from '@/ui'
import type { FilterItem } from '@/lib/filters'
import { optImage } from '@/lib/images'

const props = withDefaults(
  defineProps<{
    title: string
    items: FilterItem[]
    selected: Set<string>
    /** When provided, renders an AND/OR switch on the right of the heading. */
    mode?: 'AND' | 'OR'
    modeLabels?: [string, string]
    /** Whether the header can collapse the chip grid. */
    collapsible?: boolean
    /** Initial expanded state; mobile views keep groups visible by default. */
    initialOpen?: boolean
  }>(),
  { collapsible: true, initialOpen: true }
)

const emit = defineEmits<{
  (e: 'toggle', expr: string): void
  (e: 'mode-toggle'): void
  (e: 'clear'): void
}>()

const open = ref(props.initialOpen)
const selectedCount = computed(() => props.items.filter(item => props.selected.has(item.expr)).length)

function onChip(item: FilterItem) {
  emit('toggle', item.expr)
}
</script>

<template>
  <div class="chip-group" :class="{ 'is-collapsed': !open }">
    <div class="chip-group-head">
      <button
        v-if="props.collapsible"
        type="button"
        class="chip-group-toggle"
        :aria-expanded="open"
        @click="open = !open"
      >
        <span class="chip-chevron" aria-hidden="true">{{ open ? '▾' : '▸' }}</span>
        <span class="chip-group-title">{{ props.title }}</span>
        <span v-if="selectedCount" class="chip-count" :title="`已選 ${selectedCount} 項`">{{ selectedCount }}</span>
      </button>
      <span v-else class="chip-group-title">{{ props.title }}</span>

      <div class="chip-group-actions">
        <button
          v-if="selectedCount && props.collapsible"
          type="button"
          class="chip-clear"
          @click="emit('clear')"
        >
          清除
        </button>
        <NButton
          v-if="props.mode"
          size="tiny"
          round
          secondary
          :type="props.mode === 'OR' ? 'warning' : 'primary'"
          :title="`切換為 ${props.mode === 'AND' ? props.modeLabels?.[1] ?? 'OR' : props.modeLabels?.[0] ?? 'AND'}`"
          @click="emit('mode-toggle')"
        >
          {{ props.mode === 'AND' ? props.modeLabels?.[0] ?? '且 (AND)' : props.modeLabels?.[1] ?? '或 (OR)' }}
        </NButton>
      </div>
    </div>
    <div v-show="open" class="chip-grid">
      <template v-for="item in props.items" :key="item.expr">
        <div v-if="item.section" class="chip-section">{{ item.section }}</div>
        <NButton
          class="chip"
          :class="{ active: props.selected.has(item.expr) }"
          size="small"
          round
          :type="props.selected.has(item.expr) ? 'primary' : 'default'"
          :secondary="!props.selected.has(item.expr)"
          :aria-pressed="props.selected.has(item.expr)"
          @click="onChip(item)"
        >
          <template v-if="item.icon" #icon>
            <img :src="optImage(item.icon)" alt="" loading="lazy" class="chip-icon" />
          </template>
          <span>{{ item.label }}</span>
        </NButton>
      </template>
    </div>
  </div>
</template>

<style scoped>
.chip-group {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 0.62rem 0.75rem 0.72rem;
}

.chip-group.is-collapsed {
  padding-bottom: 0.52rem;
}

.chip-group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
  min-height: 26px;
}

.chip-group.is-collapsed .chip-group-head {
  margin-bottom: 0;
}

.chip-group-toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-width: 0;
  padding: 0.1rem 0.15rem;
  margin: -0.1rem -0.15rem;
  border: 0;
  border-radius: 6px;
  background: transparent;
  cursor: pointer;
  color: inherit;
}

.chip-group-toggle:hover .chip-group-title {
  color: var(--text);
}

.chip-chevron {
  width: 0.8em;
  font-size: 0.8rem;
  color: var(--text-dim);
  flex-shrink: 0;
}

.chip-group-title {
  font-size: 0.86rem;
  font-weight: 700;
  color: var(--text-dim);
  letter-spacing: 0.02em;
  white-space: nowrap;
}

.chip-group-actions {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  flex-shrink: 0;
}

.chip-count {
  display: inline-grid;
  place-items: center;
  min-width: 1.35rem;
  height: 1.35rem;
  padding: 0 0.3rem;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-size: 0.72rem;
  font-weight: 700;
  line-height: 1;
}

.chip-clear {
  border: 0;
  padding: 0.15rem 0.25rem;
  background: transparent;
  color: var(--text-dim);
  font-size: 0.74rem;
  cursor: pointer;
  border-radius: 5px;
}

.chip-clear:hover {
  color: var(--danger);
}

.chip-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.chip-section {
  flex-basis: 100%;
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--text-dim);
  margin-top: 0.35rem;
  padding-bottom: 0.15rem;
  border-bottom: 1px dashed var(--border);
}

.chip-section:first-child {
  margin-top: 0;
}

.chip-icon {
  display: block;
  width: 24px;
  height: 24px;
  border-radius: 5px;
  object-fit: contain;
}
</style>