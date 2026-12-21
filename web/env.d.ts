/// <reference types="vite/client" />

declare module '*/mobile-enhance.js'

interface Window {
  /** Optional pinyin warm-up hook installed by overlay/mobile-enhance.js. */
  __bcPinyinWarm?: (texts: string[]) => void
  /** Optional legacy search module exposed by the home instant-search overlay. */
  __bcSearchModule?: unknown
}

interface ImportMetaEnv {
  /** Optional absolute URL of the legacy static site (e.g. https://host:11080) */
  readonly VITE_LEGACY_ORIGIN?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}