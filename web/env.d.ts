/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Optional absolute URL of the legacy static site (e.g. https://host:11080) */
  readonly VITE_LEGACY_ORIGIN?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}