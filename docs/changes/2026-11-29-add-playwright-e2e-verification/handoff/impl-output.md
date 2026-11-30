---
stage: implement
agent: implementer
status: done
trigger: implement
files_touched:
  - src/app/_components/uncovered-alert-strip.tsx (刪除)
  - src/app/_hooks/use-gym-workspace.ts
  - package.json
  - pnpm-lock.yaml
  - .gitignore
  - eslint.config.mjs
  - playwright.config.ts (新增)
  - e2e/support/e2e-targets.ts (新增)
  - e2e/support/gym-page.ts (新增)
  - e2e/smoke.spec.ts (新增)
  - e2e/defender-selection.spec.ts (新增)
  - e2e/recommended-attackers.spec.ts (新增)
  - e2e/counter-label.spec.ts (新增)
  - docs/testing-guidelines.md
  - docs/ai-workflow.md
  - docs/changes/README.md
  - .ai/agents/tester.md
  - .ai/agents/typescript-reviewer.md
  - .ai/skills/auto-e2e-test/SKILL.md
  - .ai/skills/bug-fix/SKILL.md
  - .ai/skills/code-review-loop/SKILL.md
  - .ai/skills/_references/change-lifecycle.md
  - .ai/commands/share/bug-fix.md
---

## 完成項目

- 分支：`chore/playwright-e2e-verification`（沿用，未 commit / push）。
- **步驟 1 死碼移除（獨立驗證）**：搜尋確認 `UncoveredAlertStrip` / `uncovered-alert-strip` 僅該檔自身與 `docs/features/data-layer/data-layer-sd.md:653`（文件，歸檔階段處理）；`src/app/ui-preview/` 無引用。`uncoveredDefenders` 於 `use-gym-workspace.ts` 的回傳欄位無消費者。已刪除元件（以 `git rm`，已 staged 刪除，未 commit）並移除回傳欄位；引擎、`_types/gym.ts`、`graph-layout.ts`、`graph-halo-node.tsx`、`globals.css` 皆保留。此步驟單獨跑 format:check / tsc / lint / build 皆退出碼 0。
- **步驟 2 導入 Playwright**：實際安裝 `@playwright/test` **1.65.1**（package.json 為 `^1.65.1`），於 Node v24.22.3 正常執行；Chromium headless shell 159.0.8154.6 已安裝。`devices["Pixel 7"]` 存在（Chromium、viewport 412x839），無需替換（H-07 未觸發）。新增 `test:e2e`，`format` / `format:check` 範圍加入 `e2e playwright.config.ts`，`.gitignore` 與 eslint ignores 加 `test-results`、`playwright-report`。未加 postinstall。
- **步驟 3**：4 個 spec 與 `e2e/support/` 兩個 helper，皆依 SD 3.2、3.3、3.4、11.2。無 fixture、無 data-testid、不匯入 `src/`、無文字斷言。膠囊 CSS locator 僅用於 E2E-04 且限舞台內。
- **步驟 4**：實跑、故意失敗取證、離線驗證（見下）。
- **步驟 5**：依 SD 第 12 章更新文件；只改 `.ai/` 後執行 `pnpm sync:ai`。`.claude/`、`.agents/` 為 gitignore 產物。搜尋確認 docs/.ai 無殘留「Playwright 尚未設定」字樣。

## 閘門實跑結果（最終，皆於全部變更完成後）

| 指令 | 結果 |
| ---- | ---- |
| `pnpm format:check` | 退出碼 0 |
| `pnpm exec tsc --noEmit` | 退出碼 0 |
| `pnpm lint` | 退出碼 0 |
| `pnpm build` | 退出碼 0 |
| `pnpm test:e2e` | 退出碼 0，4 passed（E2E-01～04，約 10-16 秒，含 build） |

## 取證與驗證

- **故意失敗取證**：將 `preloadedDefenderIds` 暫改為不存在 id 後跑 `pnpm test:e2e`：E2E-03、E2E-04 紅燈（退出碼 1），`test-results/` 內產生 `test-failed-1.png`、`trace.zip`、`error-context.md`；`git status` 不顯示 `test-results/`。已還原為 `["charizard"]`，之後全綠重跑確認，工作區無殘留。
- **離線驗證 Q-004**：以 Chromium `--host-resolver-rules` 使 `raw.githubusercontent.com` 無法解析，E2E-01 綠燈。**重要觀察**：E2E-01 開的是無守衛首頁，本身不載入任何精靈圖，故此項本身無法證明攔截有效（取消攔截後亦為綠，已實測）。補充探測（臨時 spec，已刪除）：以 `/?d=charizard` + 同樣封鎖，**未攔截時 console error 為 6，攔截後為 0**，證實攔截機制有效且 console 不被過濾。屬 SD 未預見的細節，建議 reviewer 知悉：E2E-01 對外部圖錯誤的偵測力僅限空狀態。

## 與 SD 的偏差

- `playwright.config.ts` 的 `webServer.stdout` 設為 `"ignore"`（SD 2.4 描述為預設忽略 stdout、保留 stderr，一致）。
- `e2e-targets.ts` 的 `labels` 以 `satisfies E2eLabels` 約束；其餘值同 SD。
- E2E-01 另加 `pageerror` 斷言（SD 11.2 步驟 2 已列蒐集，此處一併斷言為 0）。
- 其餘無偏差。無 `.next` 衝突、候選 regex strict mode 衝突或節點點擊被手勢吞掉的狀況。

## 高風險區（給 reviewer / tester）

- E2E-04 CSS locator 依賴 `glass-tinted`、`pointer-events-none` 類別（H-02）。
- `e2e/` 內以 `./support/...` 匯入，是對「跨資料夾 `@/`」規範的解讀（SD 2.1），請 reviewer 確認。
- 每次 `pnpm test:e2e` 會完整 `pnpm build`，3100 埠被占用會直接報錯。
- `git rm` 已使死碼刪除為 staged 狀態，其餘為 unstaged，commit 階段請留意。

## 待人工驗收

- `pnpm dev` 以 `/?d=charizard` 目視確認死碼移除後畫面與先前一致（未覆蓋守衛的虛線框等）。
- 畫面不得顯示 `2x`/`4x` 或數字倍率，僅 5 級中文標籤；標籤文案與色點、守衛名稱與按鈕文字。
- 手機真機觸控、拖曳平移／縮放手勢、外部精靈圖真實載入與 fallback。
- 本 change 無畫面樣式變更，不需 `impeccable detect`。
- 歸檔時需修正 `docs/features/data-layer/data-layer-sd.md:653` 的 `UncoveredAlertStrip` 描述。

## review-fix 第 1 輪

修復 review-output.md 的 ⚠️ 必修項：`e2e/*.spec.ts` 以 `./support/...` 匯入，與 Import 規範未記載例外不符。

- `docs/code-style-guide.md`：Import 路徑規則新增例外條目（`e2e/` 不在 `src/`，`@/` 不涵蓋；e2e 內用 `./`、`./support/`，不得匯入 `src/`）。
- `AGENTS.md`：Import 規範一行同步補上同一例外（該行確實重述同規範）。
- 未改程式碼與 tsconfig；`development-guidelines.md` 無重述，未動。
- 💡 建議項 E2E-01 / E2E-03 / E2E-04 依指示本輪略過，交由 tester 在 test-output.md 如實標註。

驗證：僅改 Markdown，未動 TS 程式碼，tsc / lint / build 略過；`pnpm format:check` 結果見下。
