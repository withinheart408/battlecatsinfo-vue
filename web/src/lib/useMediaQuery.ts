import { onBeforeUnmount, onMounted, ref } from 'vue'

/** Reactive CSS media-query flag. Falls back to false where matchMedia is unavailable. */
export function useMediaQuery(query: string) {
  const supports = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  const matches = ref(supports ? window.matchMedia(query).matches : false)
  let mql: MediaQueryList | null = null

  function onChange(event: MediaQueryListEvent) {
    matches.value = event.matches
  }

  onMounted(() => {
    if (!supports) return
    mql = window.matchMedia(query)
    matches.value = mql.matches
    mql.addEventListener?.('change', onChange)
  })

  onBeforeUnmount(() => {
    mql?.removeEventListener?.('change', onChange)
  })

  return matches
}