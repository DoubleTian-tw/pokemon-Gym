# E2E 驗證機制（Playwright）系統分析文件（SA）

> **版本：** v1.2
> **更新日期：** 2026-11-30
> **文件類型：** 開發流程／驗證機制系統分析文件（非終端使用者功能）
> **Change ID：** `2026-11-29-add-playwright-e2e-verification`
> **目標模組：** `e2e-testing`（mode: new；`docs/features/e2e-testing/` 不存在）

---

## 目錄

- [1. 功能與頁面範圍](#1-功能與頁面範圍)
- [2. 使用情境](#2-使用情境)
- [3. UI 組成與操作（被測畫面與定位依據）](#3-ui-組成與操作被測畫面與定位依據)
- [4. 畫面狀態與回應](#4-畫面狀態與回應)
- [5. 使用者流程圖](#5-使用者流程圖)
- [6. 資料互動與生命週期](#6-資料互動與生命週期)
- [7. 業務規則與限制](#7-業務規則與限制)
- [8. 待澄清事項](#8-待澄清事項)
- [9. 非功能性需求](#9-非功能性需求)
- [10. 版本歷史](#10-版本歷史)

> 選用章節判定：時序圖（不適用，無外部 API／即時事件）、即時連線與第三方服務（不適用）。

---

## 1. 功能與頁面範圍

### 1.1 功能範圍

**功能目的：** 目前 UI 驗證只能靠人工在手機瀏覽器操作，AI pipeline（`run-change`、`bug-fix`）無法自動確認 UI 沒壞（依據：spec「動機」）。本 change 導入 `@playwright/test`，以手機尺寸 Chromium 對 `pnpm build && pnpm start` 起的正式環境執行核心流程，並同步更新 AI 流程與 docs，使 pipeline 的 UI 驗證有可執行依據。

**包含範圍：**

- 安裝 `@playwright/test`、`playwright.config.ts`、`pnpm test:e2e` 指令
- **[🆕 v1.1]** 4 條核心流程 spec（Smoke、選守衛、推薦打手、相剋標籤）與失敗證據保留（截圖、trace）
- 更新 `.ai/` 與 `docs/` 文件（見 [7.4 文件更新清單](#74-需更新的文件清單)）
- **[🆕 v1.1]** 移除 legacy 死碼 `UncoveredAlertStrip` 與無人使用的 hook 回傳（不改變畫面行為，見 [7.5](#75-legacy-死碼移除不改變行為的清理項)）

**不包含範圍（依 spec）：**

- CI（GitHub Actions）整合
- Vitest 或任何 Node 單元測試導入（落差僅記錄，見 Q-006）
- 任何文字對齊驗證（文案、標籤、倍率顯示）
- 視覺截圖比對、跨瀏覽器（Firefox、WebKit）
- 修改產品功能或新增 `data-testid`（**[🆕 v1.1]** 唯一例外：7.5 的 legacy 死碼移除，且不改變畫面行為）
- **[🆕 v1.1]** 重新掛載 `UncoveredAlertStrip` 或新增未覆蓋提示功能；節點未覆蓋虛線框屬樣式表現，不在 E2E 範圍
- `/pokedex`、`/about`、`/ui-preview` 等其他路由

### 1.2 使用者與進入方式

| 項目 | 說明 |
| ---- | ---- |
| 適用角色 | 開發者、`tester` agent、`bug-fix` / `auto-e2e-test` 流程（無終端使用者） |
| 入口 | `pnpm test:e2e`（依據：spec 驗收標準「工具與指令」） |
| 被測頁面 | 僅首頁 `/`（依據：spec 範圍；既有路由見 `src/app/page.tsx`） |
| 前置環境 | `pnpm install`、`pnpm exec playwright install chromium` |

### 1.3 頁面與導航結果

| 情境 | 起始位置 | 結果 |
| ---- | -------- | ---- |
| 執行測試 | 終端機 | Playwright 自動 build 並 start 後執行，退出碼 0 為全通過 |
| 測試失敗 | 終端機 | 退出碼非 0，截圖與 trace 保留於 `test-results/` |
| 預先載入守衛 | `/?d=<id,...>` | 首頁依 query `d` 還原守衛（依據：`src/app/_lib/defender-query.ts`，`DEFENDER_QUERY_KEY = "d"`，上限 `MAX_DEFENDERS = 6`，非法 id 被忽略） |

---

## 2. 使用情境

### 情境一：開發者本機執行 E2E

**流程說明：** 開發者在乾淨環境執行 `pnpm test:e2e`，一次跑完並得到通過／失敗結果。

**前置條件：** 已 `pnpm install` 並執行 `pnpm exec playwright install chromium`。

**主要流程：**

```
pnpm test:e2e
  │
  ├─> webServer 自動執行 pnpm build && pnpm start
  ├─> 以手機尺寸 Chromium 依序執行 4 條流程
  └─> 結果
      ├─> 全通過：退出碼 0
      └─> 有失敗：退出碼非 0，截圖與 trace 留在 test-results/
```

**失敗結果與復原方式：** 讀取 `test-results/` 證據定位；修正後重跑。`test-results/` 不進版控。

### 情境二：tester 於 pipeline 實跑並遇到紅燈

**流程說明：** `tester` 在 test 階段實跑 `pnpm test:e2e`，紅燈時不得自行放行。

**主要流程（硬性規則，依 spec 原樣納入）：**

```
tester 實跑 pnpm test:e2e
  │
  ├─> 全綠：記錄結果，繼續其他驗證
  └─> 紅燈：
      ├─> 不得自行放行
      ├─> 不得放寬斷言、不得刪除案例
      ├─> handoff 標記 needs_human
      └─> 人工確認通過 → 進 commit（e2e 不另設硬性阻擋）
```

### 情境三：bug-fix / auto-e2e-test 使用 Playwright

**流程說明：** UI 類 bug 取證修復後，驗證改為實際跑 Playwright（取代只列人工清單）；`auto-e2e-test` 依 SA/SD 產生的 spec 必須遵守同一套規則（目錄、命名、無文字斷言）。

### 情境四：Playwright 無法涵蓋項目

文字規範（例如「畫面不得顯示 `2x`/`4x`、僅用 5 級中文標籤」）、手機真機觸控、視覺細節，列於 `test-output.md`「待人工驗收」，不阻擋 commit（依據：spec）。

---

## 3. UI 組成與操作（被測畫面與定位依據）

> 本章記錄被測首頁 `/` 中 E2E 流程會接觸的元素，以及**定位依據**。定位僅可用 `getByRole` / `getByLabel`（硬性規則），**唯一例外：[🆕 v1.1] 相剋標籤膠囊（見 7.1 規則 7）**。下表的 `aria-label` 取自既有程式碼，**僅用於定位，不得作為斷言對象**。

### 3.1 可定位元素盤點

| 畫面區塊 | 可定位依據（既有程式碼） | 來源檔案 |
| -------- | ------------------------ | -------- |
| 守衛列（section） | `aria-label="敵方道館守衛"` | `defender-slot-bar.tsx` |
| 新增守衛（空槽按鈕） | `aria-label="新增守衛"` | `defender-slot-bar.tsx` |
| 移除單隻守衛 | `aria-label="移除 <zhName>"` | `defender-slot-bar.tsx` |
| 清空守衛 | `aria-label="清空"`（有守衛時才出現） | `defender-slot-bar.tsx` |
| 守衛挑選對話框搜尋框 | `label[for=defender-picker-search]`（sr-only，`type="search"`） | `defender-picker-dialog.tsx` |
| 候選寶可夢（按鈕） | `<button aria-pressed>`，無 `aria-label`，可見文字為 `zhName` | `defender-picker-dialog.tsx` |
| 完成選擇 | `aria-label="完成"` | `defender-picker-dialog.tsx` |
| 連線舞台（section） | `aria-label="打手與守衛相剋連線舞台"` | `counter-graph-stage.tsx` |
| 節點按鈕 | 攻擊方與守衛節點皆為 `<button aria-label>`，**不以 label 文字區分**，僅計數 | `graph-halo-node.tsx` |
| 畫布顯示設定（按鈕、對話框內開關） | **[🆕 v1.2]** 按鈕 `aria-label="畫布顯示設定"`；對話框內「頭像旁顯示剋制倍率」開關，僅用於定位（E2E-04 前置步驟） | `canvas-controls.tsx`、`canvas-options-dialog.tsx` |
| 相剋標籤（中點膠囊） | **無 role／aria-label／testid**，為 `div.glass-tinted.pointer-events-none`，內容為 `edge.label` 文字；**[🆕 v1.2]** 僅在連線膠囊模式且有節點被聚焦時渲染；**[🆕 v1.1]** 以範圍限定於連線舞台 section 內、不比對文字的 CSS locator 定位（唯一例外，見 7.1 規則 7） | `graph-svg-layer.tsx` |
| ~~未覆蓋提示條~~ | **[🆕 v1.1]** 從未掛載的死碼，將於本 change 移除（見 7.5），不列入 E2E | `uncovered-alert-strip.tsx` |

### 3.2 操作與預期（僅以元素存在與數量為斷言依據）

| 操作 | 觸發位置 | 立即回應 | 最終結果（可斷言項目） |
| ---- | -------- | -------- | ---------------------- |
| 開啟挑選對話框 | 「新增守衛」按鈕 | 對話框出現 | 搜尋框可見 |
| 搜尋 | 對話框搜尋框輸入固定關鍵字 | 候選清單縮小 | 指定寶可夢候選按鈕可見 |
| 選擇並完成 | 點候選後點「完成」 | 對話框關閉 | 守衛列出現該守衛的「移除」按鈕，URL query `d` 含該 id |
| 移除單隻 | 守衛列「移除」按鈕 | 該守衛消失 | 該守衛的移除按鈕不存在 |
| 清空 | 「清空」按鈕 | 全部守衛消失 | 「清空」與移除按鈕皆不存在，舞台回到空狀態 |

---

## 4. 畫面狀態與回應

首頁舞台狀態（依據：`counter-graph-stage.tsx`）：`loading`、`error`、`empty`、`ready`。

| 狀態 | 進入條件 | E2E 是否涵蓋 |
| ---- | -------- | ------------ |
| empty | 無守衛 | 是（Smoke、清空後） |
| ready | 至少 1 隻有效守衛 | 是（E2E-03、E2E-04） |
| loading / error | 僅開發環境 `?state=` 覆寫；`parseDevStageOverride` 在 `NODE_ENV=production` 回傳 `null`（依據：`defender-query.ts`） | **否**（正式環境測試無法觸發，且不在 spec 範圍） |

---

## 5. 使用者流程圖

### 5.1 核心流程與驗收編號

測試名稱必帶 `[E2E-xx]` 編號，與 spec 驗收標準一一對應（依據：spec「驗證原則與閘門」）。

| 編號 | 對應 spec 驗收標準 | 流程 | 狀態 |
| ---- | ------------------ | ---- | ---- |
| `[E2E-01]` | Smoke：首頁載入成功，沒有 console error | 開啟 `/` → 頁面載入完成 → 蒐集 console error 為 0 | 可實作（見 Q-004） |
| `[E2E-02]` | 選守衛：開對話框、搜尋、選一隻，守衛列出現該守衛；可移除與清空 | 新增守衛 → 搜尋固定指定寶可夢 → 選擇 → 完成 → 守衛列出現 → 移除 → 再加入 → 清空 | 可實作 |
| `[E2E-03]` | 推薦打手：選守衛後，舞台內節點按鈕數量大於守衛數（攻擊方與守衛節點皆為 `<button aria-label>`，不以 label 文字區分） | 選守衛後，舞台 section 內節點按鈕數 > 守衛數 | 可實作（Q-003 已確認） |
| `[E2E-04]` | 相剋標籤：**[🆕 v1.2]** 選守衛並完成前置步驟（切到連線膠囊模式、聚焦節點）後，相剋標籤膠囊有渲染（只驗存在，不驗文字） | **[🆕 v1.2]** 見 5.3：開畫布顯示設定 → 關閉「頭像旁顯示剋制倍率」開關 → Escape → 點舞台內最後一個節點按鈕 → 舞台 section 內膠囊元素數量 ≥1；膠囊以範圍受限、不比對文字的 CSS locator 定位 | 可實作（Q-002、C-01 已確認，唯一例外） |
| ~~`[E2E-05]`~~ | **[🆕 v1.1]** 已取消：未覆蓋提示流程不再列入 E2E（元件為從未掛載的死碼，將移除；節點虛線框屬樣式表現） | — | 取消，編號不重用 |

### 5.2 [E2E-02] 流程圖

```
開啟 /
  │
  ├─> 點「新增守衛」→ 對話框開啟
  ├─> 搜尋框輸入固定關鍵字（噴火龍）
  ├─> 點選候選 → 點「完成」→ 對話框關閉
  ├─> 守衛列出現該守衛
  ├─> 點該守衛移除 → 守衛列不再有該守衛
  └─> 再加入後點「清空」→ 守衛列回到無守衛
```

### 5.3 [🆕 v1.2] [E2E-04] 流程圖與前置步驟

**事實依據（既有程式碼，用戶確認）：** 相剋標籤膠囊只在 `edgeDetailMode === "edge-pill"` 且有節點被聚焦時渲染（`graph-geometry.ts:53-54`）；預設為 `node-badge`（`use-canvas-preferences.ts:11`）。因此「只選守衛」不會出現膠囊，必須先完成前置步驟。不新增 testid、不修改產品。

```
開啟 /（以 /?d=charizard 或 E2E-02 方式選好守衛，舞台為 ready）
  │
  ├─> 開啟「畫布顯示設定」（既有 aria-label 按鈕）
  ├─> 關閉「頭像旁顯示剋制倍率」開關（切到連線膠囊模式）
  ├─> 按 Escape 關閉對話框
  ├─> 點舞台內最後一個節點按鈕
  │     （DOM 順序攻擊方在前、守衛在後，故最後一個為守衛節點，
  │       守衛節點必有高亮邊，聚焦後該節點的邊顯示膠囊）
  └─> 斷言舞台 section 內膠囊元素數量 ≥1（不比對文字）
```

- 設定對話框的開關以 `getByRole` / `getByLabel` 定位；開關名稱僅用於定位，不作為斷言對象。
- 「最後一個節點按鈕」的定位依賴 DOM 順序；若後續 change 異動節點渲染順序，E2E-04 須同步確認（見 spec 待澄清「後續異動需同步確認」）。
- 膠囊 CSS locator 例外維持原限定（7.1 規則 7），前置步驟中的元素一律使用 `getByRole` / `getByLabel`。

---

## 6. 資料互動與生命週期

### 6.1 資料來源

| 資料 | 來源 | 用途 |
| ---- | ---- | ---- |
| 寶可夢 roster | `src/data/pokemon-roster.json`（靜態、建置時打包；由 `pnpm sync:pokemon` 更新） | 候選清單、守衛、推薦打手 |
| 守衛 meta | `src/data/gym-meta.json` | 排序、黑名單打手 |
| 守衛狀態 | URL query `d` | 還原與保存守衛 |

本功能不呼叫任何外部 API，無 Swagger／OpenAPI 契約（API 路徑章節：不適用）。圖片 `spriteUrl` 指向 `raw.githubusercontent.com` 外部 CDN（依據：roster 資料），與 spec「測試不依賴外部 CDN 圖」相關，見 Q-004。

### 6.2 測試資料穩定性（待澄清 3 的決定）

**決定：以固定 id 指定寶可夢，不取清單第一筆。** 預設指定 `charizard`（zhName「噴火龍」；依據：`pokemon-roster.json` 有 `"id": "charizard"`、`"zhName": "噴火龍"`、`form: normal`、types `fire`/`flying`）。

- 與 `sync:pokemon` 的相容性：id 為資料穩定鍵；噴火龍為 GO 常駐圖鑑，長期存在風險低。
- 若 sync 後該 id 消失：E2E-02 / 03 / 04 將紅燈，依硬性規則 `needs_human`，由人工決定更新指定寶可夢；**不得由 tester 自動改為其他寶可夢或放寬斷言**。
- 固定指定的 id 與搜尋關鍵字應集中定義於 e2e 內單一位置（技術方式由 SD 決定）。
- 預先載入守衛可使用 `/?d=charizard`（`d` 對無效 id 會被忽略，不會報錯）。

---

## 7. 業務規則與限制

### 7.1 已定案的硬性規則（原樣納入，不得更動）

1. Playwright 流程一律不納入任何文字對齊驗證（文案、標籤文字、按鈕文字、數字倍率顯示），適用於本 change 與之後所有使用 Playwright 的流程；`aria-label` 與 role 僅用於定位，不作為斷言對象。
2. tester 遇 e2e 紅燈不得自行放行或放寬斷言，須標記 `needs_human`，人工確認通過後即可進 commit，e2e 不另設硬性阻擋。
3. 測試名稱帶 `[E2E-xx]` 編號對應驗收標準；歸檔時覆蓋清單併入 `docs/features/e2e-testing/`。
4. 對 UI 元素用 `getByRole` / `getByLabel` 定位，不新增 `data-testid`，不修改產品功能（**[🆕 v1.1]** 例外：規則 7 的定位例外、7.5 的死碼移除）。
5. 只改 `.ai/` 下的 AI 流程文件，再以 `pnpm sync:ai` 同步到 `.claude/`、`.agents/`。
6. 不含 CI、Vitest、視覺截圖比對、跨瀏覽器。
7. **[🆕 v1.1]** 唯一定位例外：僅 `[E2E-04]` 的相剋標籤膠囊（無 role／aria-label）可使用範圍受限（限定於連線舞台 section 內）、不比對文字的 CSS locator。此例外不得擴及其他元素或其他測試，也不得用於文字斷言；`auto-e2e-test` 等後續流程不得援引此例外。

### 7.2 目錄與檢查範圍決定（待澄清 1、2）

**決定 A：e2e spec 放根目錄 `e2e/`，`playwright.config.ts` 放根目錄；不放 `src/app/`。**

理由：

- `docs/development-guidelines.md`「目錄結構（Route Co-location）」所規範的是**路由專用的 `_components/_hooks/_lib/_types/_mock`**，目的為路由內聚；E2E 流程跨元件、以瀏覽器黑箱方式驗證，不屬於任一路由的專用模組，現有規範未涵蓋也未禁止根目錄測試資料夾。
- 放入 `src/app/` 會讓 Playwright 檔進入 Next 路由樹與 app 打包範圍，且 `@playwright/test` 的 `test`、`expect` 匯入會混入應用程式碼邊界，風險大於收益。
- 此為規範未涵蓋的新增頂層目錄，歸檔時應補充至 `docs/development-guidelines.md` 或 `docs/testing-guidelines.md`（見 7.4）。

**決定 B：e2e 檔案與 `playwright.config.ts` 納入全部品質閘門。**

| 檢查 | 現況（依據） | 決定 |
| ---- | ------------ | ---- |
| `format` / `format:check` | `package.json` 僅涵蓋 `src next.config.ts eslint.config.mjs postcss.config.mjs` | **納入** `e2e`、`playwright.config.ts`，維持與其他程式碼一致的 Prettier 風格 |
| `eslint` | `eslint.config.mjs` 只 ignore `.next/out/build/next-env.d.ts/src/legacy-backup/scripts`，其餘預設會檢查 | **納入**（不新增 ignore e2e）；僅需新增 ignore `test-results/**`、`playwright-report/**` 產物目錄 |
| `tsconfig.json` | `include` 含 `**/*.ts`，已涵蓋 `e2e/`、`playwright.config.ts` | **無需新增 include**；`pnpm exec tsc --noEmit` 會自動檢查，需確保 `@playwright/test` 型別可解析 |
| `.gitignore` | spec 要求 `test-results/` 加入 | 加入 `test-results/`；是否一併加入 `playwright-report/` 由 SD 依 reporter 選擇決定 |

另：既有 `AGENTS.md` / `code-style-guide` 規範（`kebab-case` 檔名、禁止 barrel、跨資料夾 `@/`、禁止 `../`）同樣適用於 e2e 檔案；e2e 不應匯入 `src/` 應用程式碼。

### 7.3 斷言邊界（可斷言／不可斷言）

| 可作為斷言 | 不可作為斷言 |
| ---------- | ------------ |
| 元素存在／可見／數量、URL query、console error 數量、退出碼 | 任何顯示文字內容、標籤文字、按鈕文字、`aria-label` 字串內容、數字倍率顯示、`2x`/`4x` 不出現 |

**注意：** 以含中文名的 `aria-label` 定位（如「移除 噴火龍」）屬於「定位」，允許；但不得對該字串本身做 `toHaveText`、`toHaveAttribute('aria-label', ...)` 等斷言。

### 7.4 需更新的文件清單

| 文件 | 需更新內容 |
| ---- | ---------- |
| `docs/testing-guidelines.md` | 第 6 行「Playwright 尚未設定」移除，改寫為 `pnpm test:e2e`、安裝步驟、e2e 目錄與規則、紅燈處理與「待人工驗收」 |
| `docs/ai-workflow.md` | 第 11–12 行「沒有 … E2E 指令」「Playwright … 尚未設定」移除並改寫；第 64、96 行 `/auto-e2e-test` 描述同步 |
| `docs/changes/README.md` | 納入 e2e 階段並對齊用語（第 80 行 `tester` 職責「E2E 測試」需與新定位一致） |
| `.ai/agents/tester.md` | **第 41 行「嚴禁引入 `jsdom`、Testing Library 或瀏覽器 runner。UI 互動與端對端流程由 `pnpm dev` 手動／手機瀏覽器驗證處理」必須改寫**：保留禁止 `jsdom`／Testing Library，但改為允許且要求使用 Playwright 作為唯一瀏覽器 runner；同步改第 3 行 description、Step 1、Step 3（新增 `pnpm test:e2e`）、Step 4（紅燈→`needs_human`）、第 71 行（`pnpm dev` 驗證不再是唯一方式）、第 99 行禁止事項（「瀏覽器 runner」措辭）、「待人工驗收」區塊 |
| `.ai/skills/auto-e2e-test/SKILL.md` | 寫明 spec 目錄（`e2e/`）、命名、`[E2E-xx]` 規則、執行指令，並明列「不得產生文字斷言」 |
| `.ai/skills/bug-fix/SKILL.md` | 第 3、20 行：UI 類驗證改為實際跑 Playwright；移除「超出 Node Vitest 範圍」的人工清單措辭（Vitest 部分保留，見 Q-006） |
| `.ai/skills/code-review-loop/SKILL.md` | 第 77 行附近：test 階段納入 e2e 與 `needs_human` |
| `.ai/skills/_references/change-lifecycle.md` | 第 13 行 `test` 階段產出納入 e2e 結果；對齊用語 |
| `.ai/commands/share/bug-fix.md` | 第 2、19 行描述含 Playwright 字樣，需確認與新流程一致（spec 未列，**SA 補充盤點**） |
| `.ai/agents/typescript-reviewer.md` | 第 107 行「不要假設 Playwright 存在，以 `package.json` 為準」：原則仍成立，導入後可保留；僅需確認用語無衝突（spec 未列，SA 補充盤點） |
| `docs/features/e2e-testing/` | **歸檔時**新增 SA/SD，並併入 e2e 覆蓋清單（編號與對應流程；E2E-05 標註已取消） |
| **[🆕 v1.1]** `docs/features/data-layer/data-layer-sd.md` | **歸檔時同步修正**：第 653 行「若有未覆蓋守衛則顯示 `UncoveredAlertStrip` 與虛線外框」改為僅「節點虛線外框」（提示條從未掛載且已移除）；其餘 `isUncovered` 型別描述（第 599 行）保持。目前以 `未覆蓋` 搜尋 `docs/features/data-layer/` 的 SA 未發現對該元件的描述，歸檔時仍需再確認一次（SA 檔未被本次詳讀逐行驗證） |
| **[🆕 v1.1]** `src/` 死碼移除 | 見 7.5（程式碼清理，非文件） |
| 工具／設定（非文件） | `package.json`（`test:e2e`、format 範圍）、`.gitignore`、`eslint.config.mjs`、`tsconfig.json`（確認即可） |

> 以上 `.ai/` 變更完成後必須執行 `pnpm sync:ai`，不得直接手改 `.claude/`、`.agents/`。

### 7.5 [🆕 v1.1] Legacy 死碼移除（不改變行為的清理項）

**性質：** 純清除從未掛載的死碼，**不改變任何畫面行為**；為「不修改產品功能」的唯一例外（依據：spec 範圍）。**不得重新掛載** `UncoveredAlertStrip`，也不新增未覆蓋提示功能。

| 項目 | 動作 | 依據與影響面 |
| ---- | ---- | ------------ |
| `src/app/_components/uncovered-alert-strip.tsx` | **刪除整檔** | 全 `src/` 搜尋，僅此檔自身包含 `UncoveredAlertStrip`；`gym-workspace.tsx` 未 import；無其他引用。其內使用的 `AlertTriangle`（lucide）與 `PokemonCandidate` 型別為檔內 import，不影響他處 |
| `src/app/_hooks/use-gym-workspace.ts` 回傳物件中的 `uncoveredDefenders`（約 159–160 行） | **移除該回傳欄位** | `gym-workspace.tsx` 解構清單未取用；全 `src/` 無其他消費者。移除後 `stage` 仍原樣回傳 |
| **必須保留** `matchup-engine.ts` 的 `uncoveredDefenders` 計算與回傳 | 保留 | `graph-layout.ts:30` 用其產生 `isUncovered`；空結果分支亦回傳此欄位 |
| **必須保留** `src/app/_types/gym.ts` 的 `GymMatchupResult.uncoveredDefenders`（第 34 行）與 `isUncovered`（第 76 行） | 保留 | 引擎與 `graph-layout.ts` 仍使用 |
| **必須保留** `graph-halo-node.tsx` 的 `isUncovered`（虛線框、琥珀色環、`aria-label` 的「尚未覆蓋」、「!」標示） | 保留 | 現行畫面行為，不得更動 |
| **必須保留** `globals.css` 的 `--uncovered-amber` | 保留 | `graph-halo-node.tsx` 仍引用 |
| 文件 | `docs/features/data-layer/data-layer-sd.md:653` 歸檔時同步修正 | 見 7.4 |

驗收：移除後 `pnpm format:check`、`pnpm exec tsc --noEmit`、`pnpm lint`、`pnpm build` 皆通過；E2E 的 4 條流程不受影響（未覆蓋虛線框屬樣式表現，不在 E2E 範圍，列入 `test-output.md`「待人工驗收」）。

**SD 設計提示：** 移除前以全 repo 搜尋再確認無他處引用（含 `ui-preview`）；移除屬獨立變更，建議與 Playwright 導入在實作階段分開驗證，具體順序由 SD 決定。

---

## 8. 待澄清事項

| 編號 | 優先級 | 問題 | 已知依據與衝突 | 影響範圍 | 需要確認者 | 狀態 |
| ---- | ------ | ---- | -------------- | -------- | ---------- | ---- |
| Q-001 | ~~P0~~ **[🆕 v1.1] 已確認** | `UncoveredAlertStrip` 目前**沒有被任何元件掛載**，正式環境永遠不會出現未覆蓋提示條；且該元件無 testid、無 accessible name。spec 的 `uncovered-alert-strip` 無法在不修改產品功能下驗證 | 依據：`src/app/_components/uncovered-alert-strip.tsx` 僅有定義；`gym-workspace.tsx` 未 import；`use-gym-workspace.ts:159` 回傳 `uncoveredDefenders` 但無人使用；`data-layer-sd.md:653` 文件稱「顯示 `UncoveredAlertStrip`」，與實作不一致。現有的未覆蓋呈現僅有節點虛線框與 `aria-label` 含「（尚未覆蓋）」（`graph-halo-node.tsx`），以此定位等於依賴文案字串，且 spec 禁止文字斷言 | E2E-05 | 產品／使用者 | **已確認（用戶決定）**：該元件為 legacy 死碼，直接移除；E2E-05 取消，核心流程為 4 條；不重新掛載、不新增未覆蓋提示功能。移除範圍與影響面見 7.5 |
| Q-002 | ~~P1~~ **[🆕 v1.1] 已確認** | 相剋標籤元素（中點膠囊）沒有 role／aria-label，無法以 `getByRole`／`getByLabel` 定位 | 依據：`graph-svg-layer.tsx:97-107`，僅 `div` 與純文字；spec 要求「用 getByRole / getByLabel」且「只驗證元素存在」 | E2E-04 | 使用者 | **已確認（用戶選 (a)）**：僅此單一元素允許範圍受限（限定舞台 section 內）、不比對文字的 CSS locator，為規則 4 的唯一例外，明文見 7.1 規則 7 |
| Q-003 | ~~P1~~ **[🆕 v1.1] 已確認** | 攻擊方節點與守衛節點同為 `<button aria-label=...>`，區分方式為 label 內容（攻擊方含「覆蓋 n/m」） | 依據：`graph-halo-node.tsx:48-54`；`counter-graph-stage.tsx` 的「攻擊方」「防守方」為兩個圖示徽章而非容器 | E2E-03 | SD／使用者 | **已確認（用戶同意）**：E2E-03 僅斷言舞台內節點按鈕數量大於守衛數；定位細節交 SD |
| Q-004 | P1 | Smoke「沒有 console error」與外部 CDN 圖：圖片 `spriteUrl` 為 `raw.githubusercontent.com`，離線或受限環境載入失敗可能產生 console error，與 spec「測試不依賴外部 CDN 圖」衝突 | 依據：`pokemon-roster.json`、spec 非功能性需求 | E2E-01 穩定性 | SD／使用者 | SA 決定：測試環境不得因外部圖片失敗而紅燈；具體做法（攔截外部圖片請求或過濾）由 SD 決定並於 spec 內註明 |
| Q-005 | P2 | 手機視窗確切尺寸與 device profile 未指定 | spec 僅寫「手機尺寸視窗」 | `playwright.config.ts` | SD | 由 SD 決定並記錄；SA 僅要求可用 getByRole 完成流程，且不使用桌機專屬排版（守衛列在 `lg` 為 6 欄，手機為 3 欄） |
| Q-006 | P2 | Vitest 落差：`bug-fix`、`refactor`、`tester`、`implementer` 皆要求 Node Vitest，但 repo 未安裝 | spec 待澄清；`tester.md`、`bug-fix/SKILL.md` 等 | 與本 change 無關 | 使用者 | **已決定**：僅記錄，另開 change 處理，本 change 不納入；改寫文件時不得順帶引入或刪除 Vitest 規範，僅修正與 e2e 衝突的措辭 |
| Q-007 | P2 | 被指定寶可夢與 `sync:pokemon` 相容性 | 見 6.2 | E2E-02/03/04 | — | **已決定**：以固定 id `charizard` 指定；消失時走 `needs_human` |
| Q-008 | P2 | 目錄與檢查範圍 | 見 7.2 | 全部 | — | **已決定**：根目錄 `e2e/`，納入 format／eslint／tsc |

### 8.1 「未覆蓋提示」組合可行性分析（待澄清 4 的結果）

> **[🆕 v1.1]** 本節已因 E2E-05 取消而僅供留存背景，不產生任何實作需求。

**結論：無法保證存在可驗證組合，且即使存在也無法顯示提示條（Q-001）。**

分析依據（`src/app/_lib/matchup-engine.ts`）：

- 打手候選為 roster 中 `isFinalEvolution`、不在守衛 id 內、不在黑名單（`ATTACKER_BLACKLIST_IDS`：`slaking`、`shedinja`，`src/lib/gym-meta.ts`）的寶可夢。
- 僅取覆蓋守衛數最多、再依 score／熱門順位／戰力排序的**前 4 隻**（`maxAttackers = 4`）。
- 「覆蓋」定義為最佳同屬招式倍率 `>= 1.5`。守衛只有在「前 4 隻打手皆未覆蓋」時才進入 `uncoveredDefenders`。
- 只放 1 隻守衛時，只要存在任一可克制的最終進化打手就會被覆蓋，幾乎不可能未覆蓋；必須用 5～6 隻弱點互不重疊的守衛，使前 4 隻無法全覆蓋。
- 是否產生未覆蓋取決於整份 roster 與 `gym-meta.json` 排名，**會隨 `sync:pokemon`／排名同步改變**，因此無法在 SA 靜態保證任何組合。
- SA 階段無法執行引擎驗算，不自行宣稱某組合有效。

E2E-05 已取消，不需尋找未覆蓋組合。

---

## 9. 非功能性需求

| 類別 | 需求 | 適用範圍 | 驗收方式 | 依據 |
| ---- | ---- | -------- | -------- | ---- |
| 效能 | 因需先 build，單次完整執行預期數分鐘，可接受 | `pnpm test:e2e` | 可完整跑完 | spec 非功能性需求 |
| 安全 | 不使用憑證、不存取外部服務 | 全部流程 | 測試不依賴外部 CDN 圖（見 Q-004） | spec |
| 相容性 | Node 24.x、pnpm；不影響 `pnpm build` 與 `reactCompiler` | 專案整體 | `pnpm build` 退出碼 0 | spec、`AGENTS.md` |
| 瀏覽器 | 僅 Chromium、手機尺寸視窗 | `playwright.config.ts` | 設定僅一個 project；安裝步驟為 `pnpm exec playwright install chromium` | spec |
| 品質閘門 | 新增檔案通過 `pnpm format:check`、`pnpm exec tsc --noEmit`、`pnpm lint`、`pnpm build` | 新增檔案 | 四項退出碼 0 | spec |
| 可靠性 | 失敗保留截圖與 trace 於 `test-results/`，且已加入 `.gitignore` | 失敗案例 | 故意失敗時可見證據檔、`git status` 不顯示 | spec |

---

## 10. 版本歷史

| 版本 | 日期 | Change ID | 說明 |
| ---- | ---- | --------- | ---- |
| v1.2 | 2026-11-30 | `2026-11-29-add-playwright-e2e-verification` | 依用戶確認 C-01 選 A：E2E-04 新增前置步驟（開畫布顯示設定、關閉「頭像旁顯示剋制倍率」、Escape、點舞台最後一個節點按鈕），修正 5.1 與 3.1 的「選守衛後即有膠囊」描述，新增 5.3 流程圖；CSS locator 例外限定不變 |
| v1.1 | 2026-11-30 | `2026-11-29-add-playwright-e2e-verification` | 依用戶決定修訂：E2E-05 取消、核心流程改 4 條；新增 7.5 legacy 死碼移除與影響面；7.1 新增規則 7（相剋標籤膠囊唯一 CSS locator 例外）；E2E-03 改為節點按鈕數大於守衛數；Q-001～Q-003 標為已確認；7.4 補 data-layer-sd 歸檔修正 |
| v1.0 | 2026-11-30 | `2026-11-29-add-playwright-e2e-verification` | 初版：定義 Playwright E2E 驗證機制範圍、5 條流程與 `[E2E-xx]` 編號、硬性規則、目錄與 format／eslint／tsconfig 決定、指定寶可夢相容性、文件更新清單；盤點發現 `UncoveredAlertStrip` 未掛載與相剋標籤無法以 role／label 定位，列為 P0／P1 待澄清 |
