import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  config,
  toggleTheme,
  resetTheme,
  saveBlob,
  type StarCat,
} from '@/domain/generated/common.mjs'
import { TREASURES } from '@/lib/treasures'

export type ThemeMode = 'light' | 'dark' | ''
export type UnitMode = 'S' | 'F'
export type RangeMode = 'n' | 'u'

/**
 * Reactive wrapper around the legacy localStorage-backed config.
 * Every mutation is written through to the same keys the legacy site uses.
 */
export const usePrefsStore = defineStore('prefs', () => {
  const version = ref(0)
  function bump() {
    version.value++
  }

  const unit = ref<UnitMode>(config.unit === 'F' ? 'F' : 'S')
  const range = ref<RangeMode>(config.range === 'u' ? 'u' : 'n')
  const prec = ref<number>(config.prec)
  const stagel = ref<number>(config.stagel)
  const stagef = ref<string>(config.stagef)
  const layout = ref<number>(config.layout)
  const hansCrossSearch = ref<boolean>(config.hansCrossSearch)
  const storedTheme = localStorage.getItem('theme')
  const themePref = ref<ThemeMode>(storedTheme === 'dark' || storedTheme === 'light' ? storedTheme : '')
  const theme = ref<ThemeMode>(document.documentElement.classList.contains('dark') ? 'dark' : 'light')
  const starCats = ref<StarCat[]>(config.starCats)
  const treasures = ref<number[]>(config.getTreasures())

  const isDark = computed(() => theme.value === 'dark')

  function setUnit(value: UnitMode) {
    unit.value = value
    config.unit = value
    bump()
  }

  function setRange(value: RangeMode) {
    range.value = value
    config.range = value
    bump()
  }

  function setPrec(value: number) {
    prec.value = value
    config.prec = value
    bump()
  }

  function setStageL(value: number) {
    stagel.value = value
    config.stagel = value
    bump()
  }

  function setStageF(value: string) {
    stagef.value = value
    config.stagef = value
    bump()
  }

  function setLayout(value: number) {
    layout.value = value
    config.layout = value
    bump()
  }

  function setHansCrossSearch(value: boolean) {
    hansCrossSearch.value = value
    config.hansCrossSearch = value
    bump()
  }

  function applyTheme(value: ThemeMode) {
    if (value === '') {
      resetTheme()
    } else {
      toggleTheme(value)
    }
    themePref.value = value
    theme.value = document.documentElement.classList.contains('dark') ? 'dark' : 'light'
    bump()
  }

  function toggleThemeMode() {
    toggleTheme()
    themePref.value = config.colorTheme === 'dark' ? 'dark' : 'light'
    theme.value = document.documentElement.classList.contains('dark') ? 'dark' : 'light'
  }

  // Follow OS colour-scheme changes while the preference is "system".
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    mq.addEventListener?.('change', (e) => {
      if (themePref.value !== '') return
      document.documentElement.classList[e.matches ? 'add' : 'remove']('dark')
      theme.value = e.matches ? 'dark' : 'light'
      bump()
    })
  }

  function setStarCats(list: StarCat[]) {
    starCats.value = list
    config.starCats = list
    bump()
  }

  function removeStarCat(id: number) {
    setStarCats(starCats.value.filter(c => c.id !== id))
  }

  function setTreasure(id: number, value: number) {
    const v = Math.min(300, Math.max(0, Math.round(Number.isFinite(value) ? value : 0)))
    config.setTreasure(id, v)
    treasures.value = config.getTreasures()
    bump()
  }

  function resetTreasures() {
    config.getDefaultTreasures().forEach((v, i) => config.setTreasure(i, v))
    treasures.value = config.getTreasures()
    bump()
  }

  function exportSettings() {
    const data = config.exportData()
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const d = new Date()
    const p = (n: number) => String(n).padStart(2, '0')
    const filename = `battlecatsinfo-settings-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`
    saveBlob(blob, filename)
    return filename
  }

  function prefLabel(id: number) {
    const t = TREASURES[id]
    return t ? (t.jp ? `${t.name}（${t.jp}）` : t.name) : `#${id}`
  }

  return {
    version,
    unit,
    range,
    prec,
    stagel,
    stagef,
    layout,
    hansCrossSearch,
    themePref,
    theme,
    isDark,
    starCats,
    treasures,
    setUnit,
    setRange,
    setPrec,
    setStageL,
    setStageF,
    setLayout,
    setHansCrossSearch,
    applyTheme,
    toggleThemeMode,
    setStarCats,
    removeStarCat,
    setTreasure,
    resetTreasures,
    exportSettings,
    prefLabel,
  }
})