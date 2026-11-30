---
stage: sa
agent: sa-writer
status: done
duration_seconds: 900
files_touched:
  - docs/changes/2026-11-29-add-playwright-e2e-verification/sa.md
  - docs/changes/2026-11-29-add-playwright-e2e-verification/handoff/sa-output.md
---

## 完成項目

- 偵測模式：**new**（`docs/features/e2e-testing/` 不存在）。sa.md 為 v1.1（已依用戶決定修訂 v1.0）。
- 已定案決定：
  1. e2e 目錄：根目錄 `e2e/` + 根目錄 `playwright.config.ts`（Route Co-location 只規範路由專用檔，E2E 跨路由；放 `src/app/` 會進路由樹與打包範圍）。歸檔時補寫規範。
  2. 檢查範圍：`format`/`format:check` 納入 `e2e`、`playwright.config.ts`；eslint 納入並 ignore `test-results/**`、`playwright-report/**`；`tsconfig.json` 的 `**/*.ts` 已涵蓋，不需改。
  3. 指定寶可夢：固定 id `charizard`（噴火龍）；消失則紅燈 → `needs_human`。
  4. E2E-05 取消（用戶決定），核心流程為 4 條：E2E-01 Smoke、E2E-02 選守衛、E2E-03 推薦打手（舞台內節點按鈕數 > 守衛數）、E2E-04 相剋標籤。編號 E2E-05 不重用。
  5. Vitest 落差僅記錄為另開 change。
  6. E2E-04 膠囊允許範圍受限（限舞台 section 內）、不比對文字的 CSS locator，為唯一例外，明文於 sa.md 7.1 規則 7。
- **[v1.2]** C-01 用戶選 A：E2E-04 需前置步驟，因膠囊只在 `edgeDetailMode === "edge-pill"` 且有節點被聚焦時渲染（`graph-geometry.ts:53-54`），預設為 `node-badge`（`use-canvas-preferences.ts:11`）。流程：開「畫布顯示設定」→ 關閉「頭像旁顯示剋制倍率」開關 → Escape → 點舞台內最後一個節點按鈕（DOM 順序攻擊方在前、守衛在後）→ 斷言膠囊數 ≥1（不比對文字）。已更新 sa.md 5.1、3.1，新增 5.3，版本歷史加 v1.2；CSS locator 例外限定不變，前置步驟元素一律 getByRole／getByLabel。SD 注意：「最後一個節點」依賴 DOM 順序，後續異動節點渲染順序時需同步確認。
- 新增 sa.md 7.5「legacy 死碼移除」：刪除 `src/app/_components/uncovered-alert-strip.tsx`、移除 `use-gym-workspace.ts` 約 159–160 行無人使用的 `uncoveredDefenders` 回傳；不改畫面行為、不重新掛載。必須保留：`matchup-engine.ts` 的 `uncoveredDefenders`、`_types/gym.ts` 的 `uncoveredDefenders`（第 34 行）與 `isUncovered`（第 76 行）、`graph-layout.ts`、`graph-halo-node.tsx` 的 `isUncovered`、`globals.css` 的 `--uncovered-amber`。
- 文件更新清單（sa.md 7.4）含 spec 全部項目，並特別指出 `.ai/agents/tester.md` 第 41 行「嚴禁引入…瀏覽器 runner」須改寫（保留禁 jsdom／Testing Library，改為要求 Playwright 為唯一瀏覽器 runner；連帶改 description、Step 1/3/4、第 71、99 行）。補充盤點 `.ai/commands/share/bug-fix.md`、`.ai/agents/typescript-reviewer.md`；歸檔時 `docs/features/data-layer/data-layer-sd.md:653` 需修正「顯示 `UncoveredAlertStrip`」的描述。

## 給下一棒的提示

- 對 SD 影響最大：sa.md 3.1、5.1、7.1（規則 7）、7.2、7.4、7.5。
- SD 需決定：`playwright.config.ts`（webServer、手機 viewport、單一 Chromium project、trace／screenshot、reporter）、`e2e/` 檔案切分（kebab-case、禁 barrel、不匯入 `src/`）、固定寶可夢集中定義、外部 CDN 精靈圖處理（Q-004）、`.gitignore` 是否含 `playwright-report/`、format 腳本範圍、死碼移除與 Playwright 導入的實作順序。
- 預先載入守衛可用 `/?d=charizard`；正式環境 `?state=` 失效，不可用。
- 斷言邊界：只可斷言存在／可見／數量、URL query、console error 數、退出碼；aria-label 僅定位。
- 移除死碼前請全 repo 再搜尋確認無引用（含 `ui-preview`）。

## 風險或人工確認點

- ⚠️ Q-004（P1）：Smoke 的「無 console error」與外部 CDN 精靈圖（`raw.githubusercontent.com`）衝突，SA 已決定測試不得因外部圖片紅燈，具體做法交 SD。
- ⚠️ Q-005（P2）：手機視窗尺寸交 SD。
- ⚠️ 未詳讀 `docs/features/data-layer/data-layer-sa.md` 全文；以搜尋確認 SD 第 653 行有描述，SA 檔歸檔時需再確認有無相同描述。
- 無需用戶決定的阻擋項（Q-001～Q-003 已確認）。

## 統計

- 修改 sa.md（v1.0 → v1.1）與本 handoff；未動 status.json、src/、其他文件。
