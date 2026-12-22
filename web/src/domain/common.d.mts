// Hand-written type declarations for src/domain/common.mjs (fetch-based shim).
// scripts/build-data.mjs copies both files into src/domain/generated/.

export const translatorStores: string[]

export class AutoIdb {
  static storeName: string | undefined
  static src: string | undefined
  static open(): Promise<{ _data: any; close(): void }>
  static get(db: { _data: any }, key: any): Promise<any>
  static getAll(db: { _data: any }): Promise<any>
}

export function loadScheme(domain: string, fields?: string[]): Promise<any>
export function loadTranslation(storeName: string): Promise<any[]>
export function fetchJson(url: string): Promise<any>
export function resolveProtoObject<T>(data: T): T

export interface StarCat {
  id: number
  name?: string
  icon?: string
}

export interface ConfigLike {
  unit: string
  range: string
  prec: number
  stagel: number
  stagef: string
  layout: number
  hansCrossSearch: boolean
  colorTheme: string | null
  starCats: StarCat[]
  getTreasure(i: number): number
  setTreasure(i: number, value: number | string | null): void
  getTreasures(): number[]
  getDefaultTreasures(): number[]
  exportData(): any
}

export const config: ConfigLike
export function toggleTheme(newValue?: string): void
export function resetTheme(): void
export const fetch: (url: string, options?: RequestInit) => Promise<Response>
export function getNumFormatter(prec?: number): Intl.NumberFormat
export function numStr(num: number): string
export function numStrT(num: number): string
export function numStrX(num: number): string
export function displayRange(num: number): string
export function displaySpeed(num: number): string
export function round(num: number, decimals?: number): number
export function floor(x: number): number
export function pagination(options: {
  page?: number
  min?: number
  max: number
  adjacentPages?: number
  displayPages?: number
  jump?: boolean
}): number[]
export function formatTemplate(template: string, params: any[], extra?: Record<string, any>): string
export function saveUrl(url: string, filename?: string): void
export function saveBlob(blob: Blob, filename?: string): void
export function getCombinations<T>(arr: T[]): T[][]
export const treasures: number[]