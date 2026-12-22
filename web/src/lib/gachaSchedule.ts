import {
  GACHA_SCHEDULE_OVERRIDES,
  type GachaScheduleOverride,
} from '@/data/gachaScheduleOverrides'

export type GachaScheduleStatus = 'active' | 'upcoming' | 'ended'

export interface GachaPeriod {
  /** Inclusive start, epoch milliseconds. */
  start: number
  /** Exclusive end, epoch milliseconds. */
  end: number
  source: 'history' | 'override'
}

export interface GachaScheduleState extends GachaPeriod {
  status: GachaScheduleStatus
}

const UTC8_OFFSET_MS = 8 * 60 * 60 * 1000

function utc8(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
): number {
  return Date.UTC(year, month - 1, day, hour - 8, minute, second)
}

function parseTimeLabel(label: string | undefined): { hour: number; minute: number } | null {
  if (!label) return null
  const m = /(\d{1,2}):(\d{2})/.exec(label)
  if (!m) return null
  let hour = Number(m[1])
  const minute = Number(m[2])
  if ((label.includes('晚上') || label.includes('下午')) && hour < 12) hour += 12
  if (label.includes('凌晨') && hour === 12) hour = 0
  return { hour, minute }
}

/**
 * Parses the leading date range of an upstream gacha history line, e.g.
 *   "2026/7/11-2026/7/20 超極貓咪祭,NEW孤月騎士路諾斯"
 *   "2026/2/20(11:00)~3/13(10:59) 情人節淑女們"
 *   "2026/1/1(凌晨0:00)-2026/1/6 超級貓咪祭"
 * Date-only ranges cover the whole day in UTC+8; explicit end times are
 * inclusive to :59 seconds.
 */
export function parseGachaHistoryPeriod(text: string): GachaPeriod | null {
  const m =
    /^\s*(\d{4})\/(\d{1,2})\/(\d{1,2})(?:\s*[（(]([^）)]*)[）)])?\s*[-~～]\s*(?:(\d{4})\/)?(?:(\d{1,2})\/)?(\d{1,2})(?:\s*[（(]([^）)]*)[）)])?/.exec(
      text,
    )
  if (!m) return null
  const startYear = Number(m[1])
  const startMonth = Number(m[2])
  const startDay = Number(m[3])
  const endYear = m[5] ? Number(m[5]) : startYear
  const endMonth = m[6] ? Number(m[6]) : startMonth
  const endDay = Number(m[7])
  if (
    [startMonth, startDay, endMonth, endDay].some(n => n < 1 || n > 31) ||
    startMonth > 12 ||
    endMonth > 12
  ) {
    return null
  }

  const startTime = parseTimeLabel(m[4])
  const endTime = parseTimeLabel(m[8])
  const start = utc8(
    startYear,
    startMonth,
    startDay,
    startTime?.hour ?? 0,
    startTime?.minute ?? 0,
    0,
  )
  const endSecond = endTime && endTime.hour === 24 && endTime.minute === 0 ? 0 : 59
  const end = utc8(
    endYear,
    endMonth,
    endDay,
    endTime?.hour ?? 23,
    endTime?.minute ?? 59,
    endSecond,
  )
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null
  return { start, end, source: 'history' }
}

function parseOverride(period: GachaScheduleOverride): GachaPeriod | null {
  const start = Date.parse(period.start)
  const end = Date.parse(period.end)
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null
  return { start, end, source: 'override' }
}

export function buildGachaPeriods(
  slug: string,
  history?: string[],
  overrides: Record<string, GachaScheduleOverride[]> = GACHA_SCHEDULE_OVERRIDES,
): GachaPeriod[] {
  const periods: GachaPeriod[] = []
  const seen = new Set<string>()
  const push = (period: GachaPeriod | null) => {
    if (!period) return
    const key = `${period.start}:${period.end}`
    if (seen.has(key)) return
    seen.add(key)
    periods.push(period)
  }
  for (const override of overrides[slug] ?? []) push(parseOverride(override))
  for (const line of history ?? []) push(parseGachaHistoryPeriod(line))
  return periods.sort((a, b) => a.start - b.start || a.end - b.end)
}

export function pickGachaSchedule(
  periods: GachaPeriod[],
  nowMs: number,
): GachaScheduleState | null {
  const active = periods
    .filter(p => p.start <= nowMs && nowMs < p.end)
    .sort((a, b) => b.start - a.start)[0]
  if (active) return { ...active, status: 'active' }

  const upcoming = periods
    .filter(p => p.start > nowMs)
    .sort((a, b) => a.start - b.start)[0]
  if (upcoming) return { ...upcoming, status: 'upcoming' }

  const ended = periods
    .filter(p => p.end <= nowMs)
    .sort((a, b) => b.end - a.end)[0]
  if (ended) return { ...ended, status: 'ended' }

  return null
}

export function resolveGachaSchedule(
  slug: string,
  history: string[] | undefined,
  nowMs: number,
  overrides: Record<string, GachaScheduleOverride[]> = GACHA_SCHEDULE_OVERRIDES,
): GachaScheduleState | null {
  return pickGachaSchedule(buildGachaPeriods(slug, history, overrides), nowMs)
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function formatGachaCountdown(remainingMs: number, precise = false): string {
  const total = Math.max(0, Math.ceil(remainingMs / 1000))
  const days = Math.floor(total / 86400)
  const hours = Math.floor((total % 86400) / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60

  if (precise) {
    if (days > 0) return `${days} 天 ${hours} 小時 ${minutes} 分 ${pad2(seconds)} 秒`
    if (hours > 0) return `${hours} 小時 ${minutes} 分 ${pad2(seconds)} 秒`
    if (minutes > 0) return `${minutes} 分 ${pad2(seconds)} 秒`
    return `${seconds} 秒`
  }
  if (days > 0) return `${days} 天 ${hours} 小時`
  if (hours > 0) return `${hours} 小時 ${minutes} 分`
  if (minutes > 0) return `${minutes} 分 ${pad2(seconds)} 秒`
  return `${seconds} 秒`
}

function utc8Parts(ms: number) {
  const d = new Date(ms + UTC8_OFFSET_MS)
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
  }
}

export function formatGachaPeriodRange(start: number, end: number): string {
  const a = utc8Parts(start)
  const b = utc8Parts(end)
  const dateOnly =
    a.hour === 0 && a.minute === 0 && b.hour === 23 && b.minute === 59
  const date = (p: ReturnType<typeof utc8Parts>) => `${p.year}/${p.month}/${p.day}`
  if (dateOnly) return `${date(a)} – ${date(b)}`
  const time = (p: ReturnType<typeof utc8Parts>) => `${pad2(p.hour)}:${pad2(p.minute)}`
  return `${date(a)} ${time(a)} – ${date(b)} ${time(b)}`
}