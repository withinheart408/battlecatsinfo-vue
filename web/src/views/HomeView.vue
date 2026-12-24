<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { NButton, NInput, NTag } from '@/ui'
import { siteVersions } from '@/lib/site-info'
import { legacyUrl } from '@/lib/legacy'
import { rollsUrl } from '@/lib/rolls'
import { optImage } from '@/lib/images'

const router = useRouter()
const keyword = ref('')

interface HomeCard {
  label: string
  desc: string
  to?: string
  legacy?: string
  href?: string
  img?: string
  emoji?: string
  accent?: string
}

const cards: HomeCard[] = [
  { label: '貓咪搜尋', desc: '篩選、排序全部貓咪', to: '/cats', img: '/img/i/o/cats.png', accent: '#0d8c87' },
  { label: '敵人搜尋', desc: '篩選、排序全部敵人', to: '/enemies', img: '/img/i/o/enemy.png', accent: '#c05621' },
  { label: '轉蛋一覽', desc: '各轉蛋池機率與內容', to: '/gachas', img: '/img/i/o/gacha.png', accent: '#6b46c1' },
  {
    label: '抽卡排程預測',
    desc: '模擬兩條抽卡軌道、尋找貓咪與未來活動（外部工具）',
    href: rollsUrl(),
    emoji: '🎰',
    accent: '#6b46c1',
  },
  { label: '關卡資訊', desc: '關卡敵人、掉寶與獎勵', to: '/stage', img: '/img/i/o/stageUL.png', accent: '#2b6cb0' },
  { label: '今日活動日曆', desc: '今天開放的關卡、降臨與限時時段', to: '/today', emoji: '📅', accent: '#0d8c87' },
  { label: '關卡表', desc: '各章節關卡一覽表', legacy: '/schedule.html', emoji: '🗓️', accent: '#2b6cb0' },
  { label: '月間任務搜索工具', desc: '依敵人尋找可刷的關卡', legacy: '/enemy_stage_search.html', emoji: '🔎', accent: '#2b6cb0' },
  { label: '關卡資訊（官方分類）', desc: '官方章節分類檢視', to: '/stage/official', emoji: '🗺️', accent: '#2b6cb0' },
  { label: '關卡資訊（特製分類）', desc: '自訂分類檢視', to: '/stage/custom', emoji: '🧭', accent: '#2b6cb0' },
  { label: '貓咪獎章', desc: 'Meow Medal 一覽', legacy: '/medal.html', emoji: '🏅', accent: '#b7791f' },
  { label: '等級排行獎勵', desc: '等排報酬一覽', legacy: '/rank.html', emoji: '🎖️', accent: '#b7791f' },
  { label: '聯組一覽', desc: '全部貓咪聯組與效果', to: '/combos', emoji: '🔗', accent: '#0d8c87' },
  { label: 'ImgCut 編輯器', desc: '拆解遊戲角色圖檔', legacy: '/imgcut.html', emoji: '✂️', accent: '#4a5568' },
  { label: '貓咪比較', desc: '並排比較多隻貓咪', to: '/compare', emoji: '⚖️', accent: '#4a5568' },
  { label: '貓咪圖鑑', desc: '圖鑑式瀏覽貓咪', legacy: '/cat_guide.html', emoji: '📖', accent: '#4a5568' },
  { label: '合作一覽', desc: '歷年合作活動與轉蛋', to: '/collabs', emoji: '🤝', accent: '#6b46c1' },
  { label: '遊戲用語對照', desc: '中日英韓翻譯查詢', to: '/translator', emoji: '🌐', accent: '#6b46c1' },
  { label: '設定', desc: '單位、主題與寶物', to: '/settings', emoji: '⚙️', accent: '#4a5568' },
  { label: '其他功能', desc: '更多小工具與頁面', legacy: '/other.html', emoji: '🧰', accent: '#4a5568' },
  { label: '舊版網站首頁', desc: '完整舊版介面與所有舊工具', legacy: '/index.html', emoji: '🗂️', accent: '#4a5568' },
]

function submit() {
  const q = keyword.value.trim()
  router.push(q ? { path: '/cats', query: { q } } : '/cats')
}

const externalLinks = [
  { label: 'Discord 社群', href: 'https://discord.gg/A9gZeDu2mv' },
  { label: 'GitHub 專案', href: 'https://github.com/battlecatsinfo/battlecatsinfo.github.io' },
  { label: '巴哈姆特討論串', href: 'https://forum.gamer.com.tw/C.php?bsn=23772&snA=20316' },
]
</script>

<template>
  <div class="container">
    <section class="hero panel">
      <div class="hero-text">
        <p class="hero-kicker">THE BATTLE CATS INFO</p>
        <h1>貓咪大戰爭 中文資訊網站</h1>
        <p class="hero-sub">
          以 Vue 3 重構的新版介面：貓咪與敵人搜尋、聯組、轉蛋、合作、翻譯工具一次到位。
        </p>
        <form class="hero-search" role="search" @submit.prevent="submit">
          <NInput
            v-model:value="keyword"
            size="large"
            clearable
            placeholder="搜尋貓咪名稱或 ID，例如：巴哈姆特 / 77"
            aria-label="搜尋貓咪"
          />
          <NButton type="primary" size="large" attr-type="submit">搜尋貓咪</NButton>
        </form>
        <p class="hero-version muted small">
          資料版本：日版 Ver {{ siteVersions.japan }} · 台版 Ver {{ siteVersions.taiwan }}
        </p>
      </div>
    </section>

    <section class="section">
      <h2 class="section-title">功能總覽</h2>
      <div class="card-grid">
        <template v-for="card in cards" :key="card.label">
          <RouterLink v-if="card.to" :to="card.to" class="feature-card panel" :style="{ '--card-accent': card.accent }">
            <span class="card-art">
              <img v-if="card.img" :src="optImage(card.img, 160)" :alt="card.label" loading="lazy" />
              <span v-else class="card-emoji" aria-hidden="true">{{ card.emoji }}</span>
            </span>
            <span class="card-body">
              <strong>{{ card.label }}</strong>
              <span class="card-desc">{{ card.desc }}</span>
              <NTag size="tiny" type="primary" :bordered="false" class="card-tag">Vue 新版</NTag>
            </span>
          </RouterLink>
          <a
            v-else-if="card.href"
            :href="card.href"
            target="_blank"
            rel="noopener"
            class="feature-card panel"
            :style="{ '--card-accent': card.accent }"
          >
            <span class="card-art">
              <img v-if="card.img" :src="optImage(card.img, 160)" :alt="card.label" loading="lazy" />
              <span v-else class="card-emoji" aria-hidden="true">{{ card.emoji }}</span>
            </span>
            <span class="card-body">
              <strong>{{ card.label }}</strong>
              <span class="card-desc">{{ card.desc }}</span>
              <NTag size="tiny" type="success" :bordered="false" class="card-tag">外部工具</NTag>
            </span>
          </a>
          <a v-else :href="legacyUrl(card.legacy!)" class="feature-card panel" :style="{ '--card-accent': card.accent }">
            <span class="card-art">
              <img v-if="card.img" :src="optImage(card.img, 160)" :alt="card.label" loading="lazy" />
              <span v-else class="card-emoji" aria-hidden="true">{{ card.emoji }}</span>
            </span>
            <span class="card-body">
              <strong>{{ card.label }}</strong>
              <span class="card-desc">{{ card.desc }}</span>
              <NTag size="tiny" :bordered="false" class="card-tag">舊版頁面</NTag>
            </span>
          </a>
        </template>
      </div>
    </section>

    <section class="section external">
      <h2 class="section-title">相關連結</h2>
      <div class="row">
        <NButton
          v-for="link in externalLinks"
          :key="link.href"
          tag="a"
          :href="link.href"
          target="_blank"
          rel="noopener"
          secondary
        >
          {{ link.label }} ↗
        </NButton>
      </div>
    </section>
  </div>
</template>

<style scoped>
.hero {
  padding: clamp(1.5rem, 1rem + 3vw, 3rem);
  background:
    radial-gradient(1200px 400px at 100% -20%, var(--accent-soft), transparent 60%),
    var(--surface);
  margin-bottom: 2rem;
}

.hero-kicker {
  letter-spacing: 0.18em;
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--accent-strong);
  margin-bottom: 0.4rem;
}

.hero h1 {
  font-size: clamp(1.7rem, 1.3rem + 2.2vw, 2.6rem);
  margin-bottom: 0.4rem;
}

.hero-sub {
  color: var(--text-dim);
  max-width: 46em;
  margin-bottom: 1.2rem;
}

.hero-search {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  max-width: 560px;
}

.hero-search :deep(.n-input) {
  flex: 1 1 240px;
}

.hero-version {
  margin: 0.9rem 0 0;
}

.section {
  margin-bottom: 2.25rem;
}

.section-title {
  font-size: 1.2rem;
  margin-bottom: 0.9rem;
}

.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 0.9rem;
}

.feature-card {
  display: flex;
  gap: 0.85rem;
  align-items: center;
  padding: 0.8rem 0.95rem;
  color: var(--text);
  text-decoration: none;
  border-left: 4px solid var(--card-accent, var(--accent));
  transition: transform 0.14s ease, box-shadow 0.14s ease;
}

.feature-card:hover {
  text-decoration: none;
  transform: translateY(-2px);
  box-shadow: var(--shadow);
}

.card-art {
  width: 68px;
  height: 68px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 10px;
  background: var(--surface-2);
  overflow: hidden;
}

.card-art img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.card-emoji {
  font-size: 1.9rem;
}

.card-body {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  min-width: 0;
}

.card-body strong {
  font-size: 1rem;
}

.card-desc {
  color: var(--text-dim);
  font-size: 0.84rem;
}

.card-tag {
  align-self: flex-start;
  margin-top: 0.25rem;
}
</style>