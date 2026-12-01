---
stage: sd
agent: sd-writer
status: done
files_touched:
  - docs/changes/2026-11-29-add-playwright-e2e-verification/sd.md
  - docs/changes/2026-11-29-add-playwright-e2e-verification/handoff/sd-output.md
---

## 完成項目

- 偵測模式：**new**（`docs/features/e2e-testing/e2e-testing-sd.md` 不存在）。sd.md 為 v1.0。
- 已原樣落實 SA 定案事項（目錄、format/eslint/tsconfig、4 條流程、禁止文字斷言與唯一例外、`charizard`、紅燈 `needs_human`、只改 `.ai/` + `pnpm sync:ai`、死碼移除）。
- SD 決定：
  - **Q-004**：`page.route` 攔截 `https://raw.githubusercontent.com/**`，以合成空 SVG 回應；console error 完全不過濾（過濾會隱藏真實錯誤，`route.abort` 會觸發 `onError` 與載入失敗訊息）。
  - **Q-005**：`devices["Pixel 7"]`（Chromium、412px 寬 < `lg`，守衛列為手機 3 欄）；名稱需以安裝版本實際 `devices` 為準，缺則改同為 Chromium 的 Android descriptor。
  - **playwright.config.ts**：`testDir ./e2e`、`workers 1`、`retries 0`、單一 project、`webServer: pnpm build && pnpm start`、埠 3100、`env PORT=3100、NODE_ENV=production`、`reuseExistingServer false`、timeout 300s、`trace retain-on-failure`、`screenshot only-on-failure`、reporter `list`。Next 16 的 `next dev` 輸出 `.next/dev`、`next build` 輸出 `.next`，可與 `pnpm dev` 並行；不改 `next.config.ts`。
  - **package.json**：`pnpm add -D @playwright/test`（最新穩定版，實作者記錄解析版號並確認支援 Node 24）、`test:e2e: playwright test`、format 範圍加 `e2e playwright.config.ts`；`.gitignore` 加 `/test-results/`、`/playwright-report/`；eslint ignore 加兩者。不加 postinstall。
  - **檔案**：`e2e/smoke.spec.ts`、`defender-selection.spec.ts`、`recommended-attackers.spec.ts`、`counter-label.spec.ts`，加 `e2e/support/e2e-targets.ts`（集中常數）、`e2e/support/gym-page.ts`（共用 helper，不用 fixture 以避開 `use` 與 react-hooks lint 誤判）。
  - 定位策略與 E2E-04 CSS locator（舞台內 `div.glass-tinted.pointer-events-none`）已依實際原始碼驗證唯一性（sd.md 3.3、3.4）。

## 已確認事項（sd.md v1.1）

- ✅ **C-01 已確認（用戶選 A）**：spec 已更新，SA 5.1 同步修正為 v1.2；本項保留為設計說明，不再是待澄清。原問題：SA 5.1 寫 E2E-04「選守衛後膠囊數 ≥1」，但實際膠囊只在 `edgeDetailMode === "edge-pill"` 且有節點被聚焦時渲染（`graph-geometry.ts:53-54`），預設為 `node-badge`（`use-canvas-preferences.ts:11`）。「僅選守衛」不會出現任何膠囊。SD 以現有 UI 操作補足前置步驟：開「畫布顯示設定」→ 關閉「頭像旁顯示剋制倍率」開關 → `Escape` → 點舞台最後一個節點（守衛節點）→ 斷言膠囊數 ≥1。未新增產品行為或 testid。用戶已接受此流程。

## 給 Implementer 的拆分建議

| 檔案 | 動作 |
| ---- | ---- |
| `src/app/_components/uncovered-alert-strip.tsx` | 刪除（先全 repo 搜尋含 `ui-preview` 確認無引用） |
| `src/app/_hooks/use-gym-workspace.ts` | 移除回傳的 `uncoveredDefenders`（約 159–160 行） |
| `package.json`、`pnpm-lock.yaml`、`.gitignore`、`eslint.config.mjs` | 修改 |
| `playwright.config.ts`、`e2e/**` | 新增（共 6 檔 + config） |
| 文件 | `docs/testing-guidelines.md`、`docs/ai-workflow.md`、`docs/changes/README.md`、`.ai/agents/tester.md`（含第 41 行改寫）、`.ai/skills/{auto-e2e-test,bug-fix,code-review-loop}/SKILL.md`、`.ai/skills/_references/change-lifecycle.md`、`.ai/commands/share/bug-fix.md`、`.ai/agents/typescript-reviewer.md` 第 107 行；逐檔要點見 sd.md 第 12 章 |
| 必須保留 | 引擎 `uncoveredDefenders`、`_types/gym.ts` 第 34／76 行、`graph-layout.ts`、`graph-halo-node.tsx` 的 `isUncovered`、`globals.css` 的 `--uncovered-amber` |

## 建議實作順序（詳見 sd.md 第 13 章）

1. 死碼移除並獨立驗證四項閘門（format:check、tsc、lint、build）。
2. 安裝 Playwright、script、gitignore、eslint、format 範圍。
3. config 與 support，再依序 E2E-01 → 02 → 03 → 04 聚焦實跑。
4. 故意失敗驗證 `test-results/` 證據與 `git status`，隨即還原。
5. 離線／封鎖外部圖驗證 E2E-01 仍綠。
6. 文件與 `.ai/` 更新，`pnpm sync:ai`，搜尋確認無殘留「Playwright 尚未設定」。
7. 最終閘門含 `pnpm test:e2e`。

## 高風險設計點（10 項，sd.md 14.2）

H-01 `charizard` 消失；H-02 E2E-04 CSS locator 依賴樣式類別；H-03 hydration 前點擊（`networkidle`，不得放寬斷言）；H-04 `use` 與 lint；H-05 `NODE_ENV` 被設為 `test`；H-06 `.next` 並行衝突（若發生勿改 `next.config.ts`）；H-07 Pixel 7 名稱依版本；H-08 候選 regex strict mode 多筆（不得 `.first()` 蒙混）；H-09 節點點擊被手勢吞掉（原始碼顯示無位移不會 capture）；H-10 雙 dialog 歧義。另有 2.1 的「`./support/xxx` 匯入是否符合『跨資料夾 `@/`』規範」的 reviewer 解讀風險。

## 風險或人工確認點

- 待澄清項目：0 項（C-01 已確認）。無阻擋項，可進 implement。
- 無 UI 切版，無設計稿依賴；仍請 implementer 不得新增或改動畫面樣式。
- SA 檔 `data-layer-sa.md` 是否也含 `UncoveredAlertStrip` 描述仍未驗證，歸檔時需再確認（沿用 SA 提醒）。
- `@playwright/test` 具體版號與 `Pixel 7` 名稱未在本階段驗證（SD 不安裝套件），交 implementer 實測並記錄。

## 給 tester 的提示

測試策略對應 sd.md 第 11 章；待人工驗收清單（含畫面不得顯示 `2x`/`4x`、僅 5 級中文標籤、虛線框、真機觸控、外部圖實載）見 11.4，需寫入 `test-output.md`。紅燈一律 `needs_human`，不得放寬斷言。
