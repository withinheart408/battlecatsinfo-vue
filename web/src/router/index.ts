import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

export const routes: RouteRecordRaw[] = [
    {
      path: '/',
      name: 'home',
      component: () => import('@/views/HomeView.vue'),
      meta: { title: '主頁' },
    },
    {
      path: '/cats',
      alias: ['/search', '/search.html'],
      name: 'cats',
      component: () => import('@/views/CatSearchView.vue'),
      meta: { title: '貓咪搜尋' },
    },
    {
      path: '/compare',
      name: 'compare',
      component: () => import('@/views/CompareView.vue'),
      meta: { title: '貓咪比較' },
    },
    {
      path: '/compare.html',
      redirect: to => ({ path: '/compare', query: to.query, hash: to.hash }),
    },
    {
      path: '/enemies',
      alias: ['/esearch', '/esearch.html'],
      name: 'enemies',
      component: () => import('@/views/EnemySearchView.vue'),
      meta: { title: '敵人搜尋' },
    },
    {
      path: '/today',
      alias: ['/today.html'],
      name: 'today',
      component: () => import('@/views/TodayView.vue'),
      meta: { title: '今日活動日曆' },
    },
    {
      path: '/unit',
      alias: ['/unit.html'],
      name: 'cat-detail',
      component: () => import('@/views/CatDetailView.vue'),
      meta: { title: '貓咪詳細' },
    },
    {
      path: '/enemy',
      alias: ['/enemy.html'],
      name: 'enemy-detail',
      component: () => import('@/views/EnemyDetailView.vue'),
      meta: { title: '敵人詳細' },
    },
    {
      path: '/translator',
      alias: ['/translator.html'],
      name: 'translator',
      component: () => import('@/views/TranslatorView.vue'),
      meta: { title: '翻譯工具' },
    },
    {
      path: '/combos',
      alias: ['/combos.html'],
      name: 'combos',
      component: () => import('@/views/CombosView.vue'),
      meta: { title: '貓咪聯組一覽' },
    },
    {
      path: '/gachas',
      alias: ['/gachas.html'],
      name: 'gachas',
      component: () => import('@/views/GachasView.vue'),
      meta: { title: '轉蛋一覽' },
    },
    {
      path: '/gachas/:slug',
      name: 'gacha-detail',
      component: () => import('@/views/GachaDetailView.vue'),
      meta: { title: '轉蛋詳細' },
    },
    {
      path: '/collabs',
      alias: ['/collabs.html'],
      name: 'collabs',
      component: () => import('@/views/CollabsView.vue'),
      meta: { title: '合作一覽' },
    },
    {
      path: '/collabs/:slug',
      name: 'collab-detail',
      component: () => import('@/views/CollabDetailView.vue'),
      meta: { title: '合作活動' },
    },
    {
      path: '/stage',
      alias: ['/stage.html'],
      name: 'stage',
      component: () => import('@/views/StageView.vue'),
      props: { mode: 'default' },
      meta: { title: '關卡資訊', stageMode: 'default' },
    },
    {
      path: '/stage/official',
      alias: ['/stage2.html'],
      name: 'stage-official',
      component: () => import('@/views/StageView.vue'),
      props: { mode: 'official' },
      meta: { title: '關卡資訊（官方分類）', stageMode: 'official' },
    },
    {
      path: '/stage/custom',
      alias: ['/stage3.html'],
      name: 'stage-custom',
      component: () => import('@/views/StageView.vue'),
      props: { mode: 'custom' },
      meta: { title: '關卡資訊（特製分類）', stageMode: 'custom' },
    },
    {
      path: '/settings',
      alias: ['/settings.html'],
      name: 'settings',
      component: () => import('@/views/SettingsView.vue'),
      meta: { title: '設定' },
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('@/views/NotFoundView.vue'),
      meta: { title: '找不到頁面' },
    },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition
    if (
      to.path === from.path &&
      to.query.id === from.query.id &&
      to.query.form !== from.query.form
    ) {
      return false
    }
    if (to.hash) {
      return { el: to.hash, top: 72, behavior: 'smooth' }
    }
    return { top: 0 }
  },
})

router.afterEach(to => {
  const title = to.meta.title as string | undefined
  document.title = title ? `${title} | 貓咪大戰爭 中文資訊網站` : '貓咪大戰爭 中文資訊網站'
})

export default router