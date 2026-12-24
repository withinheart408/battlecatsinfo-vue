<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { catFilterForIcon } from '@/lib/catFilterLinks'

const props = defineProps<{
  icon?: string
  /** Display text shown in the tooltip / accessible label. */
  label?: string
}>()

const filter = computed(() => catFilterForIcon(props.icon))
const accessibleLabel = computed(() => {
  const match = filter.value
  if (!match) return ''
  const name = props.label || match.label
  return match.kind === 'trait'
    ? `篩選攻擊「${name}」的貓咪`
    : `篩選擁有「${name}」能力的貓咪`
})
</script>

<template>
  <component
    :is="filter ? RouterLink : 'span'"
    :to="filter?.to"
    class="icon-filter-link"
    :class="{ 'is-link': filter }"
    :title="filter ? accessibleLabel : undefined"
    :aria-label="filter ? accessibleLabel : undefined"
  >
    <slot />
  </component>
</template>

<style scoped>
.icon-filter-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border-radius: 4px;
  line-height: 0;
  color: inherit;
  text-decoration: none;
}

.icon-filter-link.is-link {
  cursor: pointer;
  transition: transform 0.12s ease, filter 0.12s ease;
}

.icon-filter-link.is-link:hover {
  filter: brightness(1.08);
  transform: translateY(-1px);
}

.icon-filter-link.is-link:active {
  transform: translateY(0) scale(0.96);
}

.icon-filter-link.is-link:focus-visible {
  outline: 2px solid var(--accent-strong);
  outline-offset: 2px;
}
</style>