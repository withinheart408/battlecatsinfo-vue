<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { optImage } from '@/lib/images'
import {
  buildTodayCalendar,
  formatClock,
  formatRange,
  formatRemaining,
  groupByCategory,
  minutesOfDay,
  progressForEvent,
  startOfLocalDay,
  statusForEvent,
  toDateKey,
  unitHref,
  versionLabel,
  type EventStatus,
  type GameVersion,
  type ScheduleEvent,
} from '@/lib/todayEvents'

type TimedStatus = EventStatus | 'scheduled'

interface TimedEntry {
  event: ScheduleEvent
  status: TimedStatus
}

interface HighlightChip {
  label: string
  tone: 'accent' | 'gold' | 'blue' | 'purple' | 'red' | 'green' | 'muted'
}

const version = ref<GameVersion>('tw')
const now = ref(new Date())
const selected = ref(startOfLocalDay(new Date()))
const showEnded = ref(false)
let timer: ReturnType<typeof setInterval> | undefined

const todayKey = computed(() => toDateKey(now.value))
const selectedKey = computed(() => toDateKey(selected.value))
const isToday = computed(() => selectedKey.value === todayKey.value)
const nowMinutes = computed(() => minutesOfDay(now.value))
const clockLabel = computed(() => formatClock(nowMinutes.value))

const calendar = computed(() => buildTodayCalendar(selected.value, version.value))
const categoryGroups = computed(() => groupByCategory(calendar.value.allDay))

const timedView = computed<TimedEntry[]>(() =>
  calendar.value.timed.map(event => ({
    event,
    status: isToday.value ? statusForEvent(event, nowMinutes.value) : 'scheduled',
  })),
)
const activeTimed = computed(() => timedView.value.filter(entry => entry.status === 'active'))
const openTimed = computed(() => timedView.value.filter(entry => entry.status !== 'ended'))
const endedTimed = computed(() => timedView.value.filter(entry => entry.status === 'ended'))
const nextTimed = computed(
  () => timedView.value.find(entry => entry.status === 'upcoming') ?? null,
)
const showEndedToggle = computed(
  () => isToday.value && endedTimed.value.length > 0 && openTimed.value.length > 0,
)
const visibleTimed = computed<TimedEntry[]>(() => {
  if (!isToday.value) return timedView.value
  if (showEnded.value || openTimed.value.length === 0) return timedView.value
  return openTimed.value
})

const timelineSummary = computed(() => {
  if (!isToday.value) return `${calendar.value.timed.length} 個限時時段`
  const activeCount = activeTimed.value.length
  const next = nextTimed.value
  if (activeCount > 0 && next) {
    return `${activeCount} 場進行中 · 下一場 ${formatClock(next.event.start ?? 0)}`
  }
  if (activeCount > 0) return `${activeCount} 場進行中`
  if (next) {
    return `下一場 ${formatClock(next.event.start ?? 0)}・${next.event.title}`
  }
  return calendar.value.timed.length > 0 ? '今日限時時段已結束' : '今日無限時時段'
})

const highlightChips = computed<HighlightChip[]>(() => {
  const cal = calendar.value
  const chips: HighlightChip[] = []
  if (cal.day === 22) {
    chips.push({ label: '貓咪紀念日・寶物嘉年華全天', tone: 'gold' })
  }
  if (cal.weekday === 3) {
    chips.push({ label: '水曜貓咪日', tone: 'green' })
  }
  const brawl = cal.allDay.find(event => event.category === '大亂鬥')
  if (brawl) chips.push({ label: brawl.title, tone: 'purple' })
  const dual = cal.allDay.find(event => event.category === '雙渦關卡')
  if (dual) chips.push({ label: `雙渦：${dual.title}`, tone: 'blue' })
  const isFestival = cal.allDay.some(event => event.title.startsWith('狂亂祭'))
  if (isFestival) chips.push({ label: '狂亂祭', tone: 'gold' })
  const ranku = cal.allDay.find(
    event => event.category === '狂亂關卡' && event.title.includes('降臨'),
  )
  if (ranku && !isFestival) chips.push({ label: ranku.title.replace('降臨', ''), tone: 'gold' })
  const advents = cal.allDay.filter(event => event.category === '降臨關卡')
  for (const advent of advents.slice(0, 2)) {
    chips.push({
      label: `${advent.tier ?? '降臨'}：${advent.title}`,
      tone: 'red',
    })
  }
  if (advents.length > 2) {
    chips.push({ label: `另有 ${advents.length - 2} 場降臨`, tone: 'red' })
  }
  if (chips.length === 0) {
    chips.push({
      label: `全天 ${cal.allDay.length} 項・限時 ${cal.timed.length} 時段`,
      tone: 'accent',
    })
  }
  return chips.slice(0, 5)
})

function toneClass(category: string): string {
  switch (category) {
    case '寶物嘉年華':
      return 'tone-gold'
    case '降臨關卡':
      return 'tone-red'
    case '漩渦關卡':
    case '雙渦關卡':
      return 'tone-blue'
    case '狂亂關卡':
      return 'tone-purple'
    case '貓薄荷關卡':
      return 'tone-green'
    case '季節活動（約略）':
      return 'tone-muted'
    default:
      return 'tone-accent'
  }
}

function hasMeta(event: ScheduleEvent): boolean {
  return Boolean(event.reward || event.rewardIcon || event.related?.length)
}

function shiftDay(delta: number) {
  const current = selected.value
  selected.value = startOfLocalDay(
    new Date(current.getFullYear(), current.getMonth(), current.getDate() + delta),
  )
}

function goToday() {
  now.value = new Date()
  selected.value = startOfLocalDay(now.value)
}

function selectVersion(next: GameVersion) {
  version.value = next
}

watch(todayKey, (_nextKey, oldKey) => {
  if (oldKey && selectedKey.value === oldKey) {
    selected.value = startOfLocalDay(now.value)
  }
})

watch(selectedKey, () => {
  showEnded.value = false
})

onMounted(() => {
  timer = setInterval(() => {
    now.value = new Date()
  }, 20_000)
})

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})
</script>

<template>
  <div class="container today-view">
    <section class="today-hero panel">
      <div class="hero-main">
        <p class="eyebrow">今日活動日曆 · TODAY'S SCHEDULE</p>
        <div class="date-line">
          <h1>{{ calendar.dateLabel }}</h1>
          <span class="weekday-pill">{{ calendar.weekdayLabel }}</span>
          <span v-if="isToday" class="today-pill">今天</span>
        </div>
        <p class="hero-sub">
          {{ calendar.year }} 年 ·
          <template v-if="isToday">現在 {{ clockLabel }}（每 20 秒自動更新）</template>
          <template v-else>查看當日活動；按「回到今天」可恢復即時狀態</template>
        </p>
        <div class="highlights" aria-label="今日重點">
          <span
            v-for="chip in highlightChips"
            :key="chip.label"
            class="highlight-chip"
            :class="`tone-${chip.tone}`"
          >
            {{ chip.label }}
          </span>
        </div>
      </div>

      <div class="hero-controls">
        <div class="version-wrap">
          <div class="version-switch" role="group" aria-label="遊戲版本（影響狂亂與洗腦貓日期）">
            <button
              type="button"
              :class="{ active: version === 'tw' }"
              :aria-pressed="version === 'tw'"
              @click="selectVersion('tw')"
            >
              {{ versionLabel('tw') }}
            </button>
            <button
              type="button"
              :class="{ active: version === 'jp' }"
              :aria-pressed="version === 'jp'"
              @click="selectVersion('jp')"
            >
              {{ versionLabel('jp') }}
            </button>
          </div>
          <p class="version-note">只影響狂亂／洗腦貓開眼日期</p>
        </div>
        <div class="date-nav" aria-label="切換日期">
          <button type="button" class="nav-btn nav-arrow" aria-label="前一天" @click="shiftDay(-1)">
            ‹
          </button>
          <button type="button" class="nav-btn" :disabled="isToday" @click="goToday">
            回到今天
          </button>
          <button type="button" class="nav-btn nav-arrow" aria-label="後一天" @click="shiftDay(1)">
            ›
          </button>
        </div>
      </div>
    </section>

    <section class="timeline-section" aria-labelledby="timed-heading">
      <div class="section-head">
        <h2 id="timed-heading">
          限時時段
          <span class="count-pill">{{ calendar.timed.length }}</span>
        </h2>
        <p class="section-summary">{{ timelineSummary }}</p>
      </div>

      <div v-if="calendar.timed.length === 0" class="panel empty-state">
        這一天沒有固定限時時段，請參考下方的全天活動。
      </div>
      <div v-else class="timeline-panel panel">
        <article
          v-for="entry in visibleTimed"
          :key="entry.event.id"
          class="timeline-row"
          :class="[`status-${entry.status}`, { 'is-active': entry.status === 'active' }]"
        >
          <div class="time-col">
            <strong class="time-range">{{ formatRange(entry.event) }}</strong>
            <template v-if="isToday && entry.status !== 'scheduled'">
              <span v-if="entry.status === 'active'" class="status-pill active">進行中</span>
              <span v-else-if="entry.status === 'upcoming'" class="status-pill upcoming">
                即將開始
              </span>
              <span v-else class="status-pill ended">已結束</span>
              <span
                v-if="entry.status === 'active' && entry.event.end !== undefined"
                class="time-hint"
              >
                剩 {{ formatRemaining(entry.event.end - nowMinutes) }}
              </span>
              <span
                v-else-if="entry.status === 'upcoming' && entry.event.start !== undefined"
                class="time-hint"
              >
                {{ formatRemaining(entry.event.start - nowMinutes) }} 後
              </span>
            </template>
          </div>

          <div class="event-main">
            <div class="event-head">
              <span class="cat-chip" :class="toneClass(entry.event.category)">
                {{ entry.event.category }}
              </span>
              <RouterLink v-if="entry.event.href" :to="entry.event.href" class="event-title">
                {{ entry.event.title }}
              </RouterLink>
              <span v-else class="event-title">{{ entry.event.title }}</span>
            </div>
            <p v-if="entry.event.detail" class="event-detail">{{ entry.event.detail }}</p>
            <div v-if="hasMeta(entry.event)" class="event-meta">
              <span v-if="entry.event.reward && !entry.event.rewardIcon" class="reward">
                獎勵：
                <RouterLink
                  v-if="entry.event.rewardUnit"
                  :to="unitHref(entry.event.rewardUnit)"
                  class="inline-link"
                >
                  {{ entry.event.reward }}
                </RouterLink>
                <template v-else>{{ entry.event.reward }}</template>
              </span>
              <span v-if="entry.event.rewardIcon" class="reward-icon">
                <img
                  :src="optImage(entry.event.rewardIcon)"
                  :alt="entry.event.reward ?? ''"
                  width="24"
                  height="24"
                  loading="lazy"
                />
                <span v-if="entry.event.reward">獎勵：{{ entry.event.reward }}</span>
              </span>
              <RouterLink
                v-for="link in entry.event.related"
                :key="link.href"
                :to="link.href"
                class="related-link"
              >
                {{ link.label }} →
              </RouterLink>
            </div>
            <div
              v-if="
                isToday &&
                entry.status === 'active' &&
                entry.event.start !== undefined &&
                entry.event.end !== undefined
              "
              class="progress-track"
              aria-hidden="true"
            >
              <span :style="{ width: `${progressForEvent(entry.event, nowMinutes)}%` }" />
            </div>
          </div>
        </article>

        <div v-if="showEndedToggle" class="toggle-row">
          <button type="button" class="toggle-ended" @click="showEnded = !showEnded">
            {{ showEnded ? '收起已結束時段' : `顯示已結束時段（${endedTimed.length}）` }}
          </button>
        </div>
      </div>
    </section>

    <section class="all-day-section" aria-labelledby="allday-heading">
      <div class="section-head">
        <h2 id="allday-heading">
          全天開放
          <span class="count-pill">{{ calendar.allDay.length }}</span>
        </h2>
        <p class="section-summary">依活動分類；點擊標題可跳到關卡或貓咪詳細</p>
      </div>

      <div v-if="categoryGroups.length === 0" class="panel empty-state">這一天沒有全天活動。</div>
      <div v-else class="day-grid">
        <article v-for="group in categoryGroups" :key="group.category" class="day-card panel">
          <header class="day-card-head">
            <h3>
              <span class="cat-dot" :class="toneClass(group.category)" aria-hidden="true"></span>
              {{ group.category }}
            </h3>
            <span class="count-pill">{{ group.items.length }}</span>
          </header>
          <ul class="event-list">
            <li v-for="event in group.items" :key="event.id" class="event-row">
              <div class="event-head">
                <span v-if="event.tier" class="tier-chip">{{ event.tier }}</span>
                <RouterLink v-if="event.href" :to="event.href" class="event-title">
                  {{ event.title }}
                </RouterLink>
                <span v-else class="event-title">{{ event.title }}</span>
                <span v-if="event.version" class="version-chip">{{ versionLabel(event.version) }}</span>
              </div>
              <p v-if="event.detail" class="event-detail">{{ event.detail }}</p>
              <div v-if="hasMeta(event)" class="event-meta">
                <span v-if="event.reward" class="reward">
                  獎勵：
                  <RouterLink
                    v-if="event.rewardUnit"
                    :to="unitHref(event.rewardUnit)"
                    class="inline-link"
                  >
                    {{ event.reward }}
                  </RouterLink>
                  <template v-else>{{ event.reward }}</template>
                </span>
                <RouterLink
                  v-for="link in event.related"
                  :key="link.href"
                  :to="link.href"
                  class="related-link"
                >
                  {{ link.label }} →
                </RouterLink>
              </div>
            </li>
          </ul>
        </article>
      </div>
    </section>

    <section
      v-if="calendar.seasonal.length > 0"
      class="seasonal-section"
      aria-labelledby="seasonal-heading"
    >
      <div class="section-head">
        <h2 id="seasonal-heading">
          期間限定活動
          <span class="count-pill">{{ calendar.seasonal.length }}</span>
        </h2>
        <p class="section-summary">約略時段，實際以遊戲內公告為準</p>
      </div>
      <div class="seasonal-panel panel">
        <div v-for="event in calendar.seasonal" :key="event.id" class="seasonal-item">
          <RouterLink v-if="event.href" :to="event.href" class="event-title">
            {{ event.title }}
          </RouterLink>
          <span v-else class="event-title">{{ event.title }}</span>
          <span class="seasonal-detail">{{ event.detail }}</span>
        </div>
      </div>
    </section>

    <footer class="today-footer panel">
      <div>
        <strong>資料說明</strong>
        <p class="muted small">
          整理自舊站「關卡表」的固定日程；貓咪塔、超生命體強襲、降臨祭、活動全明星與合作活動等不定期內容未列入，請以遊戲內日程與公告為準。完整舊版關卡表可從「舊版網站」進入。
        </p>
      </div>
      <div class="footer-links">
        <RouterLink to="/stage" class="link-btn">關卡資訊</RouterLink>
        <RouterLink to="/gachas" class="link-btn">轉蛋一覽</RouterLink>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.today-view {
  padding-bottom: 0.5rem;
}

.today-hero {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1.25rem;
  padding: clamp(1.15rem, 0.9rem + 1.4vw, 1.8rem);
  margin-bottom: 1.4rem;
  background:
    radial-gradient(900px 300px at 100% -30%, var(--accent-soft), transparent 65%),
    var(--surface);
  overflow: hidden;
}

.hero-main {
  min-width: 0;
}

.eyebrow {
  margin: 0 0 0.3rem;
  color: var(--accent-strong);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.16em;
}

.date-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.55rem;
}

.date-line h1 {
  margin: 0;
  font-size: clamp(1.7rem, 1.35rem + 1.8vw, 2.4rem);
  letter-spacing: -0.02em;
  line-height: 1.15;
}

.weekday-pill,
.today-pill {
  display: inline-flex;
  align-items: center;
  padding: 0.18rem 0.62rem;
  border-radius: 999px;
  font-size: 0.82rem;
  font-weight: 700;
}

.weekday-pill {
  color: var(--accent-strong);
  background: var(--accent-soft);
}

.today-pill {
  color: var(--warn);
  background: rgba(217, 155, 23, 0.16);
}

.hero-sub {
  margin: 0.45rem 0 0.85rem;
  color: var(--text-dim);
  font-size: 0.88rem;
}

.highlights {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.highlight-chip {
  display: inline-flex;
  align-items: center;
  padding: 0.25rem 0.58rem;
  border: 1px solid transparent;
  border-radius: 999px;
  font-size: 0.76rem;
  font-weight: 600;
  line-height: 1.4;
}

.hero-controls {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.7rem;
  flex-shrink: 0;
}

.version-wrap {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.28rem;
}

.version-switch {
  display: inline-flex;
  padding: 3px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--surface-2);
}

.version-switch button {
  padding: 0.32rem 0.65rem;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--text-dim);
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.version-switch button.active {
  background: var(--surface);
  color: var(--accent-strong);
  box-shadow: var(--shadow-sm);
}

.version-note {
  margin: 0;
  color: var(--text-dim);
  font-size: 0.7rem;
}

.date-nav {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.nav-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 34px;
  padding: 0 0.7rem;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--surface);
  color: var(--text);
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.nav-btn:hover:not(:disabled) {
  border-color: var(--accent);
  color: var(--accent-strong);
}

.nav-btn:disabled {
  opacity: 0.42;
  cursor: default;
}

.nav-arrow {
  width: 34px;
  padding: 0;
  font-size: 1.1rem;
  line-height: 1;
}

.section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.3rem 0.8rem;
  margin: 1.45rem 0 0.65rem;
}

.section-head h2 {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  margin: 0;
  font-size: 1.08rem;
}

.section-summary {
  margin: 0;
  color: var(--text-dim);
  font-size: 0.78rem;
}

.count-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.35rem;
  padding: 0.08rem 0.42rem;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--surface-2);
  color: var(--text-dim);
  font-size: 0.7rem;
  font-weight: 700;
  line-height: 1.4;
}

.empty-state {
  padding: 1.1rem;
  color: var(--text-dim);
  font-size: 0.88rem;
}

.timeline-panel {
  padding: 0.15rem 0.85rem;
}

.timeline-row {
  display: grid;
  grid-template-columns: 7.4rem minmax(0, 1fr);
  gap: 0.75rem;
  padding: 0.72rem 0;
  border-bottom: 1px solid var(--border);
}

.timeline-row:last-of-type {
  border-bottom: 0;
}

.timeline-row.status-ended {
  opacity: 0.55;
}

.timeline-row.is-active {
  margin: 0.2rem -0.45rem;
  padding: 0.78rem 0.45rem;
  border-bottom-color: transparent;
  border-radius: 10px;
  background: linear-gradient(90deg, var(--accent-soft), transparent 72%);
  box-shadow: inset 3px 0 0 var(--accent);
}

.time-col {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.16rem;
}

.time-range {
  font-size: 0.9rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.01em;
}

.status-pill {
  display: inline-flex;
  padding: 0.06rem 0.4rem;
  border-radius: 999px;
  font-size: 0.66rem;
  font-weight: 700;
  line-height: 1.5;
}

.status-pill.active {
  background: var(--accent);
  color: var(--accent-contrast);
}

.status-pill.upcoming {
  background: var(--surface-2);
  color: var(--text-dim);
}

.status-pill.ended {
  padding-inline: 0;
  color: var(--text-dim);
}

.time-hint {
  color: var(--text-dim);
  font-size: 0.68rem;
}

.event-main,
.event-row {
  min-width: 0;
}

.event-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.35rem 0.42rem;
}

.event-title {
  color: var(--text);
  font-size: 0.94rem;
  font-weight: 700;
  line-height: 1.4;
}

a.event-title:hover {
  color: var(--accent);
  text-decoration: none;
}

.cat-chip {
  display: inline-flex;
  align-items: center;
  padding: 0.08rem 0.42rem;
  border-radius: 6px;
  font-size: 0.68rem;
  font-weight: 700;
  line-height: 1.5;
}

.cat-chip.tone-accent {
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.cat-chip.tone-gold {
  background: rgba(217, 155, 23, 0.15);
  color: var(--warn);
}

.cat-chip.tone-red {
  background: var(--danger-soft);
  color: var(--danger);
}

.cat-chip.tone-blue {
  background: rgba(43, 108, 176, 0.14);
  color: #2b6cb0;
}

.cat-chip.tone-purple {
  background: rgba(107, 70, 193, 0.14);
  color: #6b46c1;
}

.cat-chip.tone-green {
  background: rgba(47, 133, 90, 0.15);
  color: #2f855a;
}

.cat-chip.tone-muted {
  background: var(--surface-2);
  color: var(--text-dim);
}

:root.dark .cat-chip.tone-blue {
  color: #8ab9f0;
}

:root.dark .cat-chip.tone-purple {
  color: #b79cf2;
}

:root.dark .cat-chip.tone-green {
  color: #86d4a7;
}

.highlight-chip.tone-accent {
  border-color: color-mix(in srgb, var(--accent) 28%, transparent);
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.highlight-chip.tone-gold {
  border-color: rgba(217, 155, 23, 0.3);
  background: rgba(217, 155, 23, 0.14);
  color: var(--warn);
}

.highlight-chip.tone-blue {
  border-color: rgba(43, 108, 176, 0.28);
  background: rgba(43, 108, 176, 0.12);
  color: #2b6cb0;
}

.highlight-chip.tone-purple {
  border-color: rgba(107, 70, 193, 0.28);
  background: rgba(107, 70, 193, 0.12);
  color: #6b46c1;
}

.highlight-chip.tone-red {
  border-color: color-mix(in srgb, var(--danger) 30%, transparent);
  background: var(--danger-soft);
  color: var(--danger);
}

.highlight-chip.tone-green {
  border-color: rgba(47, 133, 90, 0.28);
  background: rgba(47, 133, 90, 0.12);
  color: #2f855a;
}

.highlight-chip.tone-muted {
  border-color: var(--border);
  background: var(--surface-2);
  color: var(--text-dim);
}

:root.dark .highlight-chip.tone-blue {
  color: #8ab9f0;
}

:root.dark .highlight-chip.tone-purple {
  color: #b79cf2;
}

:root.dark .highlight-chip.tone-green {
  color: #86d4a7;
}

.tier-chip,
.version-chip {
  display: inline-flex;
  align-items: center;
  padding: 0.05rem 0.38rem;
  border-radius: 6px;
  font-size: 0.68rem;
  font-weight: 700;
  line-height: 1.5;
}

.tier-chip {
  background: var(--danger-soft);
  color: var(--danger);
}

.version-chip {
  border: 1px solid var(--border);
  background: var(--surface-2);
  color: var(--text-dim);
}

.event-detail {
  margin: 0.22rem 0 0;
  color: var(--text-dim);
  font-size: 0.82rem;
  line-height: 1.55;
  overflow-wrap: anywhere;
}

.event-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem 0.75rem;
  margin-top: 0.32rem;
  color: var(--text-dim);
  font-size: 0.76rem;
}

.reward {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.1rem;
}

.inline-link {
  font-weight: 600;
}

.related-link {
  font-size: 0.76rem;
  font-weight: 600;
}

.reward-icon {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
}

.reward-icon img {
  width: 22px;
  height: 22px;
  object-fit: contain;
}

.progress-track {
  height: 4px;
  margin-top: 0.55rem;
  border-radius: 999px;
  background: var(--bg-soft);
  overflow: hidden;
}

.progress-track span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--accent);
  transition: width 0.4s linear;
}

.toggle-row {
  padding: 0.55rem 0 0.35rem;
  border-top: 1px solid var(--border);
  text-align: center;
}

.toggle-ended {
  padding: 0.32rem 0.75rem;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--surface-2);
  color: var(--text-dim);
  font-size: 0.76rem;
  font-weight: 600;
  cursor: pointer;
}

.toggle-ended:hover {
  border-color: var(--accent);
  color: var(--accent-strong);
}

.day-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 330px), 1fr));
  gap: 0.85rem;
  align-items: start;
}

.day-card {
  min-width: 0;
  padding: 0.85rem 0.95rem;
}

.day-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.45rem;
  margin-bottom: 0.55rem;
}

.day-card-head h3 {
  display: flex;
  align-items: center;
  gap: 0.42rem;
  margin: 0;
  font-size: 0.95rem;
}

.cat-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--accent);
  flex-shrink: 0;
}

.cat-dot.tone-gold {
  background: var(--gold);
}

.cat-dot.tone-red {
  background: var(--danger);
}

.cat-dot.tone-blue {
  background: #2b6cb0;
}

.cat-dot.tone-purple {
  background: #6b46c1;
}

.cat-dot.tone-green {
  background: #2f855a;
}

.cat-dot.tone-muted {
  background: var(--text-dim);
}

.event-list {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.event-row + .event-row {
  padding-top: 0.65rem;
  border-top: 1px dashed var(--border);
}

.seasonal-panel {
  padding: 0.15rem 0.95rem;
}

.seasonal-item {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.15rem 0.7rem;
  padding: 0.6rem 0;
  border-bottom: 1px dashed var(--border);
}

.seasonal-item:last-child {
  border-bottom: 0;
}

.seasonal-detail {
  color: var(--text-dim);
  font-size: 0.78rem;
}

.today-footer {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.8rem 1.2rem;
  margin-top: 1.5rem;
  padding: 0.95rem 1.05rem;
}

.today-footer p {
  max-width: 68ch;
  margin: 0.25rem 0 0;
  line-height: 1.55;
}

.footer-links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
}

.link-btn {
  display: inline-flex;
  align-items: center;
  padding: 0.42rem 0.75rem;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--surface-2);
  color: var(--text);
  font-size: 0.8rem;
  font-weight: 600;
}

.link-btn:hover {
  border-color: var(--accent);
  color: var(--accent-strong);
  text-decoration: none;
}

@media (max-width: 720px) {
  .today-hero {
    flex-direction: column;
    gap: 0.85rem;
  }

  .hero-controls {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    width: 100%;
  }

  .version-wrap {
    align-items: flex-start;
  }

  .version-note {
    display: none;
  }

  .section-head {
    margin-top: 1.15rem;
  }

  .timeline-panel {
    padding: 0.1rem 0.7rem;
  }

  .timeline-row {
    grid-template-columns: 4.9rem minmax(0, 1fr);
    gap: 0.55rem;
  }

  .timeline-row.is-active {
    margin-inline: -0.35rem;
    padding-inline: 0.35rem;
  }

  .time-range {
    font-size: 0.82rem;
  }

  .event-title {
    font-size: 0.9rem;
  }

  .day-card {
    padding: 0.75rem 0.8rem;
  }
}
</style>