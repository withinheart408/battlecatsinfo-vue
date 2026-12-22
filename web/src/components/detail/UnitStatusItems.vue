<script setup lang="ts">
import type { ImuItem, ResItem } from '@/lib/catDetail'
import { optImage } from '@/lib/images'

defineProps<{
  immunity?: ImuItem[]
  resists?: ResItem[]
}>()
</script>

<template>
  <div class="status-items">
    <div v-for="(item, idx) in immunity ?? []" :key="`imu-${idx}`" class="status-item">
      <span class="icon-row">
        <img
          v-for="(icon, iconIdx) in item.icons"
          :key="iconIdx"
          :src="optImage(icon, 40)"
          width="28"
          height="28"
          alt=""
          loading="lazy"
        />
      </span>
      <span>{{ item.text }}</span>
    </div>
    <div v-for="(item, idx) in resists ?? []" :key="`res-${idx}`" class="status-item">
      <img :src="optImage(item.icon, 40)" width="28" height="28" alt="" loading="lazy" />
      <span>{{ item.text }}</span>
    </div>
  </div>
</template>

<style scoped>
.status-items {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  text-align: left;
}

.status-item {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  line-height: 1.45;
}

.status-item img {
  object-fit: contain;
  flex: 0 0 auto;
}

.icon-row {
  display: inline-flex;
  gap: 0.1rem;
}
</style>