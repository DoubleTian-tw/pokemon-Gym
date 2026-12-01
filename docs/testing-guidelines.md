# 測試指南

- 程式變更依序執行 `pnpm format:check`、`pnpm exec tsc --noEmit`、`pnpm lint` 與 `pnpm build`，記錄結果與既有失敗。涉及 `src/` 或 UI 流程時再加跑 `pnpm test:e2e`（見下方 E2E 章節）。
- 涉及玩家流程時，以 `pnpm test:e2e` 驗證核心互動；Playwright 無法涵蓋之項目（文字規範、真機觸控、視覺細節）使用 `pnpm dev` 在手機瀏覽器驗證並列入「待人工驗收」，記錄裝置、瀏覽器和結果。
- 純工作流程或規劃文件變更，檢查本地連結、JSON 格式、交付編號及依賴一致性。
- Vitest 尚未設定（待後續另開 change 導入）；Playwright 已設定，詳見下方章節。

## E2E（Playwright）

### 安裝與執行

1. `pnpm install`
2. `pnpm exec playwright install chromium`（一次性，不加入 `postinstall`）
3. `pnpm test:e2e`：自動執行 `pnpm build && pnpm start`（埠 `3100`，`NODE_ENV=production`），以 Chromium 手機視窗（`Pixel 7`）跑全部流程。每次都會重新 build，不重用既有伺服器；若 3100 埠被占用請先釋放，不得改用 `reuseExistingServer`。

失敗時截圖與 trace 保留於 `test-results/`（已 gitignore），可用 `pnpm exec playwright show-trace <trace.zip>` 查看。

### 目錄

- `playwright.config.ts`：根目錄設定。
- `e2e/*.spec.ts`：測試檔，檔名 `kebab-case.spec.ts`。
- `e2e/support/`：共用常數（`e2e-targets.ts`）與操作 helper（`gym-page.ts`）。`e2e/` 不匯入 `src/` 任何程式碼。
- `e2e/` 為 Route Co-location 未涵蓋的新頂層目錄，屬測試專用，不套用 `src/` 的 `@/` 別名；spec 以 `./support/xxx` 匯入子目錄 helper。

### 流程與命名

測試名稱開頭必須為 `[E2E-xx]`。編號延續使用，`E2E-05` 已取消、不得重用。

| 編號 | 檔案 | 驗證內容 |
| ---- | ---- | -------- |
| `[E2E-01]` | `e2e/smoke.spec.ts` | 首頁載入，守衛列與舞台可見，沒有 console error |
| `[E2E-02]` | `e2e/defender-selection.spec.ts` | 開對話框、搜尋、選守衛，可移除與清空 |
| `[E2E-03]` | `e2e/recommended-attackers.spec.ts` | 舞台內節點按鈕數量大於守衛數 |
| `[E2E-04]` | `e2e/counter-label.spec.ts` | 切換為膠囊模式並選取節點後，相剋標籤膠囊有渲染（只驗存在） |

### 硬性規則

- **不得有文字對齊斷言**：不使用 `toHaveText`、`toContainText`、`toHaveAccessibleName`、`getByText` 斷言、`innerText`／`textContent` 比對，也不比對數字倍率。允許的斷言僅限存在、可見、隱藏、數量、URL query 與 console error 數量。
- `aria-label`、role、name 只用於**定位**，不得作為斷言對象。
- 不新增 `data-testid`，不為測試修改產品行為。
- `[E2E-04]` 的 `div.glass-tinted.pointer-events-none` CSS locator 是唯一例外：限定在舞台 region 內、僅此測試可用，且不得被其他 spec 或 `auto-e2e-test` 援引。
- 外部精靈圖（`https://raw.githubusercontent.com/**`）以 `page.route` 回傳本地合成 SVG；console error 不做任何過濾。
- 指定寶可夢固定為 `charizard`（搜尋關鍵字 `噴火龍`），集中於 `e2e/support/e2e-targets.ts`。`sync:pokemon` 後若 `charizard` 消失，標記 `needs_human`，不得自動更換。

### 紅燈處理

`pnpm test:e2e` 紅燈時，**不得自行放行、不得放寬斷言、不得刪除案例**。handoff 標記 `status: needs_human`，附案例編號、`test-results/` 證據路徑與初步判斷。人工確認後即可進 commit，e2e 不另設硬性阻擋。瀏覽器未安裝屬環境問題，不得寫成通過。

### 待人工驗收（固定項目）

Playwright 不涵蓋，須列入 `test-output.md`：

- 畫面不得顯示原作 `2x`/`4x` 或數字倍率，僅用 5 級中文標籤。
- 相剋標籤與倍率顯示的文案、屬性色點正確性。
- 守衛名稱、按鈕文字、空狀態文案。
- 節點未覆蓋虛線框、琥珀色環與「!」標示。
- 手機真機觸控、拖曳平移與縮放手勢、視覺細節。
- 外部精靈圖於真實網路下的載入與 fallback 呈現（E2E 已攔截外部圖）。
