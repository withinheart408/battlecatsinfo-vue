export interface TopTab {
  label: string
  to: string
  /** Route names that belong to this top-level tab. */
  routeNames: string[]
}

export const TOP_TABS: TopTab[] = [
  { label: '主頁', to: '/', routeNames: ['home'] },
  { label: '貓咪', to: '/cats', routeNames: ['cats'] },
  { label: '比較', to: '/compare', routeNames: ['compare'] },
  { label: '敵人', to: '/enemies', routeNames: ['enemies'] },
  { label: '關卡', to: '/stage', routeNames: ['stage', 'stage-official', 'stage-custom'] },
  { label: '日曆', to: '/today', routeNames: ['today'] },
  { label: '轉蛋', to: '/gachas', routeNames: ['gachas', 'gacha-detail'] },
  { label: '合作', to: '/collabs', routeNames: ['collabs', 'collab-detail'] },
  { label: '聯組', to: '/combos', routeNames: ['combos'] },
  { label: '翻譯', to: '/translator', routeNames: ['translator'] },
]

export function topTabIndexByRouteName(name: unknown): number {
  const key = String(Array.isArray(name) ? name[0] ?? '' : name ?? '')
  if (!key) return -1
  return TOP_TABS.findIndex(tab => tab.routeNames.includes(key))
}

/** Returns the adjusted tab index after a horizontal swipe, or -1 at the edges. */
export function swipedTopTabIndex(currentIndex: number, deltaX: number): number {
  if (currentIndex < 0 || currentIndex >= TOP_TABS.length || deltaX === 0) return -1
  const next = currentIndex + (deltaX < 0 ? 1 : -1)
  return next >= 0 && next < TOP_TABS.length ? next : -1
}