<script setup lang="ts">
import { siteVersions } from '@/lib/site-info'
import { legacyUrl } from '@/lib/legacy'
</script>

<template>
  <footer class="app-footer">
    <div class="container footer-inner">
      <span>
        貓咪大戰爭 中文資訊網站 · 資料版本 Ver {{ siteVersions.japan }}（日） / {{ siteVersions.taiwan }}（台）
      </span>
      <span class="footer-links">
        <a :href="legacyUrl('/index.html')">舊版網站</a>
        <a :href="legacyUrl('/help.html')">使用說明</a>
        <a href="https://battlecatsinfo.github.io/" target="_blank" rel="noopener">上游專案</a>
      </span>
    </div>
  </footer>
</template>

<style scoped>
.app-footer {
  flex-shrink: 0;
  border-top: 1px solid var(--border);
  background: var(--surface);
  color: var(--text-dim);
  font-size: 0.85rem;
  padding: 1.1rem 0 1.4rem;
}

.footer-inner {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1.5rem;
  justify-content: space-between;
  align-items: center;
}

.footer-links {
  display: flex;
  gap: 1rem;
}
</style>