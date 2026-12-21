<script setup lang="ts">
import { computed } from 'vue'
import { NConfigProvider, darkTheme, zhTW } from '@/ui'
import { darkOverrides, lightOverrides } from '@/ui/theme'
import TopNav from '@/components/TopNav.vue'
import AppFooter from '@/components/AppFooter.vue'
import { usePrefsStore } from '@/stores/prefs'

const prefs = usePrefsStore()
const theme = computed(() => (prefs.isDark ? darkTheme : null))
const overrides = computed(() => (prefs.isDark ? darkOverrides : lightOverrides))
</script>

<template>
  <NConfigProvider :theme="theme" :theme-overrides="overrides" :locale="zhTW" abstract>
    <TopNav />
    <main class="page">
      <RouterView />
    </main>
    <AppFooter />
  </NConfigProvider>
</template>