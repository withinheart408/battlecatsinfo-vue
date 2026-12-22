/** Shared data shapes used across views. */

export interface GachaIndexItem {
  slug: string
  name: string
  jp_name?: string
  en_name: string
  img: string
  width: number | string
  height: number | string
  type: 'normal' | 'rare' | 'event' | 'category' | string
  collab: boolean
  history?: string[]
}

export interface CollabNavItem {
  slug: string
  name: string
  jp_name: string
  en_name: string
  img: string | null
}

export type HistoryYear = [year: string, durations: [string, string, string][]]

export interface CollabIndex {
  nav: CollabNavItem[]
  jp_history: HistoryYear[]
  tw_history: HistoryYear[]
}

export interface CollabPool {
  slug: string
  name: string
  jp_name: string
  img: string
  width: number
  height: number
}

export interface CollabReward {
  id?: string
  name?: string
  cat_id?: number
  cat_lv?: number
  icon: string
}

export interface CollabStage {
  stage: string
  name: string
  jp_name?: string
  len: number
  stars: (string | number | undefined)[]
  rewards: CollabReward[]
}

export interface CollabDetail {
  slug: string
  collab: {
    tw_name: string
    jp_name: string
    en_name: string
    pools?: string[]
    img?: string
    links?: Record<string, string>
    stamp?: number[]
    buy?: number[]
    other?: number[]
    enemies?: number[]
    stages?: string[]
  }
  pools: CollabPool[]
  stages: CollabStage[]
}

export interface ComboScheme {
  names: string[]
  descriptions: string[]
  values: (number | string)[][]
  levels: string[]
  requirements: Record<string, string>
  categories: Record<string, string>
}

export type ComboRow = [name: string, type: number, level: number, units: [number, number][], requirement: number, category?: number]

export interface FormattedCombo {
  name: string
  desc: string
  requirement: string | null
  units: [number, number][]
  category: string | undefined
}

export interface TranslationRow {
  i?: number
  tw?: string
  jp?: string
  en?: string
  kr?: string
}

export interface GachaDetailData {
  slug: string
  pool: {
    tw_name: string
    jp_name: string
    en_name: string
    img: string
    type: string
    tw_url?: string
    jp_url?: string
    collab?: [string, string]
    stage?: string
    history?: string[]
    ticket?: string
    [key: string]: any
  }
  width: number
  height: number
  data: any
}