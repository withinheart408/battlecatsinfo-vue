import { describe, expect, it } from 'vitest'
import {
  buildTodayCalendar,
  formatClock,
  formatRange,
  formatRemaining,
  groupByCategory,
  progressForEvent,
  statusForEvent,
  type ScheduleEvent,
} from '@/lib/todayEvents'

const localDate = (y: number, m: number, d: number) => new Date(y, m - 1, d)

function titles(events: ScheduleEvent[]): string[] {
  return events.map(event => event.title)
}

describe('today event formatting helpers', () => {
  it('formats clock, ranges and remaining durations', () => {
    expect(formatClock(0)).toBe('00:00')
    expect(formatClock(8 * 60)).toBe('08:00')
    expect(formatClock(1440)).toBe('24:00')
    expect(formatClock(24 * 60 + 30)).toBe('24:00')
    expect(formatRange({ start: 8 * 60, end: 9 * 60 })).toBe('08:00–09:00')
    expect(formatRange({})).toBe('全天')
    expect(formatRemaining(45)).toBe('45 分')
    expect(formatRemaining(60)).toBe('1 小時')
    expect(formatRemaining(135)).toBe('2 小時 15 分')
    expect(formatRemaining(-5)).toBe('0 分')
  })

  it('computes event status with exclusive end boundary', () => {
    const event = { start: 8 * 60, end: 9 * 60 }
    expect(statusForEvent(event, 7 * 60 + 59)).toBe('upcoming')
    expect(statusForEvent(event, 8 * 60)).toBe('active')
    expect(statusForEvent(event, 8 * 60 + 59)).toBe('active')
    expect(statusForEvent(event, 9 * 60)).toBe('ended')
    expect(statusForEvent({}, 12 * 60)).toBe('allday')
  })

  it('computes clamped progress within a time slot', () => {
    const event = { start: 8 * 60, end: 9 * 60 }
    expect(progressForEvent(event, 7 * 60)).toBe(0)
    expect(progressForEvent(event, 8 * 60 + 30)).toBe(50)
    expect(progressForEvent(event, 10 * 60)).toBe(100)
    expect(progressForEvent({}, 10 * 60)).toBe(0)
  })
})

describe('buildTodayCalendar', () => {
  it('assembles a regular Tuesday (2026-12-22) with treasure day, advents and slots', () => {
    const calendar = buildTodayCalendar(localDate(2026, 12, 22), 'tw')
    expect(calendar.dateKey).toBe('2026-12-22')
    expect(calendar.weekday).toBe(2)
    expect(calendar.weekdayLabel).toBe('星期二')
    expect(calendar.dateLabel).toBe('12月22日')

    const allTitles = titles(calendar.allDay)
    expect(allTitles).toContain('貓咪紀念日寶物嘉年華')
    expect(allTitles).toContain('斷罪天使海蝶降臨')
    expect(allTitles).toContain('死靈妖精海蝶降臨')
    expect(allTitles).toContain('超拳獸超派噴噴大降臨')
    expect(allTitles).toContain('開眼輪輪貓來襲！')
    expect(allTitles).toContain('風渦：緊急暴風警報')
    expect(allTitles).toContain('屍渦：滾死樂團')
    expect(allTitles).toContain('星期二關卡')
    expect(allTitles).toContain('進化的貓薄荷')
    expect(allTitles).not.toContain('水曜貓咪日')

    expect(calendar.timed.map(event => [event.start, event.end])).toEqual([
      [8 * 60, 9 * 60],
      [12 * 60, 13 * 60],
      [12 * 60, 13 * 60],
      [12 * 60, 14 * 60],
      [17 * 60, 18 * 60],
      [19 * 60, 20 * 60],
      [19 * 60, 20 * 60],
      [19 * 60, 21 * 60],
      [21 * 60, 22 * 60],
    ])
    expect(titles(calendar.timed)).toContain('游擊星期二關卡')
    expect(titles(calendar.timed)).toContain('逆襲的河馬將')
    expect(titles(calendar.timed).filter(title => title === '游擊星期二關卡')).toHaveLength(3)
    const mint = calendar.timed.find(event => event.title === '貓薄荷關卡：古代貓薄荷')
    expect(mint?.reward).toBe('古代貓薄荷')
    expect(mint?.rewardIcon).toBe('/img/r/161.png')

    expect(titles(calendar.seasonal)).toEqual(
      expect.arrayContaining(['熱血！滾大球比賽', '第一晚 辛勞的聖誕貓咪']),
    )
  })

  it('adds Wednesday-only cat day and catmint challenge slots', () => {
    const calendar = buildTodayCalendar(localDate(2026, 12, 23), 'tw')
    const allDay = titles(calendar.allDay)
    expect(allDay).toContain('水曜貓咪日')
    expect(allDay).toContain('星期三關卡')
    const challenges = calendar.timed.filter(event => event.title === '貓薄荷挑戰')
    expect(challenges.map(event => [event.start, event.end])).toEqual([
      [8 * 60, 10 * 60],
      [12 * 60, 14 * 60],
      [19 * 60, 21 * 60],
    ])
    expect(titles(calendar.timed)).toContain('逆襲的臉君')
    expect(titles(calendar.allDay)).toContain('第一次的差事')
    expect(titles(calendar.allDay)).toContain('誘惑的交響曲')
  })

  it('switches monthly strike on the 16th boundary', () => {
    const firstHalf = buildTodayCalendar(localDate(2026, 12, 15), 'tw')
    expect(titles(firstHalf.allDay)).toContain('12月強襲！')
    expect(titles(firstHalf.allDay)).not.toContain('續・12月強襲')

    const secondHalf = buildTodayCalendar(localDate(2026, 12, 16), 'tw')
    expect(titles(secondHalf.allDay)).toContain('續・12月強襲')
    expect(titles(secondHalf.allDay)).not.toContain('12月強襲！')
    expect(titles(secondHalf.allDay)).toContain('極惡家族大亂鬥')
  })

  it('handles dual vortex dates, weekend brawls and ranku festivals', () => {
    const dual = buildTodayCalendar(localDate(2026, 12, 13), 'tw')
    expect(titles(dual.allDay)).toContain('超尖端科技')

    const weekend = buildTodayCalendar(localDate(2026, 12, 26), 'tw')
    const weekendTitles = titles(weekend.allDay)
    expect(weekendTitles).toContain('狂亂祭（每月 26 日）')
    expect(weekendTitles).toContain('週末關卡')
    expect(weekendTitles).toContain('小小貓大試煉')
    expect(titles(weekend.timed)).toContain('超終極惡游擊經驗值喵！')
    expect(titles(weekend.seasonal)).toContain('貓咪雪祭')

    const winterBrawl = buildTodayCalendar(localDate(2027, 2, 22), 'tw')
    expect(titles(winterBrawl.allDay)).toContain('大亂鬥 冬季特別活動')
  })

  it('uses different ranku and brainwashed dates for TW and JP versions', () => {
    const tw = buildTodayCalendar(localDate(2026, 12, 21), 'tw')
    expect(titles(tw.allDay)).toContain('狂亂魚貓降臨')
    expect(titles(tw.allDay)).toContain('極惡魚貓降臨')
    expect(titles(tw.allDay)).not.toContain('狂亂蜥蜴貓降臨')

    const jp = buildTodayCalendar(localDate(2026, 12, 21), 'jp')
    expect(titles(jp.allDay)).not.toContain('狂亂魚貓降臨')
    expect(titles(jp.allDay)).not.toContain('極惡魚貓降臨')

    const jp22 = buildTodayCalendar(localDate(2026, 12, 22), 'jp')
    expect(titles(jp22.allDay)).toContain('狂亂蜥蜴貓降臨')
    expect(titles(jp22.allDay)).toContain('極惡蜥蜴貓降臨')
    expect(jp22.allDay.find(event => event.title === '狂亂蜥蜴貓降臨')?.version).toBeUndefined()
  })

  it('builds every day of the year for both versions without duplicate ids', () => {
    for (let offset = 0; offset < 365; offset++) {
      const date = new Date(2026, 0, 1 + offset)
      for (const version of ['tw', 'jp'] as const) {
        const calendar = buildTodayCalendar(date, version)
        expect(calendar.allDay.length, `${calendar.dateKey} ${version}`).toBeGreaterThan(0)
        const ids = [
          ...calendar.allDay,
          ...calendar.timed,
          ...calendar.seasonal,
        ].map(event => event.id)
        expect(new Set(ids).size, `${calendar.dateKey} ${version}`).toBe(ids.length)
      }
    }
  })

  it('keeps all-day events ordered by category and groups them stably', () => {
    const calendar = buildTodayCalendar(localDate(2026, 12, 22), 'tw')
    const groups = groupByCategory(calendar.allDay)
    expect(groups[0].category).toBe('月份關卡')
    expect(groups.map(group => group.category)).toEqual([
      '月份關卡',
      '寶物嘉年華',
      '降臨關卡',
      '漩渦關卡',
      'EX貓開眼',
      '道具關卡',
      '貓薄荷關卡',
    ])
    const allIds = calendar.allDay.map(event => event.id)
    expect(new Set(allIds).size).toBe(allIds.length)
    const timedIds = calendar.timed.map(event => event.id)
    expect(new Set(timedIds).size).toBe(timedIds.length)
  })
})