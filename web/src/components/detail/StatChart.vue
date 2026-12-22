<script setup lang="ts">
import { computed } from 'vue'
import { numStr } from '@/domain/generated/common.mjs'
import type { ChartSeries } from '@/lib/catDetail'

const props = defineProps<{
  series: ChartSeries
}>()

const W = 560
const H = 280
const PAD = { left: 62, right: 18, top: 16, bottom: 34 }

const plot = computed(() => {
  const pts = props.series.points
  if (!pts.length) return null
  const xs = pts.map(p => p.x)
  const ys = pts.map(p => p.y)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const maxY = Math.max(...ys, 1)
  const innerW = W - PAD.left - PAD.right
  const innerH = H - PAD.top - PAD.bottom
  const sx = (x: number) =>
    PAD.left + (maxX === minX ? innerW / 2 : ((x - minX) / (maxX - minX)) * innerW)
  const sy = (y: number) =>
    PAD.top + innerH - (y / maxY) * innerH
  const polyline = pts.map(p => `${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' ')
  const yTicks = Array.from({ length: 5 }, (_, i) => {
    const value = (maxY * i) / 4
    return { y: sy(value), label: numStr(value) }
  })
  const xTicks = Array.from({ length: 5 }, (_, i) => {
    const x = minX + ((maxX - minX) * i) / 4
    return { x: sx(x), label: `Lv${Math.round(x)}` }
  })
  return {
    polyline,
    yTicks,
    xTicks,
    baseY: PAD.top + innerH,
    leftX: PAD.left,
    rightX: W - PAD.right,
    topY: PAD.top,
  }
})
</script>

<template>
  <div class="chart-wrap">
    <svg v-if="plot" :viewBox="`0 0 ${W} ${H}`" role="img" :aria-label="series.title" class="chart">
      <line
        v-for="tick in plot.yTicks"
        :key="`gy-${tick.y}`"
        :x1="plot.leftX"
        :x2="plot.rightX"
        :y1="tick.y"
        :y2="tick.y"
        class="grid-line"
      />
      <line
        v-for="tick in plot.xTicks"
        :key="`gx-${tick.x}`"
        :x1="tick.x"
        :x2="tick.x"
        :y1="plot.topY"
        :y2="plot.baseY"
        class="grid-line"
      />
      <line :x1="plot.leftX" :x2="plot.leftX" :y1="plot.topY" :y2="plot.baseY" class="axis-line" />
      <line :x1="plot.leftX" :x2="plot.rightX" :y1="plot.baseY" :y2="plot.baseY" class="axis-line" />
      <polyline :points="plot.polyline" class="series-line" />
      <text
        v-for="tick in plot.yTicks"
        :key="`ly-${tick.y}`"
        :x="plot.leftX - 8"
        :y="tick.y + 4"
        text-anchor="end"
        class="tick-label"
      >{{ tick.label }}</text>
      <text
        v-for="tick in plot.xTicks"
        :key="`lx-${tick.x}`"
        :x="tick.x"
        :y="plot.baseY + 18"
        text-anchor="middle"
        class="tick-label"
      >{{ tick.label }}</text>
      <text :x="plot.leftX - 48" :y="plot.topY + 12" class="axis-title">{{ series.yLabel }}</text>
    </svg>
  </div>
</template>

<style scoped>
.chart-wrap {
  width: 100%;
  overflow-x: auto;
}

.chart {
  width: 100%;
  min-width: 320px;
  height: auto;
  display: block;
}

.grid-line {
  stroke: var(--border);
  stroke-width: 1;
  stroke-dasharray: 3 4;
}

.axis-line {
  stroke: var(--border-strong);
  stroke-width: 1.2;
}

.series-line {
  fill: none;
  stroke: var(--accent);
  stroke-width: 2.4;
  stroke-linejoin: round;
  stroke-linecap: round;
}

.tick-label {
  font-size: 11px;
  fill: var(--text-dim);
}

.axis-title {
  font-size: 11px;
  fill: var(--text-dim);
}
</style>