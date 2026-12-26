# battlecatsinfo — Vue 3 前端

`battlecatsinfo` 静态站点的现代前端重写，Vue 3 + TypeScript + Vite + Vue Router + Pinia。
构建产物是纯静态 SPA，数据与旧站共用同一套 `data/` 原始数据。

## 技术栈

- Vue 3.5（`<script setup>` + Composition API）、TypeScript
- Vite 8（构建）、Vue Router 5（history 模式）、Pinia 4（偏好设置与目录数据缓存）
- Naive UI 2（Vue 3 组件库）：经 `src/ui/index.ts` 具名按需引入（依赖 tree-shaking），`src/ui/theme.ts` 提供明暗主题令牌对齐站点配色；`App.vue` 仅挂 `NConfigProvider`，重型组件（弹窗/选择器/分页/标签页等）随路由或异步组件按需加载，首屏 gzip ≈ 99 KB
- valibot 1（`src/lib/data-schemas.ts`）：JSON 数据边界的运行时校验，校验失败抛出带字段路径的 `DataValidationError`
- ESLint 9（flat config）、Vitest + happy-dom + `@vue/test-utils`、Playwright（`e2e/smoke.spec.ts` 冒烟）；GitHub Actions `web-ci.yml` 在 `web/**` 变化时跑全套检查
- 持续同步上游的约定见 [`UPSTREAM.md`](./UPSTREAM.md)，日常用 `npm run sync-upstream` 一键合并并验证

## 目录

```
web/
├─ scripts/build-data.mjs   从旧站构建产物生成 SPA 所需的数据与代码
├─ scripts/mirror-external-images.py  把外部图床图片镜像为本地 WebP（public/ext-img/v1）并生成对照表
├─ scripts/optimize-images.py  把旧站 PNG 批量转 WebP，并生成 160/320/640 宽度变体
├─ public/                  图标、manifest、以及生成的 data/（git 忽略）
├─ src/
│  ├─ components/           顶栏、底栏、筛选芯片组、分页条、即时搜索框，以及 detail/ 详情页表格与能力组件
│  ├─ domain/               旧站数据层适配：common.mjs（fetch 版 shim）+ 生成的 unit/search
│  ├─ generated/            旧站 parser.js 与 options.json（生成物，git 忽略）
│  ├─ lib/                  筛选定义、表达式编译、宝物表、旧站链接助手、关卡领域助手（stage.ts / stageDetail.ts / stageSearch.ts）、關卡推薦出戰貓咪（stageRecommend.ts）、比较指标（compareMetrics.ts）、猫咪列表过滤（catListFilter.ts）、猫咪详情（catDetail.ts）、敌人详情（enemyDetail.ts）、今日活动日历数据规则（todayEvents.ts）、转蛋活动倒计时（gachaSchedule.ts）、顶部导航滑动映射（topTabs.ts）、数据校验（data-schemas.ts）、即时搜索（liveSearch.ts）、优化图片 URL（images.ts）
│  ├─ stores/               catalog（数据）、prefs（主题/语言/收藏/宝物等偏好）
│  ├─ router/               路由表
│  ├─ ui/                   Naive UI 具名导出与明暗主题 themeOverrides
│  └─ views/                各页面
└─ tests/                   单测与视图冒烟测试
```

## 已迁移页面（Vue 路由）

| 路由 | 页面 |
| --- | --- |
| `/` | 首頁（功能總覽） |
| `/cats`（别名 `/search`、`/search.html`） | 貓咪搜尋：名稱/ID 跨簡繁搜尋、稀有度/敵人屬性/攻擊類型/能力篩選、自動與手動篩選式、排序、分頁、收藏 |
| `/enemies`（别名 `/esearch`、`/esearch.html`） | 敵人搜尋：屬性/種類/攻擊類型/能力篩選、排序、分頁 |
| `/today`（别名 `/today.html`） | 今日活動日曆：依日期/星期/時間匯總當天開放的常駐、降臨、限時活動；支援前後日切換、繁中版/日文版規則、即時進行中狀態與進度，連到關卡/貓咪詳細 |
| `/unit`（别名 `/unit.html`） | 貓咪詳細：頂部型態縮圖與吸頂型態分頁（一/二/三/四階只顯示目前所選階，`?form=3` 可深鏈與刷新保持）、詳細/簡易雙佈局、五級數值表（預設等級由高到低排列，手機首屏先看到最高等級）、形態描述與進化素材、本能/超本能 NP 消耗互動表、其他加成、本能玉、聯組、經驗值與成長圖表、ImgCut 彈窗 |
| `/enemy`（别名 `/enemy.html`） | 敵人詳細：倍率即時計算、屬性/能力（含連續攻擊、惡魔盾等互動切換）、出現關卡分組彈窗與外部工具 |
| `/translator`（别名 `/translator.html`） | 翻譯工具（繁中/簡中/日文對照，含貓咪、敵人、關卡、道具、獎章等詞條） |
| `/combos`（别名 `/combos.html`） | 貓咪聯組一覽 |
| `/gachas`（别名 `/gachas.html`） | 轉蛋一覽（依常駐/活動/稀有/分類/合作分頁 + 關鍵字；卡片顯示進行中／即將開始活動倒數） |
| `/gachas/:slug` | 轉蛋詳細（分類、一般、稀有、活動等不同格式；頂部顯示活動倒數與檔期區間） |
| `/collabs`（别名 `/collabs.html`） | 合作活動一覽 + 合作活動史 |
| `/collabs/:slug` | 合作活動詳細（轉蛋、角色、敵人、關卡、連結） |
| `/stage`（别名 `/stage.html`） | 關卡資訊：分類/地圖/關卡選擇器、星數倍率、出現條件、獎勵/素材/時間獎勵、EX 關卡、敵人表、依敵人自動推薦出戰貓咪、固定編成與提示彈窗、名稱搜尋、進階篩選 |
| `/stage/official`（别名 `/stage2.html`） | 關卡資訊（官方分類視圖，共用 `StageView`） |
| `/stage/custom`（别名 `/stage3.html`） | 關卡資訊（特製分類視圖，共用 `StageView`） |
| `/settings`（别名 `/settings.html`） | 設定：一般、備份、快取、我的最愛、寶物 |

尚未迁移的页面（完整關卡表 `schedule.html`、月間任務、獎章、排獎勵、ImgCut、圖鑑、動畫、DPS 圖表等）
通过 `src/lib/legacy.ts` 生成旧站链接：

- 生产环境默认：Vue 站与旧站同主机、旧站端口 `11080`（当前端口 `11081` 时自动指向同主机 `:11080`）
- 可用 `VITE_LEGACY_ORIGIN` 在构建时覆盖
- 直接访问未迁移的 `.html` 路径会由 404 视图在挂载后跳转到对应的旧站页面
- 顶栏入口：主頁、貓咪、比較、敵人、關卡、日曆（Vue `/today`）、轉蛋、合作、聯組、翻譯，以及保留的舊站「月間任務、舊版網站（`/index.html`）」；首页功能总览新增「今日活動日曆」卡片，底栏保留「舊版網站」链接。旧站链接会被 `overlay/mobile-enhance.js` 隐藏（只保留明确的「舊版網站」入口），因此今日日历页尾不再直接挂 `schedule.html` 链接。

### 貓咪比較的能力加成數值

`/compare` 的「基本數值」分組（HP、攻擊力、DPS）直接顯示計入能力後的數值，不再另開重複分組：主值取所有合法組合中的最高值，下方以遊戲內能力圖示（`/img/i/a/<abNo>.png`，滑過顯示短名如善攻、耐打、暴擊，點擊可跳至 `/cats?abs=...` 篩選擁有該能力的貓咪）標示生效能力，依序再接相對長條、差值小字、「基本 …」原始值，以及與老站一致的逐項／組合細分明細（`.breakdown-lines` / `.breakdown-line`，每列「能力短名 數值」，包含主值那一組）；能力加成、組合與圖示都由 `src/lib/compareMetrics.ts` 的 `computeAbilityBoost` 產生：

- 對屬類能力：善攻、超大傷害／極度傷害、很耐打／超耐打、超獸／超生命體／超賢者／怪人特效、終結魔女／終結使徒（假設敵方同時符合該貓的目標屬性與特殊類別；超獸／超賢者等特效不依賴 `form.trait` 位元）。
- 其他增傷／防禦能力：增攻（以觸發後最大加成計）、暴擊、波動／小波動、烈波／小烈波、爆波、渾身，以及有效 HP 會計入的攻擊無效與降攻。
- 組合枚舉與老站 `updateHpBaha` / `updateAtkBaha` 相同：依 `form.ab` 順序對 `HP_MULTI_AB` / `ATK_MULTI_AB` 取所有非空組合，跳過老站規則中的非法組合（終結魔女／終結使徒與善攻／大傷／耐打／超獸等互斥；四種殺手特效（超獸、超生命體等）最多取一；超獸等與攻擊無效／降攻的組合限制），所以會列出基本值、各能力單項值與所有合法組合值（含主值組合；例如 718 三角錐貓 Lv50 HP：基本 29,700、超生命體 42,428、耐打 118,800、超生命體・耐打 169,714，攻擊力：基本 7,290、超生命體 11,664，DPS：基本 2,543、超生命體 4,068）。
- 攻擊力以最大觸發計算，DPS 以期望值（暴擊、波動、烈波、爆波、渾身機率加權）計算，數值取整與老站一致：HP／攻擊力每段各自向下取整（`Math.floor`），DPS 為 `floor(30 * Σ floor(expectedAtk) / attackF)`（同老站 `formatDPS`，例如 718 三角錐貓 Lv50 超生命體 HP 169,714／攻擊力 11,664／DPS 4,068）；僅對塔生效的「善於攻城」不混入一般對屬數值。沒有加成的欄位只顯示基本值、不帶圖示、「基本」小字與明細；只有單一能力時仍照老站列出該能力列（例如 718 攻擊力列出「超生命體 11,664」、DPS 列出「超生命體 4,068」）；全部比較對象都沒有上述能力時不顯示能力加成說明。頁首的長條／能力加成等解釋文字預設折疊在「數值說明」`<details>` 裡，只顯示「已加入 N/4 隻」，點擊才展開。
- 同列最佳項以內聯 SVG 皇冠（`.best-mark` / `.best-crown`，`currentColor` 跟隨 `--accent-strong` 與文字同色）緊接原文案（最高／最多／最遠／最快／最短／最低），保留方向語意；非最佳與「相同」不顯示皇冠，「數值說明」同步標明粗體數值與皇冠為該列最佳。
- 表頭攻擊對象、生效能力、敵人屬性、能力／效果、抗性、無效等遊戲圖示皆由 `components/CatFilterIcon.vue` 搭配 `lib/catFilterLinks.ts` 轉成可按鈕（有 hover / focus 回饋與「篩選擁有…能力的貓咪／篩選攻擊…的貓咪」提示）：能力、抗性、無效圖示連到 `/cats?abs=<篩選表達式>`，攻擊對象圖示連到 `/cats?traits=<篩選表達式>`；搜尋頁會直接選中對應篩選 chip 並列出結果（例如超耐打 9 隻、鋼鐵敵人篩選）。無對應篩選條件的圖示維持純圖示。
- 表格用 `table-layout: fixed`，左側項目欄固定寬度（桌面 100px、手機 76px），其餘各貓欄位平均分配剩餘寬度（手機貓欄最小寬度 118px，兩隻貓在 360px 寬螢幕也不橫向溢出；三隻以上才需橫向捲動）。同一數值列只要有任何一隻貓帶能力圖示，該列所有貓欄都會保留同高的圖示佔位（`.boost-tags`），沒有圖示的欄位留空，確保各欄長條與差值水平對齊。
- 每隻貓表頭只顯示編號 `#id`（不帶形態文字），下方以遊戲內屬性圖示（`/img/i/e/<index>.png`，不帶文字標籤，滑過顯示「攻擊對象：完整屬性名」）標示 `form.trait` 針對的敵人屬性；表格底部的「敵人屬性」列仍保留圖示＋文字完整清單。

### 相似貓咪

- **入口**：貓詳情頁的操作區「找相似貓咪」按鈕，以及 `/compare` 每隻貓表頭左上角的「相似」連結（`components/SimilarCatsDialog.vue`，詳情與比較頁共用）。詳情頁會帶入目前選中的形態；比較頁帶入該欄的形態索引。
- **結果**：彈窗列出最相近的 12 隻貓，每列顯示縮圖、名稱、編號、稀有度、相似度百分比、共同能力圖示與名稱、相近原因（同稀有度、攻擊對象相同／相近、數值相近）、滿級 HP／DPS／射程／價格與形態等級；可直接「加入比較」（已在清單顯示「已比較」，滿 4 隻時停用）或點縮圖／名稱／「查看 →」跳到該貓對應形態的 `/unit?id=...&form=...`。手機 360px 寬度下不橫向溢出，列表在彈窗內捲動；12 張縮圖少量且即時載入，避免慢網下出現空白佔位。
- **相似度演算法**（`src/lib/similarCats.ts`）：以指定形態為基準，所有比較對象克隆後套用到滿級 `min(60, cat.maxLevel)`（同形態索引；候選形態較少時夾到最後一階）。特徵包含 HP、攻擊力、DPS、射程、跑速、攻擊週期、價格、冷卻、KB 的對數比值相似度（相差 8 倍為 0 分、2 倍約 0.67 分），能力集合 Jaccard 相似度（權重 0.25，最高），以及攻擊對象 bitset、攻擊類型、稀有度的 Jaccard／相等分數；加權後正規化為 0–100 分，分數相同時依編號排序。純前端計算，無新增資料或後端需求。
- **測試**：`tests/similar-cats.test.ts` 驗證排序、排除自身、共同能力與形態夾取；`tests/views.test.ts` 驗證詳情頁與比較頁兩個入口的彈窗；`e2e/smoke.spec.ts` 在 360px 視窗驗證分數遞減、無溢出、加入比較與跳轉詳情。

### 關卡推薦出戰貓咪

- **入口**：`/stage`（含 `/stage/official`、`/stage/custom`）關卡頁的「推薦出戰貓咪」區塊，以及頁首的「推薦出戰貓咪 ↓」快速跳轉按鈕（`src/lib/stageRecommend.ts`）。依目前星數的有效敵人表與出擊限制（稀有度、成本、指定／禁止角色）即時重算。
- **敵人構成**：彙整本關敵人的屬性（紅／浮／黑／鐵／天／星／死／古／無／使徒／魔女／惡／超獸／超生命體／超賢者／怪人）與特性（停止、減速、詛咒、護盾、惡魔盾、魔王震波等），顯示於推薦清單上方。
- **評分**：每隻貓取最終形態、等級上限 `min(60, maxLevel)`：
  - 對屬能力（善攻／大傷／極傷、耐打／超耐打、對屬控場）只在 `form.trait` 命中敵人屬性時計分；敵人對該控場免疫時不計。
  - 特殊殺手（超獸／超生命體／終結魔女／終結使徒／超賢者／怪人特效）、終結不死、破護盾／破惡魔盾、鋼鐵殺手／暴擊依敵人屬性與能力計分；鋼鐵敵人權重 ×4，確保會心或鋼鐵殺手不會被泛用貓埋沒。
  - 敵人施加的負面效果若貓咪 `imu` 對應免疫則加分；貓咪射程高於敵人 30 以上加「射程壓制」。
  - **滿級 DPS 門檻與權重**：一般貓滿級基礎 DPS 低於 3,000 不列入；專職控場貓（有對屬控場能力，且沒有善攻／大傷／極傷／渾身／暴擊／鋼鐵殺手／特殊殺手等輸出能力）不受 DPS 門檻限制，計分也不看 DPS（改用中性 DPS 分，只保留 HP 分），排名由控場契合度與覆蓋率決定。其餘貓咪的數值分以 DPS 為主導（`8 + 26 × DPS 對數分 + 8 × HP 對數分`，DPS 3,000→0、25,000+→1，滿分 42），確保低 DPS 單位不會只靠對屬能力排到前面。
  - 最終分數以全體最高分正規化為 100，列出前 12 名（縮圖、名稱、編號、等級、DPS／射程／價格、契合度與最多 5 個理由標籤），點擊連到 `/unit?id=...&form=...`。完全沒有可解析敵人時不顯示區塊。

### 今日活動日曆資料規則

`src/lib/todayEvents.ts` 以純函式把舊站 `template/html/schedule.html` 的固定日程規則結構化（月份關卡、寶物嘉年華與水曜貓咪日、道具／貓薄荷關卡時段、漩渦／雙渦、極難／超極難／大降臨、狂亂與狂亂祭、小小貓／EX／洗腦貓開眼、大亂鬥、貓咪券與經驗值關卡，以及約略的季節活動）；`views/TodayView.vue` 只負責呈現。不定期活動（貓咪塔、超生命體強襲、降臨祭、合作等）不在規則內，需從「舊版網站」查看完整關卡表。上游若更新 `template/html/schedule.html`，需同步核對 `todayEvents.ts` 並補測 `tests/today-events.test.ts`。

### 顶部导航滑动与页面过渡

- `src/lib/topTabs.ts` 定义顶栏顺序（主頁、貓咪、比較、敵人、關卡、日曆、轉蛋、合作、聯組、翻譯）及每个 tab 包含的路由（含详情页），`components/TopNav.vue` 据此渲染与高亮。
- `App.vue` 在内容区监听水平触摸滑动：左滑切到下一个 tab、右滑切到上一个 tab；到边界或不在顶栏页面（如详情、设置）不响应。起始方向锁定为垂直时不拦截页面滚动；输入框、下拉框、滑块、Naive 选项卡与可横向滚动的容器内不触发切换，避免和表格横滑冲突。
- 切换时采用 `page-next` / `page-prev` 方向过渡（约 0.24s 进入、0.14s 离开），点击顶栏也按 tab 升降序播同方向过渡；`prefers-reduced-motion` 下关闭动画。
- 注：`/gachas` 的分类选项卡不做左右滑动切换，避免与整页切换手势冲突；改用点击或键盘切换。

### 轉蛋活動倒數資料規則

- `web/scripts/build-data.mjs` 會把每個轉蛋詳情 JSON 的 `pool.history` 附加到 `gachas.json` 索引，讓一覽頁不必逐一抓詳情。
- `src/lib/gachaSchedule.ts` 解析 `history` 的日期區間（支援省略結束年份/月份、`~`/`～`、括號內時間、`凌晨`/`晚上`、`結束時間為24:00`、無時間視為 UTC+8 當日 00:00–23:59:59），選出進行中 → 即將開始 → 最近已結束；一覽頁卡片與詳情頁只顯示進行中與即將開始，每秒更新倒數。
- 上游 `history` 尚未收錄當期檔期時，可在 `src/data/gachaScheduleOverrides.ts` 用 slug 補上 ISO 時間（例如 `Xmas_Gals` 的 2026 聖誕檔）；與 `history` 同起訖會自動去重。上游收錄後刪除對應 override，避免污染上游 `data/pools.json` 造成同步衝突。

### 外部圖床鏡像

`gachas.json`、`gacha/*.json`、`collabs.json`、`collab/*.json` 中有部分封面與縮圖指向 `i.imgur.com`、`i.meee.com.tw`、`truth.bahamut.com.tw`，部分網絡環境會一直卡住或直接失敗，導致卡片圖片永遠空白。這些圖片統一鏡像到本站：

- `scripts/mirror-external-images.py` 掃描資料中的外部圖片 URL，經本地代理下載原圖快取到 `.cache/external-images/`（git 忽略），轉成 WebP 寫入 `public/ext-img/v1/<sha1[:16]>.webp`，並維護 `src/data/externalImages.json`（原始 URL → 本地路徑）。
- `build-data.mjs` 建資料時會把上述 JSON 裡的外部圖片 URL 改寫成本地 `/ext-img/v1/...webp`；`src/lib/images.ts` 的 `optImage` 也會查同一份對照表作後備。
- 上游同步後若出現新的外部圖片，`build-data` 會列出未鏡像的 URL；執行 `npm run mirror-images`（默認走 `http://127.0.0.1:7897`，可加 `--proxy` / `--no-proxy`）再重新建資料即可。鏡像產物與對照表都在 git 中，部署時隨 `web/dist` 一起發布。
- nginx 對 `/ext-img/` 設長期 immutable 緩存（檔名帶 URL 雜湊）；本地 dev/preview 直接由 `public/ext-img/` 提供。

## 开发与构建

需要 Node.js 22+。

```bash
cd web
npm install            # 依赖安装（国内可加 --registry=https://registry.npmmirror.com）
npm run dev            # 首次会先跑 scripts/build-data.mjs --if-missing
npm run lint           # ESLint
npm run typecheck      # vue-tsc -b
npm test               # vitest：领域单测 + 视图冒烟
npm run build          # 类型检查 + vite build → dist/
npm run e2e            # Playwright 冒烟（本地默认用系统 Chrome）
npm run data           # 完整重建数据（会执行仓库根目录的 node build.js）
npm run sync-upstream  # 合并上游 origin/master 并自动重建数据、跑 lint/typecheck/test/build/e2e
```

### 数据管线

`scripts/build-data.mjs` 复用仓库根目录的旧站构建：

1. 运行 `node build.js` 生成 `_out/`（旧站页面、`cat.json` 等）
2. 把运行时 JSON 复制到 `web/public/data/`（含 `gacha/`、`collab/` 详情，以及 `map.json`、`stage.json`、`stage_scheme.json`、`rewards.json` 和由 `data/stage_scheme.json` 的 `categories` 生成的 `stage_categories.json`）
3. 复制 `template/js/unit.mjs`、`search.mjs`、`zh_conv_table.mjs` 到 `src/domain/generated/`，并附上手写的 `common.mjs` shim 与类型声明
4. 把 `js/parser.js` 与 `options.json`（版本号、敌人种类等）放到 `src/generated/`

以上生成物全部在 `.gitignore` 中，不随仓库提交。`npm run pretest` / `predev` / `pretypecheck` 使用的 `build-data.mjs --if-missing` 在产物已存在时会跳过耗时的旧站 `node build.js`，但仍会把 `src/domain/common.mjs` 和 `*.d.mts` 同步到 `src/domain/generated/`，避免本地改完手写 shim/声明后测试仍跑到旧副本。

### 图片优化（省带宽）

服务器带宽较小，Vue 版不直接下载原 PNG，而是加载预压缩的 WebP：

1. 用 Pillow 把服务器 `/var/www/battlecats/img` 的 PNG 转成 WebP（默认质量 80），宽度大于 160/320/640 的图额外生成 `<名称>@160.webp`、`@320.webp`、`@640.webp` 缩略图；WebP 反而更大的小图会跳过：

   ```bash
   python web/scripts/optimize-images.py --src <img-dir> --out <out-dir>
   # 依赖：python -m pip install pillow
   ```

2. 产物上传部署到 `/var/www/battlecats-opt/img-opt/v2/`（目录版本化，旧缓存不失效），nginx 的 `/img-opt/` 以 `immutable` 长缓存提供；缺失的 WebP 由 `@img_opt_fallback` 回退到原始 `/img/*.png`（包括旧站回源 GitHub Pages 的图）。
3. 前端 `src/lib/images.ts` 提供 `optImage(src, width?)` 与 `optSrcset(src)`：
   - 本地 `/img/...png` 改写为 `/img-opt/v2/...webp`，外链（imgur / meee）原样保留；
   - 首页 68px 卡片图固定请求 `@160.webp`；转蛋/合作大图使用 `srcset` 让浏览器按视口选 320/640 档；
   - 重新生成图片集时同步递增 `IMG_OPT_PREFIX`（`v2`、`v3`…），避免旧的长缓存命中旧图。
4. 本地 `npm run dev` 设置 `DEV_IMG_ORIGIN` 时，Vite 代理会把 `/img-opt/v2/x@160.webp` 重写回旧站的 `/img/x.png`，无需本地准备优化图。

### 本地开发说明

- 开发端口 `127.0.0.1:5181`（`vite.config.ts`）
- 本站不包含图片资源。需要 `/img/...` 正常显示时可设置 `DEV_IMG_ORIGIN=http://127.0.0.1:11080`（指向一个运行中的旧站），否则图片会退化为占位图
- 语言、主题、收藏、宝物等级等偏好保存在 `localStorage`，结构与旧站设置页兼容

## 部署要求（静态托管）

- 构建产物为 `web/dist/`，需要 history 模式回退：`try_files $uri $uri/ /index.html`
- `/assets/`（带内容哈希）：长缓存 `immutable`
- `/data/`：`no-cache`（JSON 数据会随版本更新）
- `/img/`：由旧站/图片目录提供（本站不打包图片）
- `/img-opt/v2/`：预压缩 WebP 图片（`/var/www/battlecats-opt/img-opt/v2/`，长缓存 `immutable`，缺档回退 `/img/`）
- 请通过 HTTPS 提供服务；若同源部署在非 `11081` 端口，需同时设置 `VITE_LEGACY_ORIGIN` 指向旧站地址