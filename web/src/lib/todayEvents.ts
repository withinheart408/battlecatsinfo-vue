/**
 * Today's activity schedule, ported from the legacy `template/html/schedule.html`.
 *
 * All rules here are deterministic calendar rules (weekday / day-of-month /
 * fixed time slots). Irregular events such as Cat Towers, Behemoth surges or
 * collabs are intentionally left out and linked to the legacy schedule table.
 */

export type GameVersion = 'tw' | 'jp'

export type EventStatus = 'active' | 'upcoming' | 'ended' | 'allday'

export interface RelatedLink {
  label: string
  href: string
}

export interface ScheduleEvent {
  id: string
  category: string
  title: string
  detail?: string
  href?: string
  related?: RelatedLink[]
  reward?: string
  rewardUnit?: number
  /** For catfruit reward icons, e.g. `/img/r/42.png`. */
  rewardIcon?: string
  /** Difficulty tag such as 極難 / 超極難 / 大降臨. */
  tier?: string
  /** Only show when the selected game version matches. */
  version?: GameVersion
  /** Minutes from local midnight. Both undefined means all-day. */
  start?: number
  end?: number
}

export interface TodayCalendar {
  date: Date
  dateKey: string
  year: number
  month: number
  day: number
  weekday: number
  weekdayLabel: string
  dateLabel: string
  allDay: ScheduleEvent[]
  timed: ScheduleEvent[]
  seasonal: ScheduleEvent[]
}

export const CATEGORY_ORDER = [
  '月份關卡',
  '寶物嘉年華',
  '降臨關卡',
  '雙渦關卡',
  '漩渦關卡',
  '狂亂關卡',
  '小小貓開眼',
  'EX貓開眼',
  '洗腦貓開眼',
  '大亂鬥',
  '道具關卡',
  '貓薄荷關卡',
  '貓咪券關卡',
  '經驗值關卡',
  '季節活動（約略）',
]

const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
const VERSION_LABELS: Record<GameVersion, string> = { tw: '繁中版', jp: '日文版' }
const SEASONAL_CATEGORY = '季節活動（約略）'

export function versionLabel(version: GameVersion): string {
  return VERSION_LABELS[version]
}

export function stageHref(stage: string): string {
  return `/stage?s=${stage}`
}

export function unitHref(unit: number): string {
  return `/unit?id=${unit}`
}

export function toDateKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

export function minutesOfDay(date: Date): number {
  return date.getHours() * 60 + date.getMinutes()
}

export function formatClock(minutes: number): string {
  const clamped = Math.max(0, Math.min(1440, Math.floor(minutes)))
  const h = Math.floor(clamped / 60)
  const m = clamped % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function formatRange(event: Pick<ScheduleEvent, 'start' | 'end'>): string {
  if (event.start === undefined || event.end === undefined) return '全天'
  return `${formatClock(event.start)}–${formatClock(event.end)}`
}

export function formatRemaining(minutes: number): string {
  const total = Math.max(0, Math.ceil(minutes))
  if (total < 60) return `${total} 分`
  const h = Math.floor(total / 60)
  const m = total % 60
  return m === 0 ? `${h} 小時` : `${h} 小時 ${m} 分`
}

export function statusForEvent(
  event: Pick<ScheduleEvent, 'start' | 'end'>,
  nowMinutes: number,
): EventStatus {
  if (event.start === undefined || event.end === undefined) return 'allday'
  if (nowMinutes < event.start) return 'upcoming'
  if (nowMinutes >= event.end) return 'ended'
  return 'active'
}

export function progressForEvent(
  event: Pick<ScheduleEvent, 'start' | 'end'>,
  nowMinutes: number,
): number {
  if (event.start === undefined || event.end === undefined || event.end <= event.start) return 0
  const ratio = (nowMinutes - event.start) / (event.end - event.start)
  return Math.max(0, Math.min(100, Math.round(ratio * 100)))
}

export function categoryRank(category: string): number {
  const index = CATEGORY_ORDER.indexOf(category)
  return index === -1 ? CATEGORY_ORDER.length : index
}

type StageEntry = {
  stage: string
  title: string
}

interface MonthlyStages {
  cat: StageEntry
  awaken: StageEntry
  ticket: StageEntry
  strike: StageEntry
  strikeSecond: StageEntry
}

const MONTHLY: Record<number, MonthlyStages> = {
  1: {
    cat: { stage: '1-11', title: '新年快樂？' },
    awaken: { stage: '1-83', title: '開眼成人貓來襲！' },
    ticket: { stage: '1-184', title: '新年快樂了？' },
    strike: { stage: '11-32', title: '1月強襲！' },
    strikeSecond: { stage: '11-33', title: '續・1月強襲' },
  },
  2: {
    cat: { stage: '1-12', title: '被召喚的福！' },
    awaken: { stage: '1-84', title: '開眼我是鬼來襲！' },
    ticket: { stage: '1-186', title: '再次被召喚的福！' },
    strike: { stage: '11-39', title: '2月強襲！' },
    strikeSecond: { stage: '11-40', title: '續・2月強襲' },
  },
  3: {
    cat: { stage: '1-13', title: '人偶架上的戰士們' },
    awaken: { stage: '1-85', title: '開眼人偶貓咪來襲！' },
    ticket: { stage: '1-192', title: '人偶架上的戰士們特別版' },
    strike: { stage: '11-43', title: '3月強襲！' },
    strikeSecond: { stage: '11-44', title: '續・3月強襲' },
  },
  4: {
    cat: { stage: '1-26', title: '春天來了!高校教師' },
    awaken: { stage: '1-86', title: '開眼少女貓來襲！' },
    ticket: { stage: '1-194', title: '新・春天來了!高校教師' },
    strike: { stage: '11-46', title: '4月強襲！' },
    strikeSecond: { stage: '11-47', title: '續・4月強襲' },
  },
  5: {
    cat: { stage: '1-29', title: '相思病戀歌' },
    awaken: { stage: '1-87', title: '開眼至死不渝的戀情來襲！' },
    ticket: { stage: '1-197', title: '再一次的相思病戀歌' },
    strike: { stage: '11-50', title: '5月強襲！' },
    strikeSecond: { stage: '11-51', title: '續・5月強襲' },
  },
  6: {
    cat: { stage: '1-30', title: '禁斷之妻' },
    awaken: { stage: '1-88', title: '開眼新娘太太來襲！' },
    ticket: { stage: '1-165', title: '續・禁斷之妻' },
    strike: { stage: '11-15', title: '6月強襲！' },
    strikeSecond: { stage: '11-16', title: '續・6月強襲' },
  },
  7: {
    cat: { stage: '1-31', title: '因為夏天喵！' },
    awaken: { stage: '1-89', title: '開眼女王的假期來襲！' },
    ticket: { stage: '1-166', title: '因為超級夏天喵！' },
    strike: { stage: '11-17', title: '7月強襲！' },
    strikeSecond: { stage: '11-18', title: '續・7月強襲' },
  },
  8: {
    cat: { stage: '1-32', title: '返鄉熱潮！' },
    awaken: { stage: '1-90', title: '開眼幽魂吶吶來襲！' },
    ticket: { stage: '1-167', title: '收假熱潮！' },
    strike: { stage: '11-21', title: '8月強襲！' },
    strikeSecond: { stage: '11-22', title: '續・8月強襲' },
  },
  9: {
    cat: { stage: '1-36', title: '在鎮上看到的超強老人' },
    awaken: { stage: '1-91', title: '開眼功夫貓來襲！' },
    ticket: { stage: '1-168', title: '在鎮上看到的超強老人2' },
    strike: { stage: '11-23', title: '9月強襲！' },
    strikeSecond: { stage: '11-24', title: '續・9月強襲' },
  },
  10: {
    cat: { stage: '1-38', title: '秋天運動會！' },
    awaken: { stage: '1-92', title: '開眼運動會貓來襲！' },
    ticket: { stage: '1-170', title: '夜間運動會！' },
    strike: { stage: '11-25', title: '10月強襲！' },
    strikeSecond: { stage: '11-26', title: '續・10月強襲' },
  },
  11: {
    cat: { stage: '1-9', title: '勞動感謝特別活動！' },
    awaken: { stage: '1-93', title: '開眼上班族貓來襲！' },
    ticket: { stage: '1-171', title: '工作方式大革命' },
    strike: { stage: '11-28', title: '11月強襲！' },
    strikeSecond: { stage: '11-29', title: '續・11月強襲' },
  },
  12: {
    cat: { stage: '1-10', title: '聖誕節居然來了！' },
    awaken: { stage: '1-94', title: '開眼的馴鹿魚來襲！' },
    ticket: { stage: '1-175', title: '宇宙中聖誕節居然也來了！' },
    strike: { stage: '11-30', title: '12月強襲！' },
    strikeSecond: { stage: '11-31', title: '續・12月強襲' },
  },
}

// Indexed by Date#getDay(): 0 = Sunday … 6 = Saturday.
const TREASURE_SLOTS: { start: number; end: number; label: string }[][] = [
  [
    { start: 12 * 60, end: 13 * 60, label: '世界篇／未來篇／宇宙篇' },
    { start: 19 * 60, end: 20 * 60, label: '世界篇／未來篇／宇宙篇' },
  ],
  [
    { start: 12 * 60, end: 13 * 60, label: '世界篇' },
    { start: 17 * 60, end: 18 * 60, label: '未來篇' },
    { start: 21 * 60, end: 22 * 60, label: '宇宙篇' },
  ],
  [
    { start: 12 * 60, end: 13 * 60, label: '未來篇' },
    { start: 17 * 60, end: 18 * 60, label: '宇宙篇' },
    { start: 21 * 60, end: 22 * 60, label: '世界篇' },
  ],
  [
    { start: 12 * 60, end: 13 * 60, label: '未來篇' },
    { start: 17 * 60, end: 18 * 60, label: '宇宙篇' },
    { start: 21 * 60, end: 22 * 60, label: '世界篇' },
  ],
  [
    { start: 12 * 60, end: 13 * 60, label: '宇宙篇' },
    { start: 17 * 60, end: 18 * 60, label: '世界篇' },
    { start: 21 * 60, end: 22 * 60, label: '未來篇' },
  ],
  [
    { start: 12 * 60, end: 13 * 60, label: '世界篇' },
    { start: 17 * 60, end: 18 * 60, label: '宇宙篇' },
    { start: 21 * 60, end: 22 * 60, label: '未來篇' },
  ],
  [
    { start: 12 * 60, end: 13 * 60, label: '世界篇／未來篇／宇宙篇' },
    { start: 19 * 60, end: 20 * 60, label: '世界篇／未來篇／宇宙篇' },
  ],
]

const ITEM_DAY: Record<number, { title: string; stage: string; reward: string }> = {
  1: { title: '星期一關卡', stage: '1-0', reward: '50% 土豪貓 ×1' },
  2: { title: '星期二關卡', stage: '1-1', reward: '100% 加速 ×1' },
  3: { title: '星期三關卡', stage: '1-2', reward: '50% 洞悉先機 ×1' },
  4: { title: '星期四關卡', stage: '1-3', reward: '50% 狙擊手 ×1' },
  5: { title: '星期五關卡', stage: '1-4', reward: '100% 貓型電腦 ×1' },
}

const ITEM_GUERRILLA: Record<number, { title: string; stage: string; reward: string }> = {
  1: { title: '游擊星期一關卡', stage: '1-73', reward: '100% 土豪貓 ×1' },
  2: { title: '游擊星期二關卡', stage: '1-74', reward: '100% 加速 ×2' },
  3: { title: '游擊星期三關卡', stage: '1-75', reward: '100% 洞悉先機 ×1' },
  4: { title: '游擊星期四關卡', stage: '1-76', reward: '100% 狙擊手 ×1' },
  5: { title: '游擊星期五關卡', stage: '1-77', reward: '100% 貓型電腦 ×2' },
}

const ITEM_TIMES = [
  { start: 8 * 60, end: 9 * 60 },
  { start: 12 * 60, end: 13 * 60 },
  { start: 19 * 60, end: 20 * 60 },
]

interface MintSlot {
  start: number
  end: number
  icon: '42' | '161' | '43'
  label: string
}

const CATFRUIT_ICON_LABELS: Record<MintSlot['icon'], string> = {
  '42': '貓薄荷',
  '161': '古代貓薄荷',
  '43': '彩虹貓薄荷',
}

const MINT_SLOTS: MintSlot[][] = [
  // Sunday
  [
    { start: 10 * 60, end: 12 * 60, icon: '42', label: CATFRUIT_ICON_LABELS['42'] },
    { start: 15 * 60, end: 17 * 60, icon: '161', label: CATFRUIT_ICON_LABELS['161'] },
    { start: 18 * 60, end: 21 * 60, icon: '43', label: CATFRUIT_ICON_LABELS['43'] },
    { start: 19 * 60, end: 21 * 60, icon: '42', label: CATFRUIT_ICON_LABELS['42'] },
    { start: 21 * 60, end: 23 * 60, icon: '161', label: CATFRUIT_ICON_LABELS['161'] },
  ],
  // Monday
  [
    { start: 7 * 60, end: 9 * 60, icon: '42', label: CATFRUIT_ICON_LABELS['42'] },
    { start: 12 * 60, end: 14 * 60, icon: '161', label: CATFRUIT_ICON_LABELS['161'] },
  ],
  // Tuesday
  [
    { start: 12 * 60, end: 14 * 60, icon: '42', label: CATFRUIT_ICON_LABELS['42'] },
    { start: 19 * 60, end: 21 * 60, icon: '161', label: CATFRUIT_ICON_LABELS['161'] },
  ],
  // Wednesday
  [
    { start: 7 * 60, end: 9 * 60, icon: '161', label: CATFRUIT_ICON_LABELS['161'] },
    { start: 19 * 60, end: 21 * 60, icon: '42', label: CATFRUIT_ICON_LABELS['42'] },
  ],
  // Thursday
  [
    { start: 7 * 60, end: 9 * 60, icon: '42', label: CATFRUIT_ICON_LABELS['42'] },
    { start: 12 * 60, end: 14 * 60, icon: '161', label: CATFRUIT_ICON_LABELS['161'] },
  ],
  // Friday
  [
    { start: 12 * 60, end: 14 * 60, icon: '42', label: CATFRUIT_ICON_LABELS['42'] },
    { start: 19 * 60, end: 21 * 60, icon: '161', label: CATFRUIT_ICON_LABELS['161'] },
  ],
  // Saturday
  [
    { start: 10 * 60, end: 12 * 60, icon: '161', label: CATFRUIT_ICON_LABELS['161'] },
    { start: 11 * 60, end: 14 * 60, icon: '43', label: CATFRUIT_ICON_LABELS['43'] },
    { start: 15 * 60, end: 17 * 60, icon: '42', label: CATFRUIT_ICON_LABELS['42'] },
    { start: 19 * 60, end: 21 * 60, icon: '161', label: CATFRUIT_ICON_LABELS['161'] },
    { start: 21 * 60, end: 23 * 60, icon: '42', label: CATFRUIT_ICON_LABELS['42'] },
  ],
]

interface Vortex {
  name: string
  stage: string
  hardTitle: string
  hardStage: string
}

const VORTEXES: Record<number, Vortex[]> = {
  0: [
    { name: '鐵渦', stage: '1-43', hardTitle: '絕・鐵子的部屋', hardStage: '1-187' },
    { name: '星渦', stage: '1-157', hardTitle: '絕・絕望新次元', hardStage: '1-203' },
  ],
  1: [{ name: '紅渦', stage: '1-14', hardTitle: '絕・紅色突變', hardStage: '1-169' }],
  2: [
    { name: '風渦', stage: '1-96', hardTitle: '絕・緊急暴風警報', hardStage: '1-195' },
    { name: '屍渦', stage: '1-122', hardTitle: '絕・滾死樂團', hardStage: '1-198' },
  ],
  3: [{ name: '黑渦', stage: '1-15', hardTitle: '絕・黑暗天堂', hardStage: '1-172' }],
  4: [{ name: '異渦', stage: '1-66', hardTitle: '絕・絕望異次元', hardStage: '1-193' }],
  5: [
    { name: '白渦', stage: '1-16', hardTitle: '絕・國士無雙', hardStage: '1-176' },
    { name: '魔渦', stage: '1-259', hardTitle: '絕・大魔王', hardStage: '1-342' },
  ],
  6: [
    { name: '天渦', stage: '1-39', hardTitle: '絕・天譴', hardStage: '1-185' },
    { name: '古渦', stage: '1-189', hardTitle: '絕・零號颱風', hardStage: '1-247' },
  ],
}

interface Advent {
  dates: number[]
  title: string
  stage: string
  hardTitle: string
  hardStage: string
  reward: string
  rewardUnit: number
}

const ADVENT_NORMAL: Advent[] = [
  {
    dates: [1, 2, 15, 16],
    title: '女帝飛來',
    stage: '1-119',
    hardTitle: '絕・女帝飛來',
    hardStage: '1-201',
    reward: '貓咪球兒',
    rewardUnit: 287,
  },
  {
    dates: [3, 4, 17, 18],
    title: '亡者肥普降臨',
    stage: '1-128',
    hardTitle: '絕・亡者肥普降臨',
    hardStage: '1-205',
    reward: '冰壺貓',
    rewardUnit: 324,
  },
  {
    dates: [5, 6, 19, 20],
    title: '吉娃娃伯爵降臨',
    stage: '1-158',
    hardTitle: '絕・吉娃娃伯爵降臨',
    hardStage: '1-207',
    reward: '玻璃貓',
    rewardUnit: 382,
  },
  {
    dates: [7, 8, 21, 22],
    title: '斷罪天使海蝶降臨',
    stage: '1-95',
    hardTitle: '絕・斷罪天使海蝶降臨',
    hardStage: '1-196',
    reward: '賽格威貓',
    rewardUnit: 260,
  },
  {
    dates: [9, 10, 23, 24],
    title: '春宵苦短，少女做夢吧！',
    stage: '1-177',
    hardTitle: '絕・春宵苦短，少女做夢吧！',
    hardStage: '1-214',
    reward: '帶子貓',
    rewardUnit: 442,
  },
  {
    dates: [11, 12, 25, 26],
    title: '地獄門',
    stage: '1-117',
    hardTitle: '絕・地獄門',
    hardStage: '1-199',
    reward: '貓咪特急',
    rewardUnit: 284,
  },
]

interface AdventItem {
  title: string
  stage: string
  hardTitle?: string
  hardStage?: string
  reward: string
  rewardUnit: number
}

interface AdventGroup {
  dates: number[]
  tier: string
  items: AdventItem[]
}

const ADVENT_SUPER: AdventGroup[] = [
  {
    dates: [1, 2, 15, 16],
    tier: '超極難',
    items: [
      {
        title: '古王妃飛來',
        stage: '1-220',
        hardTitle: '絕・古王妃飛來',
        hardStage: '1-383',
        reward: '史萊姆貓',
        rewardUnit: 527,
      },
    ],
  },
  {
    dates: [3, 4, 17, 18],
    tier: '超極難',
    items: [
      {
        title: '聖者波普降臨',
        stage: '1-219',
        hardTitle: '絕・聖者波普降臨',
        hardStage: '1-381',
        reward: '哥薩克貓',
        rewardUnit: 528,
      },
    ],
  },
  {
    dates: [5, 6, 19, 20],
    tier: '超極難',
    items: [
      {
        title: '綺羅星汪汪降臨',
        stage: '1-229',
        hardTitle: '絕・綺羅星汪汪降臨',
        hardStage: '1-338',
        reward: '英式橄欖球貓',
        rewardUnit: 539,
      },
    ],
  },
  {
    dates: [7, 8, 21, 22],
    tier: '超極難',
    items: [
      {
        title: '死靈妖精海蝶降臨',
        stage: '1-231',
        hardTitle: '絕・死靈妖精海蝶降臨',
        hardStage: '1-393',
        reward: '幻影貓',
        rewardUnit: 545,
      },
    ],
  },
  {
    dates: [9, 10, 23, 24],
    tier: '超極難',
    items: [
      {
        title: '第一次的差事',
        stage: '1-232',
        hardTitle: '絕・第一次的差事',
        hardStage: '1-375',
        reward: '麵包師傅貓',
        rewardUnit: 553,
      },
      {
        title: '誘惑的交響曲',
        stage: '1-272',
        hardTitle: '絕・誘惑的交響曲',
        hardStage: '1-404',
        reward: '魔笛貓',
        rewardUnit: 623,
      },
    ],
  },
  {
    dates: [11, 12, 25, 26],
    tier: '超極難',
    items: [
      { title: '破滅的序曲', stage: '1-246', reward: '岩貓', rewardUnit: 581 },
      {
        title: '奈落門',
        stage: '1-217',
        hardTitle: '絕・奈落門',
        hardStage: '1-296',
        reward: '蛇髮貓杜莎',
        rewardUnit: 521,
      },
      { title: '羅生門', stage: '1-273', reward: '書道貓', rewardUnit: 630 },
    ],
  },
  {
    dates: [13, 14, 27, 28],
    tier: '超極難',
    items: [
      {
        title: '藍色衝擊',
        stage: '1-215',
        hardTitle: '絕・藍色衝擊',
        hardStage: '1-433',
        reward: '超人貓',
        rewardUnit: 507,
      },
      {
        title: '暗沼幽靈',
        stage: '1-226',
        hardTitle: '絕・暗沼幽靈',
        hardStage: '1-243',
        reward: '熊熊貓咪',
        rewardUnit: 531,
      },
    ],
  },
]

const ADVENT_GREAT: AdventGroup[] = [
  {
    dates: [1, 2, 15, 16],
    tier: '大降臨',
    items: [{ title: '三頭鴕鳥大降臨', stage: '1-421', reward: '送報貓', rewardUnit: 851 }],
  },
  {
    dates: [3, 4, 17, 18],
    tier: '大降臨',
    items: [{ title: '大魔王貓彈大降臨', stage: '1-340', reward: '噴射貓', rewardUnit: 708 }],
  },
  {
    dates: [5, 6, 19, 20],
    tier: '大降臨',
    items: [{ title: '巨大生化魚鈴木大降臨', stage: '1-406', reward: '木工貓', rewardUnit: 819 }],
  },
  {
    dates: [7, 8, 21, 22],
    tier: '大降臨',
    items: [{ title: '超拳獸超派噴噴大降臨', stage: '1-391', reward: '保齡球選手貓', rewardUnit: 780 }],
  },
  {
    dates: [13, 14, 27, 28],
    tier: '大降臨',
    items: [{ title: '三途沼澤之王大降臨', stage: '1-348', reward: '玉蜀黍貓', rewardUnit: 718 }],
  },
]

interface RankuStage {
  title: string
  stage: string
  awakenTitle?: string
  awakenStage?: string
  reward: string
  rewardUnit: number
}

const RANKU_TW_DATES = [3, 6, 9, 12, 15, 18, 21, 24, 27, 28]
const RANKU_JP_DATES = [1, 4, 7, 10, 13, 16, 19, 22, 25, 28]

const RANKU_STAGES: RankuStage[] = [
  {
    title: '狂亂貓咪降臨',
    stage: '1-17',
    awakenTitle: '大狂亂貓咪降臨',
    awakenStage: '1-102',
    reward: '狂亂貓',
    rewardUnit: 91,
  },
  {
    title: '狂亂坦克貓降臨',
    stage: '1-18',
    awakenTitle: '大狂亂坦克貓降臨',
    awakenStage: '1-103',
    reward: '狂亂坦克貓',
    rewardUnit: 92,
  },
  {
    title: '狂亂戰鬥貓降臨',
    stage: '1-19',
    awakenTitle: '大狂亂戰鬥貓降臨',
    awakenStage: '1-104',
    reward: '狂亂戰鬥貓',
    rewardUnit: 93,
  },
  {
    title: '狂亂噁心貓降臨',
    stage: '1-20',
    awakenTitle: '大狂亂噁心貓降臨',
    awakenStage: '1-105',
    reward: '狂亂噁心貓',
    rewardUnit: 94,
  },
  {
    title: '狂亂牛貓降臨',
    stage: '1-21',
    awakenTitle: '大狂亂牛貓降臨',
    awakenStage: '1-106',
    reward: '狂亂牛貓',
    rewardUnit: 95,
  },
  {
    title: '狂亂鳥貓降臨',
    stage: '1-22',
    awakenTitle: '大狂亂鳥貓降臨',
    awakenStage: '1-107',
    reward: '狂亂鳥貓',
    rewardUnit: 96,
  },
  {
    title: '狂亂魚貓降臨',
    stage: '1-23',
    awakenTitle: '大狂亂魚貓降臨',
    awakenStage: '1-108',
    reward: '狂亂魚貓',
    rewardUnit: 97,
  },
  {
    title: '狂亂蜥蜴貓降臨',
    stage: '1-24',
    awakenTitle: '大狂亂蜥蜴貓降臨',
    awakenStage: '1-109',
    reward: '狂亂蜥蜴貓',
    rewardUnit: 98,
  },
  {
    title: '狂亂巨神貓降臨',
    stage: '1-25',
    awakenTitle: '大狂亂巨神貓降臨',
    awakenStage: '1-110',
    reward: '狂亂巨神貓',
    rewardUnit: 99,
  },
  {
    title: '狂亂萌貓降臨',
    stage: '1-161',
    reward: '狂亂萌貓',
    rewardUnit: 418,
  },
]

const RANKU_FESTIVAL: Record<number, string> = {
  26: '狂亂：狂亂貓咪、狂亂噁心貓、狂亂魚貓；大狂亂：大狂亂戰鬥貓、大狂亂鳥貓、大狂亂巨神貓',
  27: '狂亂：狂亂坦克貓、狂亂牛貓、狂亂蜥蜴貓；大狂亂：大狂亂貓咪、大狂亂噁心貓、大狂亂魚貓',
  28: '狂亂：狂亂戰鬥貓、狂亂鳥貓、狂亂巨神貓；大狂亂：大狂亂坦克貓、大狂亂牛貓、大狂亂蜥蜴貓',
}

interface AwakenStage {
  title: string
  stage: string
  reward: string
  rewardUnit: number
}

const SMALL_CAT_DATES = [2, 5, 8, 11, 14, 17, 20, 23, 26]
const SMALL_CATS: Record<number, AwakenStage> = {
  2: { title: '開眼小小貓來襲！', stage: '1-130', reward: '小小摩西根貓', rewardUnit: 209 },
  5: { title: '開眼小小坦克貓來襲！', stage: '1-131', reward: '小小橡皮貓', rewardUnit: 210 },
  8: { title: '開眼小小戰鬥貓來襲！', stage: '1-132', reward: '小小暗黑貓', rewardUnit: 211 },
  11: { title: '開眼小小噁心貓來襲！', stage: '1-133', reward: '小小筋肉美腿貓', rewardUnit: 245 },
  14: { title: '開眼小小牛貓來襲！', stage: '1-134', reward: '小小獅子貓', rewardUnit: 246 },
  17: { title: '開眼小小鳥貓來襲！', stage: '1-135', reward: '小小天空之貓', rewardUnit: 247 },
  20: { title: '開眼小小魚貓來襲！', stage: '1-136', reward: '小小島貓', rewardUnit: 311 },
  23: { title: '開眼小小蜥蜴貓來襲！', stage: '1-137', reward: '小小龍王貓', rewardUnit: 312 },
  26: { title: '開眼小小巨神貓來襲！', stage: '1-138', reward: '小小賈拉米貓', rewardUnit: 313 },
}

const EX_CATS: Record<number, AwakenStage> = {
  2: { title: '開眼女王貓來襲！', stage: '1-49', reward: '暗黑姊', rewardUnit: 13 },
  4: { title: '開眼三角褲貓來襲！', stage: '1-51', reward: '害羞貓', rewardUnit: 15 },
  6: { title: '開眼功夫貓來襲！', stage: '1-46', reward: '舞者貓', rewardUnit: 10 },
  8: { title: '開眼緊縛貓來襲！', stage: '1-48', reward: '極上緊縛貓', rewardUnit: 12 },
  10: { title: '開眼殭屍貓來襲！', stage: '1-54', reward: '骷髏貓', rewardUnit: 19 },
  12: { title: '開眼狂歡貓來襲！', stage: '1-57', reward: 'ＡＭＩＧＯ貓', rewardUnit: 22 },
  14: { title: '開眼武士貓來襲！', stage: '1-55', reward: '西點師傅', rewardUnit: 20 },
  16: { title: '開眼箱貓來襲！', stage: '1-50', reward: '重機C・A・T', rewardUnit: 14 },
  18: { title: '開眼忍者貓來襲！', stage: '1-53', reward: '飛天忍者貓', rewardUnit: 18 },
  20: { title: '開眼Mr.來襲！', stage: '1-47', reward: 'Hyper Mr.', rewardUnit: 11 },
  22: { title: '開眼輪輪貓來襲！', stage: '1-52', reward: '單輪車貓', rewardUnit: 17 },
  24: { title: '開眼短裙貓來襲！', stage: '1-58', reward: '兜襠布貓', rewardUnit: 23 },
  26: { title: '開眼相撲貓來襲！', stage: '1-56', reward: '貓飯糰', rewardUnit: 21 },
  28: { title: '開眼女優貓來襲！', stage: '1-45', reward: '猛男貓', rewardUnit: 9 },
}

const BRAINWASHED_TW_DATES = [3, 6, 9, 12, 15, 18, 21, 24, 27]
const BRAINWASHED_JP_DATES = [1, 4, 7, 10, 13, 16, 19, 22, 25]
const BRAINWASHED_STAGES: AwakenStage[] = [
  { title: '極惡貓咪降臨', stage: '1-350', reward: '遭洗腦的摩西根貓', rewardUnit: 629 },
  { title: '極惡坦克貓降臨', stage: '1-351', reward: '遭洗腦的橡皮貓', rewardUnit: 636 },
  { title: '極惡戰鬥貓降臨', stage: '1-352', reward: '遭洗腦的暗黑貓', rewardUnit: 645 },
  { title: '極惡噁心貓降臨', stage: '1-353', reward: '遭洗腦的筋肉美腿貓', rewardUnit: 654 },
  { title: '極惡牛貓降臨', stage: '1-354', reward: '遭洗腦的獅子貓', rewardUnit: 662 },
  { title: '極惡鳥貓降臨', stage: '1-355', reward: '遭洗腦的天空之貓', rewardUnit: 667 },
  { title: '極惡魚貓降臨', stage: '1-356', reward: '遭洗腦的島貓', rewardUnit: 684 },
  { title: '極惡蜥蜴貓降臨', stage: '1-357', reward: '遭洗腦的龍王貓', rewardUnit: 688 },
  { title: '極惡巨神貓降臨', stage: '1-358', reward: '遭洗腦的賈拉米貓', rewardUnit: 694 },
]

const BRAWL: { month: number; title: string; stage: string; season: string }[] = [
  { month: 2, title: '大亂鬥 冬季特別活動', stage: '1-237', season: '冬季' },
  { month: 5, title: '大亂鬥 春季特別活動', stage: '1-234', season: '春季' },
  { month: 8, title: '大亂鬥 夏季特別活動', stage: '1-235', season: '夏季' },
  { month: 11, title: '大亂鬥 秋季特別活動', stage: '1-236', season: '秋季' },
]

const HIPPO_SCHEDULE: Record<number, { start: number; end: number }> = {
  1: { start: 7 * 60, end: 8 * 60 },
  4: { start: 11 * 60, end: 12 * 60 },
  7: { start: 16 * 60, end: 17 * 60 },
  10: { start: 8 * 60, end: 9 * 60 },
  13: { start: 12 * 60, end: 13 * 60 },
  16: { start: 17 * 60, end: 18 * 60 },
  19: { start: 13 * 60, end: 14 * 60 },
  22: { start: 19 * 60, end: 20 * 60 },
  25: { start: 20 * 60, end: 21 * 60 },
  28: { start: 21 * 60, end: 22 * 60 },
  31: { start: 22 * 60, end: 23 * 60 },
}

const FACE_SCHEDULE: Record<number, { start: number; end: number }> = {
  2: { start: 0, end: 12 * 60 },
  5: { start: 12 * 60, end: 24 * 60 },
  8: { start: 0, end: 12 * 60 },
  11: { start: 12 * 60, end: 24 * 60 },
  14: { start: 0, end: 12 * 60 },
  17: { start: 12 * 60, end: 24 * 60 },
  20: { start: 0, end: 12 * 60 },
  23: { start: 12 * 60, end: 24 * 60 },
  26: { start: 0, end: 12 * 60 },
  29: { start: 12 * 60, end: 24 * 60 },
}

const XP_BAD_DAY: Record<number, { start: number; end: number }> = {
  1: { start: 13 * 60, end: 14 * 60 },
  3: { start: 19 * 60, end: 20 * 60 },
  6: { start: 11 * 60, end: 12 * 60 },
  0: { start: 19 * 60, end: 20 * 60 },
}

interface SeasonalRule {
  id: string
  title: string
  stage: string
  detail: string
  match: (month: number, day: number, version: GameVersion) => boolean
}

const SEASONAL_RULES: SeasonalRule[] = [
  {
    id: 'season-newyear',
    title: '農曆新年活動：貓咪歡慶佳節～過年篇～',
    stage: '11-41',
    detail: '約農曆新年前後開放，實際日期依遊戲公告',
    match: (m, day) => m === 2 || (m === 1 && day >= 21),
  },
  {
    id: 'season-exam',
    title: '加油！入考大戰爭',
    stage: '1-160',
    detail: '日本大學入試活動，約 1～2 月開放',
    match: m => m === 1 || m === 2,
  },
  {
    id: 'season-valentine',
    title: '我們的情人節戰爭',
    stage: '1-297',
    detail: '情人節活動，約 3 月中後開始',
    match: (m, day) => m === 3 && day >= 15,
  },
  {
    id: 'season-white-day',
    title: 'Season1～學園生活～',
    stage: '11-48',
    detail: '白色情人節活動，約 3 月底～4 月開始',
    match: (m, day) => (m === 3 && day >= 25) || m === 4,
  },
  {
    id: 'season-easter',
    title: '神秘復活節',
    stage: '1-129',
    detail: '復活節活動，約 3 月底～4 月復活節前後',
    match: (m, day) => (m === 3 && day >= 20) || (m === 4 && day <= 25),
  },
  {
    id: 'season-golden-week',
    title: '日進斗金 淘金夢',
    stage: '1-140',
    detail: '日本黃金週活動，約 4 月底～5 月初開始',
    match: (m, day) => (m === 4 && day >= 25) || (m === 5 && day <= 10),
  },
  {
    id: 'season-tsuyu',
    title: '濕濕黏黏大進擊！',
    stage: '1-164',
    detail: '梅雨季節活動，約 5～6 月開始',
    match: (m, day) => (m === 5 && day >= 15) || m === 6,
  },
  {
    id: 'season-june-bride',
    title: '#01「惡魔婚宴會場」',
    stage: '11-52',
    detail: '六月新娘活動，約 6～7 月開始',
    match: m => m === 6 || m === 7,
  },
  {
    id: 'season-summer',
    title: '貓咪的暑假',
    stage: '11-19',
    detail: '貓咪的暑假，通常於 7～8 月舉行',
    match: m => m === 7 || m === 8,
  },
  {
    id: 'season-sports',
    title: '熱血！滾大球比賽',
    stage: '1-260',
    detail: '熱血運動會，日版約 10 月、其他版本約 12 月開始',
    match: (m, _d, v) => (v === 'jp' ? m === 10 : m === 12),
  },
  {
    id: 'season-platinum',
    title: '秋季白金週',
    stage: '1-154',
    detail: '日本白金週活動，約 9～10 月開始',
    match: m => m === 9 || m === 10,
  },
  {
    id: 'season-halloween',
    title: '#01 甜點爭奪戰',
    stage: '1-320',
    detail: '萬聖節活動，約 10 月底開始',
    match: (m, day) => (m === 10 && day >= 20) || (m === 11 && day <= 5),
  },
  {
    id: 'season-culture',
    title: '文化祭美食戰爭',
    stage: '1-174',
    detail: '日本文化祭活動，約 11 月開始',
    match: m => m === 11,
  },
  {
    id: 'season-santa',
    title: '第一晚 辛勞的聖誕貓咪',
    stage: '1-325',
    detail: '聖誕節活動，約 12 月開始',
    match: m => m === 12,
  },
  {
    id: 'season-snow',
    title: '貓咪雪祭',
    stage: '1-125',
    detail: '節慶活動，約 12 月最後一週開始',
    match: (m, day) => m === 12 && day >= 25,
  },
]

export function buildTodayCalendar(date: Date, version: GameVersion = 'tw'): TodayCalendar {
  const dayDate = startOfLocalDay(date)
  const year = dayDate.getFullYear()
  const month = dayDate.getMonth() + 1
  const day = dayDate.getDate()
  const weekday = dayDate.getDay()

  const allDay: ScheduleEvent[] = []
  const timed: ScheduleEvent[] = []
  const seasonal: ScheduleEvent[] = []

  const pushAllDay = (event: ScheduleEvent) => {
    if (event.version && event.version !== version) return
    allDay.push(event)
  }
  const pushTimed = (event: ScheduleEvent) => {
    if (event.version && event.version !== version) return
    timed.push(event)
  }
  const pushSeasonal = (event: ScheduleEvent) => {
    if (event.version && event.version !== version) return
    seasonal.push(event)
  }

  // ---- 月份關卡 ---------------------------------------------------------
  const monthly = MONTHLY[month]
  if (monthly) {
    pushAllDay({
      id: 'monthly-cat',
      category: '月份關卡',
      title: monthly.cat.title,
      detail: '月份貓取得（整月開放）',
      href: stageHref(monthly.cat.stage),
    })
    pushAllDay({
      id: 'monthly-awaken',
      category: '月份關卡',
      title: monthly.awaken.title,
      detail: '月份貓開眼（整月開放）',
      href: stageHref(monthly.awaken.stage),
    })
    pushAllDay({
      id: 'monthly-ticket',
      category: '月份關卡',
      title: monthly.ticket.title,
      detail: 'G 券（整月開放）',
      href: stageHref(monthly.ticket.stage),
    })
    const strike = day <= 15 ? monthly.strike : monthly.strikeSecond
    pushAllDay({
      id: 'monthly-strike',
      category: '月份關卡',
      title: strike.title,
      detail: day <= 15 ? '月間強襲（每月 16 號前）' : '續・月間強襲（每月 16 號後）',
      href: stageHref(strike.stage),
    })
  }

  // ---- 寶物嘉年華 -------------------------------------------------------
  if (day === 22) {
    pushAllDay({
      id: 'treasure-cat-day',
      category: '寶物嘉年華',
      title: '貓咪紀念日寶物嘉年華',
      detail: '每月 22 日・世界篇、未來篇、宇宙篇全天開放',
    })
  }
  if (weekday === 3) {
    pushAllDay({
      id: 'treasure-wednesday',
      category: '寶物嘉年華',
      title: '水曜貓咪日',
      detail:
        'XP 減半、狂亂／極難／游擊經驗失敗返還統率力、世界～真傳奇統率力 1/2，登入領首領旗 ×1（全天）',
    })
    for (const slot of [
      { start: 8 * 60, end: 10 * 60 },
      { start: 12 * 60, end: 14 * 60 },
      { start: 19 * 60, end: 21 * 60 },
    ]) {
      pushTimed({
        id: `mint-challenge-${slot.start}`,
        category: '貓薄荷關卡',
        title: '貓薄荷挑戰',
        detail: '通過世界篇第3章・必定出現彩虹貓薄荷 EX 關卡',
        href: stageHref('1-118'),
        start: slot.start,
        end: slot.end,
      })
    }
  }
  for (const slot of TREASURE_SLOTS[weekday]) {
    pushTimed({
      id: `treasure-slot-${slot.start}`,
      category: '寶物嘉年華',
      title: `寶物嘉年華：${slot.label}`,
      detail: '每週固定時段開放',
      start: slot.start,
      end: slot.end,
    })
  }

  // ---- 降臨關卡（極難 / 超極難 / 大降臨） --------------------------------
  for (const advent of ADVENT_NORMAL) {
    if (!advent.dates.includes(day)) continue
    pushAllDay({
      id: `advent-normal-${advent.stage}`,
      category: '降臨關卡',
      tier: '極難',
      title: advent.title,
      href: stageHref(advent.stage),
      related: [{ label: advent.hardTitle, href: stageHref(advent.hardStage) }],
      reward: advent.reward,
      rewardUnit: advent.rewardUnit,
    })
  }
  for (const group of [...ADVENT_SUPER, ...ADVENT_GREAT]) {
    if (!group.dates.includes(day)) continue
    for (const item of group.items) {
      pushAllDay({
        id: `advent-${group.tier}-${item.stage}`,
        category: '降臨關卡',
        tier: group.tier,
        title: item.title,
        href: stageHref(item.stage),
        related:
          item.hardTitle && item.hardStage
            ? [{ label: item.hardTitle, href: stageHref(item.hardStage) }]
            : undefined,
        reward: item.reward,
        rewardUnit: item.rewardUnit,
      })
    }
  }

  // ---- 雙渦關卡 ---------------------------------------------------------
  const dualVortex: Record<number, { title: string; stage: string }> = {
    6: { title: '禍不單行', stage: '1-111' },
    7: { title: '禍不單行', stage: '1-111' },
    13: { title: '超尖端科技', stage: '1-114' },
    14: { title: '超尖端科技', stage: '1-114' },
    20: { title: '神判日', stage: '1-112' },
    21: { title: '神判日', stage: '1-112' },
  }
  const todayDual = dualVortex[day]
  if (todayDual) {
    pushAllDay({
      id: `dual-vortex-${todayDual.stage}`,
      category: '雙渦關卡',
      title: todayDual.title,
      detail: '通關後必定出現 EX 關卡，EX 必定掉落 1 顆彩虹貓薄荷；開放時只能通關一次',
      href: stageHref(todayDual.stage),
    })
  }

  // ---- 漩渦關卡 ---------------------------------------------------------
  for (const vortex of VORTEXES[weekday]) {
    pushAllDay({
      id: `vortex-${vortex.stage}`,
      category: '漩渦關卡',
      title: `${vortex.name}：${vortex.hardTitle.replace(/^絕・/, '')}`,
      href: stageHref(vortex.stage),
      related: [{ label: vortex.hardTitle, href: stageHref(vortex.hardStage) }],
    })
  }

  // ---- 狂亂關卡 ---------------------------------------------------------
  const rankuDates = version === 'tw' ? RANKU_TW_DATES : RANKU_JP_DATES
  const rankuIndex = rankuDates.indexOf(day)
  if (rankuIndex !== -1) {
    const stage = RANKU_STAGES[rankuIndex]
    if (stage) {
      pushAllDay({
        id: `ranku-${stage.stage}`,
        category: '狂亂關卡',
        title: stage.title,
        href: stageHref(stage.stage),
        related:
          stage.awakenTitle && stage.awakenStage
            ? [{ label: stage.awakenTitle, href: stageHref(stage.awakenStage) }]
            : undefined,
        reward: stage.reward,
        rewardUnit: stage.rewardUnit,
      })
    }
  }
  const festivalDetail = RANKU_FESTIVAL[day]
  if (festivalDetail) {
    pushAllDay({
      id: 'ranku-festival',
      category: '狂亂關卡',
      title: `狂亂祭（每月 ${day} 日）`,
      detail: festivalDetail,
    })
  }
  if (day === 1) {
    pushAllDay({
      id: 'ranku-family-brawl',
      category: '狂亂關卡',
      title: '狂亂家族大亂鬥',
      detail: '通關所有狂亂關卡後解鎖',
      href: stageHref('1-208'),
    })
  }

  // ---- 小小貓開眼 -------------------------------------------------------
  const smallCat = SMALL_CATS[day]
  if (smallCat) {
    pushAllDay({
      id: `small-cat-${smallCat.stage}`,
      category: '小小貓開眼',
      title: smallCat.title,
      href: stageHref(smallCat.stage),
      reward: smallCat.reward,
      rewardUnit: smallCat.rewardUnit,
    })
    pushAllDay({
      id: 'small-cat-trial',
      category: '小小貓開眼',
      title: '小小貓大試煉',
      detail: '通關所有狂亂關卡後解鎖',
      href: stageHref('1-339'),
    })
  }

  // ---- EX貓開眼 ---------------------------------------------------------
  const exCat = EX_CATS[day]
  if (exCat) {
    pushAllDay({
      id: `ex-cat-${exCat.stage}`,
      category: 'EX貓開眼',
      title: exCat.title,
      href: stageHref(exCat.stage),
      reward: exCat.reward,
      rewardUnit: exCat.rewardUnit,
    })
  }

  // ---- 洗腦貓開眼 -------------------------------------------------------
  const brainDates = version === 'tw' ? BRAINWASHED_TW_DATES : BRAINWASHED_JP_DATES
  const brainIndex = brainDates.indexOf(day)
  if (brainIndex !== -1) {
    const stage = BRAINWASHED_STAGES[brainIndex]
    if (stage) {
      pushAllDay({
        id: `brainwashed-${stage.stage}`,
        category: '洗腦貓開眼',
        title: stage.title,
        href: stageHref(stage.stage),
        reward: stage.reward,
        rewardUnit: stage.rewardUnit,
      })
    }
  }
  if (day === 16) {
    pushAllDay({
      id: 'brainwashed-brawl',
      category: '洗腦貓開眼',
      title: '極惡家族大亂鬥',
      detail: '通關所有極惡關卡後解鎖（每月 16 日開放）',
      href: stageHref('1-376'),
    })
  }

  // ---- 大亂鬥 -----------------------------------------------------------
  if (day >= 21 && day <= 28) {
    const brawl = BRAWL.find(entry => entry.month === month)
    if (brawl) {
      pushAllDay({
        id: `brawl-${brawl.stage}`,
        category: '大亂鬥',
        title: brawl.title,
        detail: `每年 ${month} 月 21～28 日・${brawl.season}特別活動`,
        href: stageHref(brawl.stage),
      })
    }
  }

  // ---- 道具關卡 ---------------------------------------------------------
  const itemDay = ITEM_DAY[weekday]
  if (itemDay) {
    pushAllDay({
      id: `item-day-${itemDay.stage}`,
      category: '道具關卡',
      title: itemDay.title,
      detail: '全天開放',
      href: stageHref(itemDay.stage),
      reward: itemDay.reward,
    })
    const guerrilla = ITEM_GUERRILLA[weekday]
    if (guerrilla) {
      for (const slot of ITEM_TIMES) {
        pushTimed({
          id: `item-guerrilla-${guerrilla.stage}-${slot.start}`,
          category: '道具關卡',
          title: guerrilla.title,
          detail: '游擊道具關卡（限時開放）',
          href: stageHref(guerrilla.stage),
          reward: guerrilla.reward,
          start: slot.start,
          end: slot.end,
        })
      }
    }
  }

  // ---- 貓薄荷關卡 -------------------------------------------------------
  pushAllDay({
    id: 'mint-evolved',
    category: '貓薄荷關卡',
    title: '進化的貓薄荷',
    detail: '通過世界篇第3章・15% 進入 EX 關卡，有機率獲得彩虹貓薄荷',
    href: stageHref('1-422'),
    related: [
      { label: '進化的古代貓薄荷（每天限時）', href: stageHref('1-162') },
      { label: '進化的惡貓薄荷（每天限時）', href: stageHref('1-274') },
      { label: '進化的彩虹貓薄荷（週末限時）', href: stageHref('1-222') },
    ],
  })
  for (const slot of MINT_SLOTS[weekday]) {
    pushTimed({
      id: `mint-slot-${slot.icon}-${slot.start}`,
      category: '貓薄荷關卡',
      title: `貓薄荷關卡：${slot.label}`,
      detail: '限時開放時段',
      reward: slot.label,
      rewardIcon: `/img/r/${slot.icon}.png`,
      start: slot.start,
      end: slot.end,
    })
  }

  // ---- 貓咪券關卡 -------------------------------------------------------
  const hippo = HIPPO_SCHEDULE[day]
  if (hippo) {
    pushTimed({
      id: 'ticket-hippo',
      category: '貓咪券關卡',
      title: '逆襲的河馬將',
      detail: '世界篇第1章解放・100% 貓咪券 ×1',
      href: stageHref('1-7'),
      start: hippo.start,
      end: hippo.end,
    })
  }
  const face = FACE_SCHEDULE[day]
  if (face) {
    pushTimed({
      id: 'ticket-face',
      category: '貓咪券關卡',
      title: '逆襲的臉君',
      detail: '未來篇第1章解放・70% 貓咪券 ×2、30% 貓咪券 ×3（開放時只能通關一次）',
      href: stageHref('1-78'),
      start: face.start,
      end: face.end,
    })
  }

  // ---- 經驗值關卡 -------------------------------------------------------
  if (weekday === 0 || weekday === 6) {
    pushAllDay({
      id: 'xp-weekend',
      category: '經驗值關卡',
      title: '週末關卡',
      detail: '週末限定・約 78 萬 XP',
      href: stageHref('1-27'),
    })
  }
  const xpBad = XP_BAD_DAY[weekday]
  if (xpBad) {
    pushTimed({
      id: 'xp-bad',
      category: '經驗值關卡',
      title: '超終極惡游擊經驗值喵！',
      detail: '高經驗值游擊關卡（尾關約 461 萬 XP）',
      href: stageHref('1-319'),
      start: xpBad.start,
      end: xpBad.end,
    })
  }

  // ---- 季節／節慶活動（約略） -------------------------------------------
  for (const rule of SEASONAL_RULES) {
    if (rule.match(month, day, version)) {
      pushSeasonal({
        id: rule.id,
        category: SEASONAL_CATEGORY,
        title: rule.title,
        detail: rule.detail,
        href: stageHref(rule.stage),
      })
    }
  }
  if (version === 'jp' && month === 2 && day >= 15 && day <= 28) {
    pushSeasonal({
      id: 'season-killer-jp',
      category: SEASONAL_CATEGORY,
      title: '貓咪們的大逆襲',
      detail: '殺意貓活動・日文版約 2/22 開始',
      href: stageHref('11-78'),
    })
  }
  if (version === 'tw' && month === 8 && day >= 1 && day <= 15) {
    pushSeasonal({
      id: 'season-killer-tw',
      category: SEASONAL_CATEGORY,
      title: '貓咪們的大逆襲',
      detail: '殺意貓活動・繁中版約 8/8 開始',
      href: stageHref('11-78'),
    })
  }

  allDay.sort((a, b) => categoryRank(a.category) - categoryRank(b.category))
  timed.sort((a, b) => {
    if (a.start !== b.start) return (a.start ?? 0) - (b.start ?? 0)
    if (a.end !== b.end) return (a.end ?? 0) - (b.end ?? 0)
    return categoryRank(a.category) - categoryRank(b.category)
  })

  return {
    date: dayDate,
    dateKey: toDateKey(dayDate),
    year,
    month,
    day,
    weekday,
    weekdayLabel: WEEKDAYS[weekday],
    dateLabel: `${month}月${day}日`,
    allDay,
    timed,
    seasonal,
  }
}

export function groupByCategory(events: ScheduleEvent[]): { category: string; items: ScheduleEvent[] }[] {
  const groups = new Map<string, ScheduleEvent[]>()
  for (const event of events) {
    const list = groups.get(event.category)
    if (list) list.push(event)
    else groups.set(event.category, [event])
  }
  return [...groups.entries()].map(([category, items]) => ({ category, items }))
}