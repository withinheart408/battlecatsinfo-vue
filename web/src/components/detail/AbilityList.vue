<script setup lang="ts">
import { RouterLink } from 'vue-router'
import type { AbilityEntry } from '@/lib/catDetail'
import { optImage } from '@/lib/images'
import { legacyUrl } from '@/lib/legacy'

const props = withDefaults(defineProps<{
  entries: AbilityEntry[]
  selected?: number[]
  interactive?: boolean
}>(), {
  selected: () => [],
  interactive: false,
})

const emit = defineEmits<{
  toggle: [abNo: number]
}>()

function unitPath(link: string | undefined): string | null {
  if (!link) return null
  if (link.startsWith('/unit.html')) return `/unit${link.slice('/unit.html'.length)}`
  return null
}

function onClick(entry: AbilityEntry) {
  if (!props.interactive || !entry.interactive) return
  emit('toggle', entry.abNo)
}
</script>

<template>
  <div class="ability-list">
    <div
      v-for="(entry, idx) in entries"
      :key="`${entry.abNo}-${idx}`"
      class="ability-item"
      :class="{
        selectable: interactive && entry.interactive,
        selected: interactive && entry.interactive && selected.includes(entry.abNo),
      }"
      :title="entry.tooltip"
      @click="onClick(entry)"
    >
      <img
        class="ability-icon"
        :src="optImage(`/img/i/a/${entry.abNo}.png`, 40)"
        width="40"
        height="40"
        alt=""
        loading="lazy"
      />
      <RouterLink v-if="unitPath(entry.link)" :to="unitPath(entry.link)!" class="ability-text">
        {{ entry.text }}
      </RouterLink>
      <a
        v-else-if="entry.link"
        :href="legacyUrl(entry.link)"
        target="_blank"
        rel="noopener"
        class="ability-text"
      >
        {{ entry.text }}
      </a>
      <span v-else class="ability-text">{{ entry.text }}</span>
    </div>
  </div>
</template>

<style scoped>
.ability-list {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  text-align: left;
}

.ability-item {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.1rem 0.25rem;
  border-radius: 6px;
  line-height: 1.45;
}

.ability-item.selectable {
  cursor: pointer;
  user-select: none;
}

.ability-item.selectable:hover {
  background: var(--surface-2);
}

.ability-item.selected {
  background: rgba(92, 171, 210, 0.35);
}

.ability-icon {
  width: 28px;
  height: 28px;
  flex: 0 0 auto;
  object-fit: contain;
}

.ability-text {
  min-width: 0;
}
</style>