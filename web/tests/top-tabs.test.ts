import { describe, expect, it } from 'vitest'
import { TOP_TABS, swipedTopTabIndex, topTabIndexByRouteName } from '@/lib/topTabs'

describe('top navigation tabs', () => {
  it('maps route names and nested sections to their top-level tab', () => {
    expect(TOP_TABS.map(tab => tab.label)).toEqual([
      '主頁',
      '貓咪',
      '比較',
      '敵人',
      '關卡',
      '日曆',
      '轉蛋',
      '合作',
      '聯組',
      '翻譯',
    ])
    expect(topTabIndexByRouteName('home')).toBe(0)
    expect(topTabIndexByRouteName('stage-official')).toBe(4)
    expect(topTabIndexByRouteName('gacha-detail')).toBe(6)
    expect(topTabIndexByRouteName('collab-detail')).toBe(7)
    expect(topTabIndexByRouteName('cat-detail')).toBe(-1)
    expect(topTabIndexByRouteName('settings')).toBe(-1)
  })

  it('picks the adjacent tab from swipe direction and stops at the edges', () => {
    expect(swipedTopTabIndex(0, -80)).toBe(1)
    expect(swipedTopTabIndex(3, 80)).toBe(2)
    expect(swipedTopTabIndex(0, 80)).toBe(-1)
    expect(swipedTopTabIndex(TOP_TABS.length - 1, -80)).toBe(-1)
    expect(swipedTopTabIndex(-1, -80)).toBe(-1)
    expect(swipedTopTabIndex(1, 0)).toBe(-1)
  })
})