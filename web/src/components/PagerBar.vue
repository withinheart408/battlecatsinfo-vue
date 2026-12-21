<script setup lang="ts">
import { NPagination } from '@/ui'

defineProps<{
  page: number
  max: number
}>()

const emit = defineEmits<{
  (e: 'update:page', page: number): void
}>()
</script>

<template>
  <nav v-if="max > 1" class="pager" aria-label="分頁">
    <NPagination
      :page="page"
      :page-count="max"
      :page-slot="7"
      @update:page="(p: number) => emit('update:page', p)"
    />
  </nav>
</template>

<style scoped>
.pager {
  display: flex;
  justify-content: center;
  margin: 1.25rem 0 0.5rem;
}
</style>