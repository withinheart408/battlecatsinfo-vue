# 持续同步上游（battlecatsinfo）

上游仓库：<https://github.com/battlecatsinfo/battlecatsinfo.github.io>（`origin`，分支 `master`）。
本仓库面向发布使用 `mit` 远端、`main` 分支；Vue 3 重写代码全部位于 `web/`。

## 同步原则

1. **新代码只放 `web/`**：Vue 组件、样式、脚本、测试、依赖都在 `web/` 内；上游没有这个目录，不会产生冲突。
2. **CI 独立**：新增的 `.github/workflows/web-ci.yml` 是独立文件，不修改上游的 `test.yml` / `pages.yml`。
3. **尽量不动上游文件**：`js/`、`data/`、`template/`、根 `build.js`、根 `package.json` 保持上游原样；需要兼容层时写在 `web/src/domain/` 或 `web/scripts/`。
4. **数据由构建脚本搬运**：`web/scripts/build-data.mjs` 调用上游 `node build.js`，把 `_out/` 的 JSON 与 `template/js/{unit,search,zh_conv_table}.mjs` 复制进 `web/` 的 gitignored 目录。上游数据更新后重新 `npm run data` 即可。
5. **确需改动上游文件时**：只做最小、附加式修改，并在下表登记，方便同步时处理冲突。

## 当前对上游文件的本地改动

以 `git diff origin/master main -- . ':(exclude)web'` 为准，目前只有 5 个文件：

| 文件 | 本仓库改动 | 同步冲突处理 |
| --- | --- | --- |
| `LICENSE` | 增加 `Copyright (c) 2026 withinheart408` | 保留双方版权行 |
| `README.md` | MIT badge + 上游来源说明 | 保留 MIT badge 与致谢段 |
| `js/collab.js` | 额外输出 `_out/collabs.json`、`_out/collab/<slug>.json` 供 Vue 使用 | 保留新增 JSON 输出块，其余跟随上游 |
| `js/gacha.js` | 额外输出 `_out/gachas.json`、`_out/gacha/<slug>.json` 供 Vue 使用 | 保留新增 JSON 输出块，其余跟随上游 |
| `template/js/search.mjs` | `TextSearcher.search()` 开头调用 `window.__bcPinyinSearch`（拼音 hook） | 保留 hook，其余跟随上游；如上游重构了 `search()` 结构需手工对齐 |

## 同步步骤

首次同步前本仓库已用一次 `git merge -s ours --allow-unrelated-histories origin/master` 记录上游 `master` 为父提交，此后两边共享合并基线。

```powershell
# GitHub 需走本机代理
$env:HTTPS_PROXY = 'http://127.0.0.1:7897'
$env:HTTP_PROXY = 'http://127.0.0.1:7897'

cd E:\my-server\work\battlecatsinfo-vue
npm run sync-upstream --prefix web
```

`sync-upstream` 会：

1. `git fetch origin`；
2. 没有新提交就直接退出；
3. 有更新则执行 `git merge --no-edit origin/master`；若冲突会停下并列出冲突文件（按上表处理）；
4. 合并成功后自动重建数据并跑 `lint`、`typecheck`、单测、`build`、Playwright 冒烟测试。

手工等价命令：

```powershell
git fetch origin
git log --oneline HEAD..origin/master
git merge --no-edit origin/master
npm run data --prefix web
npm run lint --prefix web
npm run typecheck --prefix web
npm test --prefix web
npm run build --prefix web
npm run e2e --prefix web
```

完成后照常部署 `web/dist` 并 `git push mit main`。

## 上游改动可能影响的地方

- **数据 schema**：`data/*.tsv`、`data/*_scheme.json` 变化后，重新生成的数据可能让 `web` 单测或页面报错；先跑 `npm test --prefix web`。运行时会由 `src/lib/data-schemas.ts` 的 valibot schema 校验 `public/data/*.json` 的结构，上游新增或改名字段导致校验失败时，按报错里的字段路径更新 schema（并在 `tests/data-schemas.test.ts` 同步样例）；新增 JSON 文件记得同时补 schema 与 `stores/catalog.ts` 的加载处。
- **生成代码接口**：`template/js/unit.mjs`、`search.mjs` 的类型声明在 `web/src/domain/*.d.mts`；上游改接口时要同步更新手写声明。`build-data --if-missing` 会自动把 `src/domain/common.mjs` 与 `*.d.mts` 同步进 `src/domain/generated/`，无需手工复制。
- **数据层 shim**：`template/js/common.mjs` 的公共导出（如 `getCombinations`）变化时同步 `web/src/domain/common.mjs`；shim 的 `fetchJson` 每次返回 `structuredClone` 副本，因为旧 `Cat`/`loadCat` 会原地把 `talents` 字符串改成 `Int16Array`，共享缓存对象会让第二次加载崩溃。
- **详情页逻辑**：旧站 `template/js/unit.js`、`enemy.js`、`cat_stat_table.mjs`、`enemy_stat_table.mjs` 的详情计算已移植到 `web/src/lib/catDetail.ts`、`enemyDetail.ts`（视图在 `views/CatDetailView.vue`、`EnemyDetailView.vue`）。上游调整详情字段、标签对应（例如攻击周期 `attackF` 与攻击间隔 `tba` 的顺序）或新增能力类型时，对照旧站同步更新并跑 `tests/detail-pages.test.ts`、`tests/views.test.ts`。
- **今日活動日曆規則**：`web/src/lib/todayEvents.ts` 是舊站 `template/html/schedule.html` 固定日程的結構化移植（含月份關卡、寶物嘉年華時段、道具／貓薄荷／漩渦／降臨／狂亂／開眼／大亂鬥／貓咪券／經驗值等）。上游若修改 `schedule.html` 的日期表、時段、關卡或獎勵 id，要對照更新規則並跑 `tests/today-events.test.ts`（已覆蓋全年日期）；不固定活動仍只連到舊站完整關卡表。
- **轉蛋檔期與倒數**：`web/src/lib/gachaSchedule.ts` 解析 `pool.history` 的日期區間，`build-data.mjs` 會把它附加回 `gachas.json` 索引（上游 `js/gacha.js` 的索引原本不帶 `history`）。若上游補上當期 `history`，可刪除 `web/src/data/gachaScheduleOverrides.ts` 裡同檔期的本地 override（同起訖會自動去重，重複也無害）。上游若調整 `history` 文案格式，請更新解析器並補 `tests/gacha-schedule.test.ts`。
- **旧站生成器**：`web/scripts/build-data.mjs` 依赖 `_out/` 的文件名和 `_out/parser.js` UMD 包装；上游若改输出布局需改这里。
- **图片目录**：上游 `img/` 在独立仓库，缺图由 nginx 回源 GitHub Pages 并缓存；发版前可用 `web/scripts/optimize-images.py` 增补 WebP 并升 `IMG_OPT_PREFIX`（当前 `v2`）。