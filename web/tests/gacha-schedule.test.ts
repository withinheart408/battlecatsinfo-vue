import { describe, expect, it } from 'vitest'
import {
  buildGachaPeriods,
  formatGachaCountdown,
  formatGachaPeriodRange,
  parseGachaHistoryPeriod,
  pickGachaSchedule,
  resolveGachaSchedule,
  type GachaScheduleOverride,
} from '@/lib/gachaSchedule'

const at = (iso: string) => Date.parse(iso)

describe('parseGachaHistoryPeriod', () => {
  it('parses full-date ranges as whole UTC+8 days', () => {
    const period = parseGachaHistoryPeriod('2026/7/11-2026/7/20 超極貓咪祭,NEW孤月騎士路諾斯')
    expect(period).not.toBeNull()
    expect(period!.start).toBe(at('2026-07-11T00:00:00+08:00'))
    expect(period!.end).toBe(at('2026-07-20T23:59:59+08:00'))
  })

  it('parses omitted end year/month, tildes and explicit times', () => {
    const a = parseGachaHistoryPeriod('2026/2/20(11:00)~3/13(10:59) 情人節淑女們')
    expect(a!.start).toBe(at('2026-02-20T11:00:00+08:00'))
    expect(a!.end).toBe(at('2026-03-13T10:59:59+08:00'))

    const b = parseGachaHistoryPeriod('2019/7/18~2019/7/21(15:00) 某某轉蛋')
    expect(b!.end).toBe(at('2019-07-21T15:00:59+08:00'))

    const c = parseGachaHistoryPeriod('2015/11/4~2015/11/8紅色破壞者')
    expect(c!.start).toBe(at('2015-11-04T00:00:00+08:00'))
    expect(c!.end).toBe(at('2015-11-08T23:59:59+08:00'))
  })

  it('handles Chinese time qualifiers and 24:00', () => {
    const midnight = parseGachaHistoryPeriod('2026/1/1(凌晨0:00)-2026/1/6 超級貓咪祭')
    expect(midnight!.start).toBe(at('2026-01-01T00:00:00+08:00'))

    const evening = parseGachaHistoryPeriod('2024/12/30-2024/12/31(晚上23:59) 貓咪祭')
    expect(evening!.end).toBe(at('2024-12-31T23:59:59+08:00'))

    const endOfDay = parseGachaHistoryPeriod('2017/4/11~2017/4/13(結束時間為24:00) 貓咪祭')
    expect(endOfDay!.end).toBe(at('2017-04-14T00:00:00+08:00'))
  })

  it('ignores lines without a valid date range', () => {
    expect(parseGachaHistoryPeriod('貓咪祭')).toBeNull()
    expect(parseGachaHistoryPeriod('2026/13/1-2026/13/2 壞資料')).toBeNull()
    expect(parseGachaHistoryPeriod('2026/7/20-2026/7/11 反序')).toBeNull()
  })
})

describe('gacha schedule resolution', () => {
  const overrides: Record<string, GachaScheduleOverride[]> = {
    Demo: [
      {
        start: '2026-12-14T11:00:00+08:00',
        end: '2026-12-28T10:59:59+08:00',
      },
    ],
  }

  it('uses local overrides and dedupes identical history periods', () => {
    const periods = buildGachaPeriods('Demo', ['2026/7/1-2026/7/5 舊檔'], overrides)
    expect(periods).toHaveLength(2)
    expect(periods.some(p => p.source === 'override')).toBe(true)
    expect(periods.some(p => p.source === 'history')).toBe(true)

    const duplicate = buildGachaPeriods(
      'Demo',
      ['2026/12/14(11:00)-2026/12/28(10:59) 同一檔'],
      overrides,
    )
    expect(duplicate).toHaveLength(1)
    expect(duplicate[0].source).toBe('override')
  })

  it('prefers active over upcoming and picks the latest ended period otherwise', () => {
    const withOverride = buildGachaPeriods(
      'Demo',
      ['2026/1/1-2026/1/5 第一檔'],
      overrides,
    )
    expect(pickGachaSchedule(withOverride, at('2026-12-22T12:00:00+08:00'))!.status).toBe('active')
    expect(pickGachaSchedule(withOverride, at('2026-12-14T10:59:59+08:00'))!.status).toBe('upcoming')

    const pastOnly = buildGachaPeriods(
      'PastOnly',
      ['2026/1/1-2026/1/5 第一檔', '2026/3/1-2026/3/5 第二檔'],
      {},
    )
    const ended = pickGachaSchedule(pastOnly, at('2026-08-01T00:00:00+08:00'))!
    expect(ended.status).toBe('ended')
    expect(ended.start).toBe(at('2026-03-01T00:00:00+08:00'))
  })

  it('resolves the current Christmas pool from the local override', () => {
    const schedule = resolveGachaSchedule(
      'Demo',
      ['2025/12/15-2025/12/29 聖誕美少女'],
      at('2026-12-22T21:00:00+08:00'),
      overrides,
    )
    expect(schedule).toMatchObject({
      status: 'active',
      start: at('2026-12-14T11:00:00+08:00'),
      end: at('2026-12-28T10:59:59+08:00'),
    })
  })
})

describe('gacha countdown formatting', () => {
  it('formats compact and precise remaining durations', () => {
    expect(formatGachaCountdown(45_000)).toBe('45 秒')
    expect(formatGachaCountdown(90_000)).toBe('1 分 30 秒')
    expect(formatGachaCountdown(3 * 3600_000 + 5 * 60_000)).toBe('3 小時 5 分')
    expect(formatGachaCountdown(5 * 86400_000 + 13 * 3600_000)).toBe('5 天 13 小時')
    expect(formatGachaCountdown(5 * 86400_000 + 13 * 3600_000 + 2 * 60_000 + 9_000, true)).toBe(
      '5 天 13 小時 2 分 09 秒',
    )
    expect(formatGachaCountdown(-5000)).toBe('0 秒')
  })

  it('formats date-only and minute-precision ranges in UTC+8', () => {
    expect(
      formatGachaPeriodRange(
        at('2026-07-11T00:00:00+08:00'),
        at('2026-07-20T23:59:59+08:00'),
      ),
    ).toBe('2026/7/11 – 2026/7/20')
    expect(
      formatGachaPeriodRange(
        at('2026-12-14T11:00:00+08:00'),
        at('2026-12-28T10:59:59+08:00'),
      ),
    ).toBe('2026/12/14 11:00 – 2026/12/28 10:59')
  })
})