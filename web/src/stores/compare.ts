import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'

export const MAX_COMPARE = 4
const STORAGE_KEY = 'battlecatsinfo.compare.v1'

export interface CompareEntry {
  id: number
  /** Zero-based index into cat.forms (0 = 第一型態). */
  formIndex: number
}

function isEntry(value: unknown): value is CompareEntry {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<CompareEntry>
  return Number.isInteger(item.id) && Number.isInteger(item.formIndex) && item.id! >= 0 && item.formIndex! >= 0
}

function loadEntries(): CompareEntry[] {
  try {
    if (typeof localStorage === 'undefined') return []
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const out: CompareEntry[] = []
    for (const value of parsed) {
      if (!isEntry(value)) continue
      if (out.some(e => e.id === value.id && e.formIndex === value.formIndex)) continue
      out.push({ id: value.id, formIndex: value.formIndex })
      if (out.length >= MAX_COMPARE) break
    }
    return out
  } catch {
    return []
  }
}

export const useCompareStore = defineStore('compare', () => {
  const entries = ref<CompareEntry[]>(loadEntries())
  const count = computed(() => entries.value.length)
  const full = computed(() => count.value >= MAX_COMPARE)

  function has(id: number, formIndex: number): boolean {
    return entries.value.some(e => e.id === id && e.formIndex === formIndex)
  }

  /** @returns true when added, false when already present or the list is full. */
  function add(entry: CompareEntry): boolean {
    if (has(entry.id, entry.formIndex) || full.value) return false
    entries.value = [...entries.value, { id: entry.id, formIndex: entry.formIndex }]
    return true
  }

  function remove(id: number, formIndex: number) {
    entries.value = entries.value.filter(e => !(e.id === id && e.formIndex === formIndex))
  }

  function toggle(entry: CompareEntry): 'added' | 'removed' | 'full' {
    if (has(entry.id, entry.formIndex)) {
      remove(entry.id, entry.formIndex)
      return 'removed'
    }
    if (full.value) return 'full'
    add(entry)
    return 'added'
  }

  function clear() {
    entries.value = []
  }

  function replace(list: CompareEntry[]) {
    const next: CompareEntry[] = []
    for (const entry of list) {
      if (!isEntry(entry)) continue
      if (next.some(e => e.id === entry.id && e.formIndex === entry.formIndex)) continue
      next.push({ id: entry.id, formIndex: entry.formIndex })
      if (next.length >= MAX_COMPARE) break
    }
    entries.value = next
  }

  watch(
    entries,
    value => {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
        }
      } catch {
        // Storage can be unavailable in private modes; compare still works in-memory.
      }
    },
    { deep: true, flush: 'sync' }
  )

  return { entries, count, full, has, add, remove, toggle, clear, replace }
})