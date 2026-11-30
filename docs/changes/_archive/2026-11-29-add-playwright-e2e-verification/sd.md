# E2E 驗證機制（Playwright）系統設計文件（SD）

> **版本：** v1.1
> **更新日期：** 2026-11-30
> **文件類型：** 開發流程／驗證機制系統設計文件（非終端使用者功能）
> **Change ID：** `2026-11-29-add-playwright-e2e-verification`
> **目標模組：** `e2e-testing`（mode: new；`docs/features/e2e-testing/` 不存在）
> **對應 SA：** `docs/changes/2026-11-29-add-playwright-e2e-verification/sa.md`（v1.1）

---

## 📋 目錄

- [1. 前端架構概述](#1-前端架構概述)
- [2. Route、Page 與 Layout 設計（被測路由與檔案配置）](#2-routepage-與-layout-設計被測路由與檔案配置)
- [3. Component 與模組責任設計（e2e 模組）](#3-component-與模組責任設計e2e-模組)
- [4. 資料流與 API 串接設計（測試資料與外部請求）](#4-資料流與-api-串接設計測試資料與外部請求)
- [5. TypeScript 型別與資料模型](#5-typescript-型別與資料模型)
- [6. 狀態管理與畫面狀態設計](#6-狀態管理與畫面狀態設計)
- [7. 表單、驗證與使用者輸入處理](#7-表單驗證與使用者輸入處理)
- [8. 錯誤處理、權限呈現與復原機制](#8-錯誤處理權限呈現與復原機制)
- [9. 第三方服務與外部請求整合（Q-004）](#9-第三方服務與外部請求整合q-004)
- [10. 效能、可及性與使用體驗考量](#10-效能可及性與使用體驗考量)
- [11. 測試策略與驗收對應](#11-測試策略與驗收對應)
- [12. 文件與 AI 流程更新設計](#12-文件與-ai-流程更新設計)
- [13. 實作順序與驗證方式](#13-實作順序與驗證方式)
- [14. 高風險設計點與待澄清項目](#14-高風險設計點與待澄清項目)
- [15. 版本歷史](#15-版本歷史)

---

## 1. 前端架構概述

### 1.1 設計目標

在不改變產品行為的前提下，導入 `@playwright/test`，讓 `pnpm test:e2e` 以手機尺寸 Chromium 對 `pnpm build && pnpm start` 起的正式環境執行 4 條核心流程（`E2E-01`～`E2E-04`），並同步更新 `.ai/` 與 `docs/`，使 pipeline 的 UI 驗證有可執行依據（依據：spec、SA 1.1）。

### 1.2 SA 已定案、本 SD 原樣落實的事項

| 項目 | 落實方式 | 對應章節 |
| ---- | -------- | -------- |
| e2e 放根目錄 `e2e/`、`playwright.config.ts` 在根目錄 | 見 2.1 | 2 |
| `format` / `format:check` 納入兩者；eslint 新增 ignore `test-results/**`、`playwright-report/**`；tsconfig 不改 | 見 2.2、2.3 | 2 |
| 4 條流程；E2E-05 取消、編號不重用 | 見 11 | 11 |
| 全面禁止文字對齊驗證；E2E-04 膠囊為唯一 CSS locator 例外 | 見 3.3、7 | 3、7 |
| E2E-03 僅斷言舞台內節點按鈕數 > 守衛數 | 見 11.2 | 11 |
| 固定 id `charizard`，消失走 `needs_human`，不得自動換 | 見 4.2、8 | 4、8 |
| 紅燈處理：不得放行／放寬斷言，`needs_human`，人工確認後進 commit | 見 8、12 | 8、12 |
| 只改 `.ai/` 再 `pnpm sync:ai` | 見 12 | 12 |
| sa.md 7.5 死碼移除 | 見 13（步驟 1） | 13 |

### 1.3 本 SD 決定的技術事項摘要

| 編號 | 決定 | 章節 |
| ---- | ---- | ---- |
| Q-004 | 以 `page.route` 對 `https://raw.githubusercontent.com/**` 回傳本地合成圖片；console error 不做任何過濾，真實錯誤不被隱藏 | 9 |
| Q-005 | 單一 project，使用 Playwright 內建 device descriptor `Pixel 7`（Chromium、viewport 412×915） | 2.4 |
| 連線埠與 `.next` 衝突 | 固定埠 `3100`；`reuseExistingServer: false`；Next 16 `next dev` 輸出 `.next/dev`、`next build` 輸出 `.next`，可並行不衝突 | 2.4 |
| 版本 | `pnpm add -D @playwright/test`（取當下最新穩定版，lockfile 鎖定） | 2.2 |

---

## 2. Route、Page 與 Layout 設計（被測路由與檔案配置）

### 2.1 被測路由與新增頂層檔案

本 change **不新增、不修改任何 Next.js route／page／layout**。被測目標僅首頁 `/`（依據：`src/app/page.tsx`；spec 範圍）。

| 路徑 | 動作 | 說明 |
| ---- | ---- | ---- |
| `playwright.config.ts` | 新增 | 根目錄；Playwright 設定（見 2.4） |
| `e2e/smoke.spec.ts` | 新增 | `[E2E-01]` |
| `e2e/defender-selection.spec.ts` | 新增 | `[E2E-02]` |
| `e2e/recommended-attackers.spec.ts` | 新增 | `[E2E-03]` |
| `e2e/counter-label.spec.ts` | 新增 | `[E2E-04]` |
| `e2e/support/e2e-targets.ts` | 新增 | 集中定義固定寶可夢 id、搜尋關鍵字、定位用名稱常數（見 3.2） |
| `e2e/support/gym-page.ts` | 新增 | 跨 spec 共用的操作 helper（見 3.2） |
| `package.json` | 修改 | 見 2.2 |
| `.gitignore` | 修改 | 見 2.3 |
| `eslint.config.mjs` | 修改 | 見 2.3 |
| `tsconfig.json` | **不改** | `include` 含 `**/*.ts`，已涵蓋（依據：SA 7.2）；需確認 `@playwright/test` 型別可被 `pnpm exec tsc --noEmit` 解析 |

**檔案規範（依據：`AGENTS.md`、SA 7.2）：** 全部 `kebab-case`；禁止 `index.ts` barrel；跨資料夾匯入一律 `@/`／套件名稱，同資料夾 `./`，禁止 `../`；**e2e 不匯入 `src/` 任何應用程式碼**（常數於 `e2e/support/` 自行定義，避免耦合應用程式內部）。**e2e 內部匯入設計決定：** `tsconfig.json` 不改，`@/*` 別名僅指向 `src/`，無法用於 `e2e/`。spec（`e2e/*.spec.ts`）以 `./support/xxx` 匯入子目錄 helper（往下層，不含 `../`）；`e2e/support/gym-page.ts` 匯入同資料夾的 `e2e-targets.ts` 以 `./e2e-targets`。如此不使用 `../`，亦不需新增別名。[高風險設計點] 此為對「跨資料夾一律 `@/`」規範的合理解讀（`./` 子路徑非向上跨層）；若 reviewer 認為不符，需人工決定是否為 `e2e/` 新增別名（會動 tsconfig，須另行同意）。

### 2.2 package.json 變更

| 項目 | 內容 | 依據／理由 |
| ---- | ---- | ---------- |
| devDependency | `@playwright/test`，以 `pnpm add -D @playwright/test` 安裝，取當下最新穩定版（caret 範圍，由 `pnpm-lock.yaml` 鎖定） | 本 SD 不擅自指定未驗證的版號；實作者須於 `impl-output.md` 記錄實際解析版本，並確認支援 Node 24.x（`engines.node`） |
| script `test:e2e` | `playwright test` | spec 驗收標準「工具與指令」 |
| script `format` | 範圍加入 `e2e playwright.config.ts` | SA 7.2 決定 B |
| script `format:check` | 範圍同上加入 `e2e playwright.config.ts` | 同上 |
| 瀏覽器安裝 | **不**加 `postinstall`；維持手動 `pnpm exec playwright install chromium` | spec 安裝步驟；避免所有開發者／部署環境 `pnpm install` 都下載瀏覽器 |

### 2.3 .gitignore 與 eslint 變更

| 檔案 | 增補 | 說明 |
| ---- | ---- | ---- |
| `.gitignore` | `/test-results/`、`/playwright-report/` | spec 要求 `test-results/`；`playwright-report/` 雖本 SD reporter 不產生（見 2.4），仍預防性加入，避免人工以 `--reporter=html` 執行後誤入版控 |
| `eslint.config.mjs` `ignores` | `test-results/**`、`playwright-report/**` | SA 7.2；e2e 與 `playwright.config.ts` 本身**不** ignore（納入 lint） |

> **給 implementer 的 lint 提醒（[高風險設計點] H-04）：** Playwright fixture 的 `use` 參數會觸發 `react-hooks/rules-of-hooks` 誤判。本設計**不使用自訂 fixture**（見 3.2），以 helper 函式取代，因此預期不會遇到；若實作時自行新增 fixture，參數請改名（如 `provide`），不得為通過 lint 關閉規則。

### 2.4 playwright.config.ts 設計

> 依據：spec「工具與指令」、SA 9「非功能性需求」；以下為設定項目與值，具體語法由 implementer 依 `@playwright/test` 實際版本撰寫。

| 設定 | 值 | 理由 |
| ---- | -- | ---- |
| `testDir` | `./e2e` | SA 決定 A |
| `testMatch` | `**/*.spec.ts` | 避免 `e2e/support/` helper 被當成測試檔 |
| `outputDir` | `test-results`（明示） | spec：失敗證據於 `test-results/` |
| `fullyParallel` | `false` | 4 條流程輕量，單一 `next start`，求穩定 |
| `workers` | `1` | 低規格開發機上降低競爭導致的非決定性 |
| `retries` | `0` | **不得以重試掩蓋紅燈**（與「不得放寬」精神一致；紅燈一律進 `needs_human`） |
| `timeout`（單測） | `30_000` ms | 正式環境靜態頁足夠；含 hydration 等待 |
| `expect.timeout` | `10_000` ms | 虛擬清單、dialog 動畫與 router 導航留餘裕 |
| `reporter` | `list` | AI pipeline 與終端機讀取最直接；不產生 `playwright-report/` |
| `use.baseURL` | `http://127.0.0.1:3100` | 見下方 webServer |
| `use.trace` | `retain-on-failure` | spec：失敗保留 trace |
| `use.screenshot` | `only-on-failure` | spec：失敗保留截圖 |
| `use.video` | `off` | 非 spec 要求，節省空間 |
| `projects` | 僅一個：`chromium-mobile`，`use` 展開 `devices["Pixel 7"]` | spec：僅 Chromium、手機尺寸；見下方 Q-005 |
| `webServer.command` | `pnpm build && pnpm start` | spec 驗收標準原文 |
| `webServer.url` | `http://127.0.0.1:3100` | 就緒探測 |
| `webServer.env` | `PORT=3100`、`NODE_ENV=production` | `next start` 讀取 `PORT`；明示 `NODE_ENV=production` 防止測試 runner 預設 `test` 值污染 `next build`，同時確保 `parseDevStageOverride` 在正式模式回傳 `null`（依據：`defender-query.ts:54`） |
| `webServer.reuseExistingServer` | `false` | 一律重 build，確保測的是當前程式碼而非過期產物；若 3100 埠已被占用，Playwright 會明確報錯 |
| `webServer.timeout` | `300_000` ms | 含 `pnpm build`（spec：預期數分鐘可接受） |
| `webServer.stdout` / `stderr` | `pipe`（預設忽略 stdout；保留 stderr 便於診斷 build 失敗） | 診斷用 |

**與 `pnpm dev` 並行的 `.next` 衝突處理（依據：`node_modules/next/dist/docs/01-app/02-guides/upgrading/version-16.md`、`01-app/03-api-reference/06-cli/next.md`）：** Next 16 起 `next dev` 輸出至 `.next/dev`，`next build` 輸出至 `.next`，兩者可並行。因此：

- 固定測試埠 `3100`，避開 `pnpm dev` 預設 `3000`；
- 不修改 `next.config.ts`（不設 `distDir`，避免動到產品設定）；
- 若實作時仍實測到衝突（例如 `.next` 鎖定錯誤），**不得自行改 `next.config.ts`**，列為 `needs_human` 由人工決定（見 H-06）。

**Q-005 手機視窗決定：** 選用 `devices["Pixel 7"]`。理由：

1. 其 `defaultBrowserType` 為 Chromium，符合「僅 Chromium」；`iPhone *` descriptor 預設為 WebKit，需覆寫 `browserName` 且 UA 與引擎不一致，不採用。
2. viewport 寬 412px < Tailwind `lg`（1024px），守衛列為 3 欄手機排版（依據：`defender-slot-bar.tsx` `grid-cols-3 lg:grid-cols-6`；SA Q-005 要求不使用桌機專屬排版）。
3. 含 `isMobile`、`hasTouch`，與 spec「手機尺寸視窗」及手機優先（`docs/style-guide.md`）一致；Playwright `click()` 在觸控模式下可正常操作。

**[高風險設計點] H-07：** `Pixel 7` descriptor 名稱需以安裝版本實際 `devices` 內容為準。若該名稱在安裝版本不存在，**於同為 Chromium 預設的 Android 系列 descriptor（如 `Pixel 5`）擇一替換**並於 `impl-output.md` 記錄；不得改用桌機視窗。

---

## 3. Component 與模組責任設計（e2e 模組）

### 3.1 責任邊界總覽

| 檔案 | 責任 | 不負責 |
| ---- | ---- | ------ |
| `playwright.config.ts` | 執行環境、瀏覽器 project、webServer、失敗證據 | 任何測試邏輯 |
| `e2e/support/e2e-targets.ts` | 唯一集中定義：固定寶可夢 id、搜尋關鍵字、`aria-label` 定位名稱、pill CSS locator 字串 | 斷言、操作流程 |
| `e2e/support/gym-page.ts` | 共用操作：攔截外部精靈圖、開啟首頁、在對話框新增指定守衛 | 斷言（斷言留在 spec，保持可讀性與規則審查容易） |
| `e2e/*.spec.ts` | 每檔對應一個 `[E2E-xx]`；組合 helper 並做存在／數量／URL query／console error 數量斷言 | 文字斷言（禁止） |

### 3.2 support 模組設計

**`e2e/support/e2e-targets.ts`（集中定義，依據：SA 6.2「集中於單一位置」）**

| 匯出 | 內容 | 依據 |
| ---- | ---- | ---- |
| 指定守衛 id | `charizard` | SA 6.2；`src/data/pokemon-roster.json` 有 `"id": "charizard"` |
| 搜尋關鍵字 | `噴火龍` | SA 5.2；roster `zhName` |
| 預載守衛 id 清單 | `["charizard"]`（供 `/?d=` 組 URL 與「守衛數」計算） | `defender-query.ts` `DEFENDER_QUERY_KEY = "d"` |
| URL query key | `d` | 同上 |
| 定位名稱常數 | 守衛列 section、「新增守衛」、「清空」、「完成」、舞台 section、「畫布顯示設定」、邊線顯示模式開關的名稱（見 3.3 表） | SA 3.1 盤點與下表實際檔案 |
| 移除按鈕名稱模式 | 以「開頭為 `移除`」的規則匹配（不含寶可夢名稱） | `defender-slot-bar.tsx:66`；避免依賴 zhName，亦減少耦合 |
| 膠囊 CSS locator | `div.glass-tinted.pointer-events-none`（**僅**於舞台 section 內使用） | 見 3.4 |

> 這些名稱僅用於**定位**，任何 spec 不得對其做 `toHaveText`、`toHaveAttribute('aria-label', …)`、`toContainText` 等斷言（SA 7.3）。

**`e2e/support/gym-page.ts`（共用 helper，無 Playwright fixture）**

| helper | 責任 | 備註 |
| ------ | ---- | ---- |
| 攔截外部精靈圖 | 對 `https://raw.githubusercontent.com/**` 註冊 `page.route`，以本地合成 SVG（`image/svg+xml`，`<svg>` 空圖）`fulfill` | 見第 9 章；每個 spec 於 `beforeEach` 呼叫 |
| 開啟首頁 | `page.goto` 後 `waitForLoadState("networkidle")`，必要時可帶預載 query | `networkidle` 作為 hydration 防線（見 H-03）；首頁無持續輪詢請求，外部圖已被攔截 |
| 新增指定守衛 | 流程：點「新增守衛」→ 在對話框 `searchbox` 輸入關鍵字 → 點候選 → 點「完成」→ 等對話框關閉 | 供 E2E-02 使用；E2E-03／04 以 URL 預載取代，縮短步驟 |

**為何不使用自訂 fixture：** 避免 `use` 與 `react-hooks` lint 衝突（H-04），helper 以顯式呼叫更直觀，且受 `AGENTS.md`「頂層函式 `export function`」規範。

### 3.3 定位策略（硬性規則：`getByRole` / `getByLabel`）

所有元素以下列方式定位（依據：實際讀取的元件原始碼；SA 3.1）。**名稱僅作定位用**。

| 目標元素 | 定位方式 | 依據（檔案） |
| -------- | -------- | ------------ |
| 守衛列容器 | `getByRole("region", { name: <守衛列名稱> })`（`<section aria-label>` 具備 region role）；或 `getByLabel` | `defender-slot-bar.tsx:27` |
| 新增守衛按鈕 | 守衛列內 `getByRole("button", { name: <新增守衛> })`；空槽有多個（上限 6 減已選），操作時取 `.first()` | `defender-slot-bar.tsx:82`；每個空槽均為同名按鈕，點哪個皆呼叫同一 `onAddClick` |
| 移除按鈕 | 守衛列內 `getByRole("button", { name: /^移除/ })`（regex 僅用於定位前綴，不含名稱斷言） | `defender-slot-bar.tsx:66` |
| 清空按鈕 | 守衛列內 `getByRole("button", { name: <清空> })`（有守衛時才存在） | `defender-slot-bar.tsx:39` |
| 挑選對話框 | `page.getByRole("dialog")` | Radix `DialogContent`（`defender-picker-dialog.tsx:365`） |
| 搜尋框 | 對話框內 `getByRole("searchbox")`（`<input type="search">`，並由 `<label htmlFor="defender-picker-search" class="sr-only">` 關聯） | `defender-picker-dialog.tsx:139-150`；亦可改用 `getByLabel` |
| 候選寶可夢 | 對話框內 `getByRole("button", { name: /噴火龍/, pressed: false })`。候選按鈕**無 `aria-label`**，其 accessible name 由內容組成（可含「常見」「噴火龍」與屬性文字），故需 regex 部分匹配 | `defender-picker-dialog.tsx:292-338` |
| 完成按鈕 | 對話框內 `getByRole("button", { name: <完成> })` | `defender-picker-dialog.tsx:127` |
| 畫布顯示設定按鈕 | `getByRole("button", { name: <畫布顯示設定> })` | `canvas-controls.tsx:24` |
| 畫布設定對話框 | `page.getByRole("dialog")`（此時挑選對話框已關閉，同時僅一個對話框） | `canvas-options-dialog.tsx:54` |
| 邊線顯示模式開關 | 設定對話框內 `getByRole("switch", { name: <頭像旁顯示剋制倍率> })`（`label htmlFor="opt-edge-detail-mode"` 關聯 Radix `Switch`） | `canvas-options-dialog.tsx:79-89` |
| 連線舞台 | `getByRole("region", { name: <打手與守衛相剋連線舞台> })` | `counter-graph-stage.tsx:39` |
| 節點按鈕（攻擊方與守衛皆是） | 舞台內 `getByRole("button")`；**不以 label 區分**，僅計數。ready 且未鎖定節點時，舞台內按鈕僅節點按鈕（「顯示全部」按鈕僅在已選取節點時出現） | `graph-halo-node.tsx:41-55`；`counter-graph-stage.tsx:78-89` |

### 3.4 E2E-04 唯一例外：相剋標籤膠囊 CSS locator

**依據（SA 7.1 規則 7、用戶決定 Q-002 選 (a)）：** 膠囊為 `<div class="glass-tinted pointer-events-none absolute ...">`，無 role／aria-label／testid（`graph-svg-layer.tsx:97-107`）。

| 項目 | 設計 |
| ---- | ---- |
| Locator | 先取舞台 region，再於其內 `locator("div.glass-tinted.pointer-events-none")` |
| 範圍限制 | **必須**鏈在舞台 locator 之下，不得用全頁 `page.locator(...)` |
| 唯一性驗證（實際讀取原始碼） | 舞台 `section` 自身為 `glass-blur`（`glass-panel.tsx:20`，`material="blur"`），非 `glass-tinted`；攻擊方／防守方徽章、節點下方屬性點、名稱標籤、倍率徽章皆為 `<span>`（`counter-graph-stage.tsx:54-66`、`graph-halo-node.tsx:82-134`）；節點倍率徽章容器為 `div.pointer-events-none` 但**不含** `glass-tinted`。因此舞台內 `div.glass-tinted.pointer-events-none` 在 ready 狀態僅膠囊符合 |
| 斷言 | 只斷言元素數量 ≥ 1（`expect(...).not.toHaveCount(0)` 或 `expect.poll(count).toBeGreaterThan(0)`）；**不讀取其文字內容** |
| 例外擴張禁止 | 此 locator 僅 E2E-04 可用，且此例外不得被 `auto-e2e-test` 或其他 spec 援引（需在 12 章文件改寫中明文） |
| 脆弱性 | 若日後樣式類別改名導致此測試紅燈，依硬性規則走 `needs_human`，由人工更新 locator，tester 不得自行放寬 |

---

## 4. 資料流與 API 串接設計（測試資料與外部請求）

### 4.1 API 契約

本功能不呼叫任何外部 API，無 Swagger／OpenAPI 契約（依據：SA 6.1）。

### 4.2 測試資料

| 資料 | 來源 | 設計 |
| ---- | ---- | ---- |
| 守衛指定 | `src/data/pokemon-roster.json`（建置時打包） | 固定 id `charizard`，搜尋關鍵字 `噴火龍`；不取清單第一筆（spec） |
| 預載守衛 | URL `/?d=charizard` | 對無效 id 會被忽略（`parseDefenderIdsParam`）；若 `charizard` 消失，預載結果變為空守衛，E2E-03／04 會因找不到節點或膠囊而紅燈，走 `needs_human`（SA 6.2） |
| 資料消失偵測 | E2E-03 先斷言守衛列移除按鈕數 = 預載清單長度 | 讓「roster 不再含 charizard」的失敗原因在第一個斷言就明確，而非誤判為引擎異常 |

### 4.3 瀏覽器儲存

`useCanvasPreferences` 以 `localStorage`（key `pokemon-gym:canvas-preferences:v2`）保存畫布偏好（依據：`use-canvas-preferences.ts:6`）。Playwright 每個測試使用獨立 browser context，儲存為空，預設值恆為 `edgeDetailMode: "node-badge"`（`use-canvas-preferences.ts:11`），測試間無洩漏。E2E-04 在測試內以 UI 切換，不寫入 localStorage。

---

## 5. TypeScript 型別與資料模型

e2e 為獨立於 `src/` 的程式碼，不匯入應用程式型別（SA 7.2）。型別設計：

| 型別 | 形狀 | 用途 |
| ---- | ---- | ---- |
| 定位常數集合 | 以 `as const` 的物件，欄位如 `targetDefenderId`、`searchKeyword`、`preloadedDefenderIds`、`labels.*`（僅定位名稱）、`pillSelector` | `e2e-targets.ts` 匯出，避免魔術字串散落 |
| helper 參數 | 以 `@playwright/test` 匯出的 `Page`、`Locator` 型別 | `gym-page.ts` |

物件結構用 `interface`、union 用 `type`（`AGENTS.md`）；欄位值皆有依據（見 3.2 表），**不新增 enum 或不存在於 spec／SA／原始碼的欄位**。

---

## 6. 狀態管理與畫面狀態設計

### 6.1 被測畫面狀態

| 狀態 | 涵蓋？ | 說明 |
| ---- | ------ | ---- |
| empty（無守衛） | 是 | E2E-01 開啟首頁、E2E-02 清空後 |
| ready（≥1 守衛） | 是 | E2E-02（選取後）、E2E-03、E2E-04 |
| loading / error | 否 | 僅開發環境 `?state=` 可觸發，正式環境回傳 `null`（`defender-query.ts:54`） |

### 6.2 測試狀態與同步策略

| 議題 | 設計 |
| ---- | ---- |
| 同步方式 | 一律使用 Playwright web-first assertion（自動重試）；禁止 `waitForTimeout` 固定睡眠 |
| 路由更新 | 守衛列變更透過 `router.replace`／`router.push`（`use-gym-workspace.ts:87-120`）；以 URL query `d` 的斷言（`expect.poll` 讀取 `new URL(page.url()).searchParams.get("d")`）確認 |
| 虛擬清單 | 候選清單使用 `useVirtualGrid`；搜尋後只渲染可視區候選，指定關鍵字後結果集小，可直接定位 |
| 畫布偏好 | 每測試獨立 context（見 4.3） |

### 6.3 E2E-04 前置狀態（SA 與實作的落差，重要）

> **[🆕 v1.1] [已確認] C-01（用戶選 A，spec 已更新、SA 5.1 同步修正為 v1.2）：** 原 SA v1.1 5.1 描述 E2E-04 為「選守衛後，舞台內膠囊元素數量 ≥1」。**實際原始碼並非如此**：膠囊渲染條件為 `edge.showMidpointPill`，其值為 `isHighlighted && preferences.edgeDetailMode === "edge-pill"`（`graph-geometry.ts:53-54`）；預設 `edgeDetailMode` 為 `"node-badge"`（`use-canvas-preferences.ts:11`），且 `isHighlighted` 需有節點被選取（聚焦）。因此「僅選守衛」**不會**出現任何膠囊。

**本 SD 的設計決定（僅補充使用者可由 UI 操作的前置步驟，不改產品行為、不新增 testid）：**

1. 以 `/?d=charizard` 預載守衛，等待舞台出現節點按鈕；
2. 點「畫布顯示設定」→ 在設定對話框切換開關「頭像旁顯示剋制倍率」為關（`checked` 為 true 代表 `node-badge`；關閉即切為 `edge-pill`，依據 `canvas-options-dialog.tsx:79-89`）；
3. 按 `Escape` 關閉設定對話框（Radix Dialog）；
4. 點擊舞台內**最後一個**節點按鈕（DOM 順序為攻擊方在前、守衛在後，`graph-layout.ts:163-176`；守衛節點必然是 counter edge 的目標，故必有高亮邊）；
5. 斷言舞台內膠囊 locator 數量 ≥ 1。

**[🆕 v1.1]** 用戶已確認接受此前置步驟（見 14 章 C-01），步驟 1～5 僅使用現有 UI 操作，沒有新增產品行為或斷言範圍。

---

## 7. 表單、驗證與使用者輸入處理

| 輸入 | 設計 | 規則 |
| ---- | ---- | ---- |
| 搜尋框 | `fill` 輸入固定關鍵字 | 輸入值為**操作輸入**，不是斷言 |
| 候選切換 | 點擊候選按鈕後以 `aria-pressed` 狀態驅動 UI | 可使用 `getByRole(..., { pressed: ... })` 作為**定位篩選**；不另作斷言 |
| 開關 | `getByRole("switch")` `click()` | 僅操作，不斷言開關文字 |

**全面禁止文字斷言（硬性規則，SA 7.1 規則 1／7.3）：** 不使用 `toHaveText`、`toContainText`、`toHaveAccessibleName`、`toHaveAttribute("aria-label", …)`、`getByText` 斷言、`innerText`／`textContent` 比對、不以螢幕文字計算數值倍率。允許的斷言：元素存在／可見／隱藏／數量（`toBeVisible`、`toBeHidden`、`toHaveCount`、`expect.poll(count)`）、URL query、console error 數量。

---

## 8. 錯誤處理、權限呈現與復原機制

### 8.1 紅燈處理（tester／pipeline）

| 情境 | 處理 |
| ---- | ---- |
| `pnpm test:e2e` 全綠 | 記錄結果，繼續其他驗證 |
| 紅燈 | **不得自行放行；不得放寬斷言；不得刪除案例；不得自動換成其他寶可夢。** handoff 標記 `needs_human`，附失敗 case 編號、`test-results/` 路徑與初步判斷（見 8.2）。人工確認通過後即可進 commit，e2e 不另設硬性阻擋 |
| 瀏覽器未安裝（`playwright install chromium` 未跑） | 屬環境問題：標記 `failed` 或 `needs_human`，註明原因，禁止寫成通過 |
| 3100 埠被占用 | Playwright 會報錯；請使用者釋放埠後重跑，不得改 `reuseExistingServer: true` 繞過 |

### 8.2 失敗原因初判表（給 tester／人工）

| 症狀 | 可能原因 | 處理 |
| ---- | -------- | ---- |
| E2E-02／03／04 找不到候選或守衛 | `sync:pokemon` 後 `charizard` 消失 | `needs_human`，由人工決定更新指定寶可夢（SA 6.2） |
| E2E-04 無膠囊 | 前置狀態步驟失效（偏好開關變更）或 pill 樣式類別改名 | `needs_human` |
| E2E-01 console error | 真實錯誤（精靈圖已攔截不會成為雜訊） | `needs_human`，附錯誤數量與 trace |
| 互動無反應（偶發） | hydration 未完成即點擊 | 見 H-03，強化等待條件而非放寬斷言 |

---

## 9. 第三方服務與外部請求整合（Q-004）

### 9.1 問題

精靈圖 `spriteUrl` 指向 `https://raw.githubusercontent.com/PokeAPI/sprites/...`（roster 資料；`pokemon-sprite.tsx` 以原生 `<img>`）。離線或受限網路下圖片載入失敗，Chromium 會記錄「Failed to load resource」類 console error，使 Smoke 的「沒有 console error」紅燈，且違反 spec「測試不依賴外部 CDN 圖」。

### 9.2 設計決定：攔截並以本地合成圖回應

| 項目 | 設計 |
| ---- | ---- |
| 機制 | 於每個測試開始前（`beforeEach`）對 `https://raw.githubusercontent.com/**` 註冊 `page.route`，以 `route.fulfill` 回傳 HTTP 200、`content-type: image/svg+xml`、內容為最小合法 SVG（空 `<svg>`） |
| 範圍 | **僅**該單一外部來源；其他外部請求（若有）不攔截，保留真實行為 |
| 為何不「過濾 console error」 | 過濾字串會隱藏真正的 console error（例如日後新增的其他資源載入失敗），與「Smoke 要能抓真實錯誤」目標相反 |
| 為何不 `route.abort` | abort 會觸發 `<img onError>`（`pokemon-sprite.tsx:66`）與瀏覽器載入失敗 console 訊息，無法達成零 error |
| 對應用程式行為的影響 | 圖片載入成功路徑（`<img>` 顯示），不觸發 fallback `role="img"`；E2E 不驗圖片內容，故不影響斷言 |
| console error 蒐集 | E2E-01 在 `goto` **之前**註冊 `page.on("console")`（`type() === "error"`）與 `page.on("pageerror")`，不做任何訊息過濾；`goto` 並等待 `networkidle` 後，斷言蒐集陣列長度為 0（`toHaveLength(0)`，不比對訊息文字） |
| 驗證方式 | 實作後於**無網路／封鎖 raw.githubusercontent.com** 的條件下重跑 `[E2E-01]` 仍綠（驗證攔截有效），並確認於實際網路下亦綠 |

> 本設計**不**增加對外請求的白名單斷言，以免擴大斷言範圍；日後若需要偵測非預期外部請求另開 change。`public/favicon.ico` 已存在（`public/`），不會產生 favicon 404 console error。

---

## 10. 效能、可及性與使用體驗考量

| 類別 | 設計 |
| ---- | ---- |
| 執行時間 | 因需 `pnpm build`，預期數分鐘（spec 可接受）；`webServer.timeout` 300 秒 |
| 穩定性 | `workers: 1`、`retries: 0`、無固定睡眠；以 web-first assertion 吸收非同步 |
| 可及性 | 本設計恰好利用 role 與 label 定位，若日後元件失去可及名稱，E2E 會連帶紅燈，視為有價值的訊號（非本 change 範圍） |
| 失敗證據 | `test-results/` 保留截圖與 trace；以 `pnpm exec playwright show-trace <trace.zip>` 查看 |

---

## 11. 測試策略與驗收對應

### 11.1 流程對應表

| 編號 | spec 驗收標準 | 檔名 | 測試名稱格式 |
| ---- | ------------- | ---- | ------------ |
| `[E2E-01]` | Smoke：首頁載入成功，沒有 console error | `e2e/smoke.spec.ts` | `test("[E2E-01] 首頁載入且無 console error", ...)` |
| `[E2E-02]` | 選守衛：開對話框、搜尋、選一隻，守衛列出現該守衛；可移除與清空 | `e2e/defender-selection.spec.ts` | `test("[E2E-02] 可選擇、移除與清空守衛", ...)` |
| `[E2E-03]` | 推薦打手：舞台內節點按鈕數量 > 守衛數 | `e2e/recommended-attackers.spec.ts` | `test("[E2E-03] 選守衛後舞台出現推薦打手節點", ...)` |
| `[E2E-04]` | 相剋標籤：膠囊有渲染（只驗存在） | `e2e/counter-label.spec.ts` | `test("[E2E-04] 相剋標籤膠囊有渲染", ...)` |
| ~~`[E2E-05]`~~ | 已取消，編號不重用 | — | — |

測試名稱的中文描述文字**不屬於被測畫面文字**，不構成文字斷言，僅供人讀；`[E2E-xx]` 必須置於名稱開頭。

### 11.2 各流程步驟與斷言

**`[E2E-01]` Smoke**

1. `beforeEach`：攔截外部精靈圖（9.2）。
2. 在 `goto` 前註冊 console／pageerror 蒐集。
3. `goto("/")` 並等待 `networkidle`。
4. 斷言：守衛列 region 可見、舞台 region 可見（確認頁面實際載入，而非只是沒錯誤）；console error 數量 `toHaveLength(0)`。

**`[E2E-02]` 選守衛**（以 `charizard` 為例）

1. 開啟 `/`；斷言守衛列中移除按鈕數 = 0、「清空」不存在。
2. 點守衛列「新增守衛」（`.first()`）→ 斷言 `getByRole("dialog")` 可見且內有 `searchbox`。
3. `searchbox.fill("噴火龍")` → 候選 `getByRole("button", { name: /噴火龍/, pressed: false })` 可見。
4. 點候選 → 點「完成」→ 斷言 dialog 隱藏。
5. 斷言守衛列移除按鈕數 = 1；`expect.poll` 的 URL `d` 參數（以逗號分隔）包含 `charizard`。
6. 點該移除按鈕 → 斷言移除按鈕數 = 0、URL `d` 不再含 `charizard`。
7. 再次以 helper 新增 `charizard` → 點「清空」→ 斷言移除按鈕數 = 0、「清空」按鈕隱藏、URL 無 `d` 參數。

> 候選 regex `/噴火龍/` 若匹配到多個按鈕（strict mode violation），**不得**以 `.first()` 蒙混；應視為資料／搜尋行為變動，記錄並走 `needs_human`，由人工決定是否以更精確的定位（如 `^` 起首匹配）取代。URL `d` 含 `charizard` 的斷言同時確保被選到的確實是指定 id。

**`[E2E-03]` 推薦打手**

1. 以 `/?d=charizard` 開啟（`waitUntil: "networkidle"`）。
2. 斷言守衛列移除按鈕數 = 預載清單長度（1）——確認預載生效。
3. 取舞台 region 內 `getByRole("button")`，以 `expect.poll(count)` 斷言 `toBeGreaterThan(守衛數)`。

**`[E2E-04]` 相剋標籤**

1. 以 `/?d=charizard` 開啟。
2. 依 6.3 前置步驟：開設定對話框、關閉「頭像旁顯示剋制倍率」、`Escape` 關閉、點舞台內最後一個節點按鈕。
3. 以 3.4 的 CSS locator，斷言數量 ≥ 1（不讀文字）。

### 11.3 與 Vitest 的關係

Vitest 不在本 change 範圍（Q-006）；不新增 `*.test.ts`。

### 11.4 待人工驗收清單（Playwright 不涵蓋，須列入 `test-output.md`「待人工驗收」）

| 項目 | 原因 |
| ---- | ---- |
| **畫面不得顯示原作 `2x`/`4x` 或數字倍率（以外部規範為準），僅用 5 級中文標籤** | 文字規範，Playwright 禁止文字斷言（`AGENTS.md` 介面顯示規範） |
| 相剋標籤與倍率顯示的文案、屬性色點正確性 | 文字／視覺 |
| 守衛名稱、按鈕文字、空狀態文案正確 | 文字 |
| 節點未覆蓋虛線框、琥珀色環與「!」標示顯示正確 | 樣式表現，不在 E2E 範圍（SA 1.1） |
| 死碼移除後畫面無差異（`pnpm dev` 以 `/?d=...` 目視） | 行為不變性確認 |
| 手機真機觸控、拖曳平移／縮放手勢、視覺細節 | Playwright 無法涵蓋 |
| 外部精靈圖於真實網路下的載入與 fallback 呈現 | 本設計攔截外部圖，未驗證真實載入 |

---

## 12. 文件與 AI 流程更新設計

> 規則：只改 `.ai/` 下的來源文件，之後執行 `pnpm sync:ai`；**不直接手改** `.claude/`、`.agents/`。Vitest 相關規範（Q-006）**不得順帶引入或刪除**，僅修正與 e2e 衝突的措辭。以下行號為目前版本（`git` 工作樹）所見，實作時以實際內容為準。

| 檔案 | 具體改寫要點 |
| ---- | ------------ |
| `docs/testing-guidelines.md` | (1) 刪除第 6 行「Playwright 尚未設定」語句；(2) 新增「E2E（Playwright）」章節：安裝步驟（`pnpm exec playwright install chromium`）、指令 `pnpm test:e2e`（自動 build + start，埠 3100）、目錄 `e2e/`（含 `e2e/support/`）與 `playwright.config.ts`、4 條流程編號與 `[E2E-xx]` 規則；(3) 明列硬性規則：不使用文字斷言、`aria-label`／role 僅定位、E2E-04 膠囊 CSS locator 為唯一例外且不得援引；(4) 固定寶可夢 `charizard` 與消失時 `needs_human`；(5) 紅燈處理：不得自行放行／放寬斷言／刪除案例，`needs_human`，人工確認後進 commit；(6) 「待人工驗收」固定項目（含畫面不得顯示 `2x`/`4x`）；(7) 第 4 行手機瀏覽器驗證改為「Playwright 無法涵蓋之項目」；(8) 補充 `e2e/` 為 Route Co-location 未涵蓋的新頂層目錄（SA 7.2） |
| `docs/ai-workflow.md` | 第 11 行：移除「沒有 … E2E 指令」，加入 `pnpm test:e2e` 與安裝步驟，格式化指令已存在（`format` / `format:check`）一併更正；第 12 行：移除「Playwright … 尚未設定」，改為「Vitest 尚未設定（另開 change）、Playwright 已設定」；第 64、96、217 行 `/auto-e2e-test` 描述改為「依 SA/SD 產生符合 `e2e/` 規則的 Playwright spec」 |
| `docs/changes/README.md` | 第 80 行 `tester` 職責由「E2E 測試」改為「獨立驗證與 Playwright e2e 實跑」（對齊 tester.md 新定位）；若該文件有階段描述，`test` 階段產出補「e2e 結果與待人工驗收」；保持其餘內容 |
| `.ai/agents/tester.md` | **見下方 12.1 逐點改寫** |
| `.ai/skills/auto-e2e-test/SKILL.md` | 新增「Playwright 規範」段：spec 目錄 `e2e/`、檔名 `kebab-case.spec.ts`、`[E2E-xx]` 命名與編號延續（不重用 E2E-05）、執行指令 `pnpm test:e2e`、不匯入 `src/`、不新增 `data-testid`；明列「**不得產生文字斷言**」與可斷言／不可斷言清單；明文「E2E-04 膠囊 CSS locator 例外不得援引」；Step 4 的「沒有測試基礎設施」分支改為已有 Playwright 基礎設施時沿用；Step 5 `testCommand` 預設 `pnpm test:e2e`；紅燈走 `needs_human`，不得放寬 |
| `.ai/skills/bug-fix/SKILL.md` | 第 3 行 description 與第 20 行：UI 類驗證由「列出人工/Playwright 驗證」改為「實際跑 `pnpm test:e2e` 驗證；Playwright 無法涵蓋項目列人工」；第 36 行、第 66 行「跨面與人工驗證邊界」同步：UI 修復需跑 e2e，紅燈 `needs_human`；第 58-65 行全套驗證補 `pnpm test:e2e`（UI 類或觸及 `src/` UI 時）；**保留** Vitest 邏輯類規範 |
| `.ai/skills/code-review-loop/SKILL.md` | 第 77-78 行：「UI／E2E 測試僅在規格已明確同意時執行」改為「test 階段依 `docs/testing-guidelines.md` 實跑 `pnpm test:e2e`；紅燈標記 `needs_human`」；保留 Vitest 條目 |
| `.ai/skills/_references/change-lifecycle.md` | 第 13 行 `test` 階段產出補「e2e 實跑結果」；第 36、63-66 行完成閘門補 `pnpm test:e2e` 全綠（或 `needs_human` 後人工確認）；Test-Fix Loop 步驟 1 補 e2e；「待後續驗收清單」註明 Playwright 已涵蓋的互動不再列人工、文字規範仍列人工 |
| `.ai/commands/share/bug-fix.md` | 第 2 行 description、第 19 行：「UI 類取證」流程補「並實跑 `pnpm test:e2e`」；第 22-23 行驗證步驟與回報補 e2e 與「待人工驗收」；確認與 `skills/bug-fix/SKILL.md` 一致 |
| `.ai/agents/typescript-reviewer.md` | 第 107 行：原則（以 `package.json` 為準）保留，但「Playwright」現已存在，改為「Vitest、Jest、MSW、npm audit 或 yarn/npm/bun 指令不假設存在；Playwright 以 `package.json` 的 `test:e2e` 為準」；其餘不動（SA 補充盤點確認用語無衝突） |
| `docs/features/data-layer/data-layer-sd.md` | **本次不改**；SA 7.4 規定歸檔時同步修正第 653 行，交 archive 階段處理 |

### 12.1 tester.md 逐點改寫

| 位置（目前行號） | 改寫 |
| ---------------- | ---- |
| 第 3 行 `description` | 移除「非 UI 測試」限定語，補「並以 Playwright 實跑 e2e 作為 UI 驗證閘門」 |
| 第 9、14 行 角色定位 | 補：「對 UI 流程以 `pnpm test:e2e` 實跑 4 條核心流程；新增或調整 e2e 案例僅限 SA/SD 列出者，並遵守 `auto-e2e-test` 規範」 |
| Step 1（第 38-42 行） | 自動驗證清單補 `pnpm test:e2e`；**第 41 行改寫**：保留「不測文案、label、顏色、樣式、DOM 結構、CSS class、快照；嚴禁引入 `jsdom`、Testing Library」；將「或瀏覽器 runner」改為「**唯一允許的瀏覽器 runner 為 Playwright（`@playwright/test`）；不得引入其他瀏覽器 runner（Cypress、WebdriverIO 等）**」；刪除「UI 互動與端對端流程由 `pnpm dev` 手動／手機瀏覽器驗證處理」，改為「UI 互動與端對端流程由 `pnpm test:e2e` 驗證；Playwright 無法涵蓋之項目（文字規範、真機觸控、視覺細節）列『待人工驗收』」 |
| Step 3（第 56-71 行） | 指令清單補 `pnpm test:e2e`（需已執行 `pnpm exec playwright install chromium`；觸及 `src/` 或設定檔時實跑，純文件例外沿用）；第 71 行改為「`pnpm dev` 畫面確認與手機真機驗證仍列『待後續驗收項目』，但已被 Playwright 涵蓋之互動不再僅靠人工」 |
| Step 4 完成閘門／表格（第 75-82 行） | 閘門補 `pnpm test:e2e`；新增列：「`pnpm test:e2e` 紅燈：**不得自行放行、不得放寬斷言、不得刪除案例、不得自動更換指定寶可夢**；handoff 標記 `status: needs_human`，附案例編號、`test-results/` 證據路徑與初判；人工確認通過後即可進 commit，e2e 不另設硬性阻擋」。**注意與既有『實作有 bug → needs_human 並進 test-fix loop』的區別**：e2e 紅燈為人工確認，不自動觸發 implementer 修復，除非人工指示 |
| Step 5 handoff（第 86-94 行） | 補：e2e 實跑結果（通過／失敗案例編號）、「待人工驗收」固定項目（含 `2x`/`4x`）|
| 第 96-103 行禁止事項（第 99 行） | 「嚴禁引入 `jsdom`、Testing Library」保留；「或瀏覽器 runner」改為「或 Playwright 以外的瀏覽器 runner」；補「嚴禁在 e2e 加入文字對齊斷言」「嚴禁放寬 e2e 斷言或刪除 `[E2E-xx]` 案例」 |
| 完成後（第 105-111 行） | 回報補 e2e 結果與是否 `needs_human` |

---

## 13. 實作順序與驗證方式

> 死碼移除屬獨立變更，與 Playwright 導入**分開驗證**（SA 7.5 設計提示）。

| 步驟 | 內容 | 驗證方式 |
| ---- | ---- | -------- |
| 1 | **死碼移除前再確認引用：** 以全 repo 搜尋（含 `src/app/ui-preview/`）`UncoveredAlertStrip`、`uncovered-alert-strip`，確認僅該檔自身包含；搜尋 `uncoveredDefenders` 確認 `use-gym-workspace.ts` 回傳欄位無消費者 | 搜尋結果列入 `impl-output.md` |
| 2 | **死碼移除：** 刪除 `src/app/_components/uncovered-alert-strip.tsx`；移除 `use-gym-workspace.ts` 回傳物件中的 `uncoveredDefenders`（約 159–160 行）。**保留**：`matchup-engine.ts` 的 `uncoveredDefenders`、`_types/gym.ts` 第 34、76 行、`graph-layout.ts`（第 30、150 行用到）、`graph-halo-node.tsx` 的 `isUncovered`、`globals.css` 的 `--uncovered-amber`；不重新掛載 | `pnpm format:check`、`pnpm exec tsc --noEmit`、`pnpm lint`、`pnpm build` 退出碼 0；`pnpm dev` 以 `/?d=...` 目視畫面與移除前一致 |
| 3 | **導入 Playwright：** `pnpm add -D @playwright/test`；`package.json` 新增 `test:e2e`、調整 `format`/`format:check` 範圍；`.gitignore`、`eslint.config.mjs` 增補；`pnpm exec playwright install chromium` | `pnpm install` 後 lockfile 更新；`pnpm exec tsc --noEmit` 可解析型別 |
| 4 | **撰寫 `playwright.config.ts` 與 `e2e/support/*`** | `pnpm format`、`pnpm lint`、`pnpm exec tsc --noEmit` 通過 |
| 5 | **逐一撰寫 4 個 spec 並實跑：** 先 E2E-01，再 02、03、04（04 先確認 6.3 前置步驟可穩定使膠囊出現） | 每寫完一條即 `pnpm exec playwright test <file>` 聚焦實跑（webServer 每次重 build，耗時較長屬預期；設定中 `reuseExistingServer` 維持 `false`，不為加速而更改）；全部完成後跑 `pnpm test:e2e` |
| 6 | **驗證失敗證據：** 暫時將 `e2e-targets.ts` 的指定 id 改為不存在值，執行 `pnpm test:e2e` 確認紅燈、`test-results/` 內有截圖與 trace、`git status` 不顯示該目錄；隨即還原 | 還原後再跑一次全綠 |
| 7 | **驗證 Q-004：** 阻斷或離線 `raw.githubusercontent.com` 條件下（如暫時關閉網路）重跑 `[E2E-01]` 仍綠；確認 E2E-01 **未**過濾任何 console 訊息 | 紀錄於 `impl-output.md` |
| 8 | **更新文件與 `.ai/`**（見第 12 章）；以 `pnpm sync:ai` 同步 | `git status` 僅 `.ai/` 與 `docs/` 來源變更，`.claude/`、`.agents/` 屬 gitignore 產物；文件內無殘留「Playwright 尚未設定」字樣（以搜尋確認） |
| 9 | **最終閘門** | `pnpm format:check`、`pnpm exec tsc --noEmit`、`pnpm lint`、`pnpm build`、`pnpm test:e2e` 全部退出碼 0；`test-output.md` 列「待人工驗收」（11.4） |

---

## 14. 高風險設計點與待澄清項目

### 14.1 待澄清項目

| 編號 | 問題 | 影響 | 建議處理 |
| ---- | ---- | ---- | -------- |
| C-01 | **[🆕 v1.1] 已確認（用戶選 A）**：SA v1.1 5.1 對 E2E-04 的描述與實際程式不符：膠囊僅在 `edge-pill` 模式且有節點被聚焦時渲染（`graph-geometry.ts:53-54`；預設 `node-badge`）。本 SD 以 UI 操作補足前置步驟（6.3），未新增產品行為 | E2E-04 流程；spec 已更新，SA 5.1 同步修正為 v1.2 | 已結案，保留為設計說明，不再是待澄清項目 |

### 14.2 高風險設計點

| 編號 | 風險 | 緩解 |
| ---- | ---- | ---- |
| H-01 | `charizard` 因 `sync:pokemon` 消失 | 見 4.2、8.2；走 `needs_human` |
| H-02 | E2E-04 CSS locator 依賴樣式類別（`glass-tinted`、`pointer-events-none`）；類別改名會紅燈 | 範圍限舞台內、僅此測試、`needs_human` 處理（3.4） |
| H-03 | hydration 前點擊導致互動偶發失效（`next start` 預渲染 HTML 先於事件綁定） | `goto` 後 `networkidle`；若仍偶發，以「操作後預期結果的 `expect(...).toPass()` 重試」強化等待，**不得放寬斷言** |
| H-04 | Playwright fixture `use` 與 `react-hooks` lint 誤判 | 不使用 fixture（2.3、3.2） |
| H-05 | `webServer` 的 `NODE_ENV` 被 runner 設為 `test` 影響 `next build` | `webServer.env` 明示 `NODE_ENV=production`（2.4） |
| H-06 | `next dev` 與 `next build` 並行時 `.next` 鎖定衝突 | 依 Next 16 文件預期不衝突；實測若衝突，不改 `next.config.ts`，`needs_human` |
| H-07 | `Pixel 7` descriptor 名稱依版本而異 | 替換為同為 Chromium 預設的 Android descriptor 並記錄（2.4） |
| H-08 | 候選 regex 匹配多個按鈕（strict mode） | 不用 `.first()` 蒙混，`needs_human`（11.2） |
| H-09 | 節點按鈕點擊被拖曳／平移手勢吞掉 | 原始碼確認：僅位移超過閾值後才 `setPointerCapture`（`use-graph-viewport.ts:134-139`），Playwright `click()` 不位移；實作時實測確認 |
| H-10 | 兩個 dialog（挑選、畫布設定）同時 `getByRole("dialog")` 歧義 | 流程中同時僅一個 dialog 開啟（E2E-02 僅挑選；E2E-04 僅設定） |

> ⚠️ **給 Implementer：** 本 change 不涉及 UI 切版，不新增或修改任何畫面樣式；唯一的 `src/` 變更是死碼移除（13 章步驟 2），不得改變任何畫面行為，也不得新增 `data-testid`。

---

## 15. 版本歷史

| 版本 | 日期 | Change ID | 說明 |
| ---- | ---- | --------- | ---- |
| v1.1 | 2026-11-30 | `2026-11-29-add-playwright-e2e-verification` | 用戶確認 C-01 選 A：6.3、14.1 標為已確認並保留為設計說明；版本號與頭部更新，無其他設計變更 |
| v1.0 | 2026-11-30 | `2026-11-29-add-playwright-e2e-verification` | 初版：定義 `playwright.config.ts`（Pixel 7、埠 3100、webServer、失敗證據）、`e2e/` 檔案切分與 support 模組、4 條 `[E2E-xx]` spec 步驟與定位策略、Q-004 外部精靈圖攔截設計、E2E-04 前置狀態補足（C-01）、文件與 AI 流程逐檔改寫要點、實作順序與待人工驗收清單 |
