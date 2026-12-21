<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { NAlert, NButton, NResult } from '@/ui'
import { isLegacyPagePath, legacyOrigin, legacyUrl } from '@/lib/legacy'

const route = useRoute()
const router = useRouter()
const redirected = ref(false)
const hasLegacyOrigin = !!legacyOrigin()

const legacyTarget = (() => {
  if (!isLegacyPagePath(route.path)) return ''
  const qs = new URLSearchParams()
  for (const [key, value] of Object.entries(route.query)) {
    if (Array.isArray(value)) value.forEach(v => v != null && qs.append(key, String(v)))
    else if (value != null) qs.set(key, String(value))
  }
  const search = qs.toString()
  return legacyUrl(`${route.path}${search ? `?${search}` : ''}`)
})()

onMounted(() => {
  if (legacyTarget && hasLegacyOrigin) {
    redirected.value = true
    window.location.replace(legacyTarget)
  }
})
</script>

<template>
  <div class="container">
    <div v-if="legacyTarget" class="panel legacy-box">
      <template v-if="redirected">
        <h1>正在前往舊版頁面…</h1>
        <p class="muted">此功能尚未遷移到 Vue 版。</p>
        <p><NButton tag="a" :href="legacyTarget" type="primary">若沒有自動跳轉，請點此前往</NButton></p>
      </template>
      <template v-else>
        <NAlert type="info" :show-icon="false" class="legacy-alert">
          <template #header>此頁面尚未遷移</template>
          <p class="legacy-path"><code>{{ route.fullPath }}</code></p>
          <p class="muted">
            目前仍由舊版靜態網站提供，請設定 <code>VITE_LEGACY_ORIGIN</code>
            或從新版首頁開啟已遷移的功能。
          </p>
        </NAlert>
        <p class="legacy-actions">
          <NButton tag="a" :href="legacyTarget" type="primary">前往舊版頁面</NButton>
          <NButton secondary @click="router.push('/')">回到首頁</NButton>
        </p>
      </template>
    </div>
    <div v-else class="panel notfound">
      <NResult status="404" title="找不到頁面" description="網址可能輸入錯誤，或是頁面已經搬移。">
        <template #footer>
          <NButton type="primary" @click="router.push('/')">回到首頁</NButton>
        </template>
      </NResult>
    </div>
  </div>
</template>

<style scoped>
.legacy-box,
.notfound {
  max-width: 640px;
  margin: 3rem auto;
  padding: 2rem;
  text-align: center;
}

.legacy-alert {
  text-align: left;
}

.legacy-path {
  margin: 0 0 0.5rem;
}

.legacy-alert p:last-child {
  margin-bottom: 0;
}

.legacy-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.6rem;
  margin: 1.2rem 0 0;
}
</style>