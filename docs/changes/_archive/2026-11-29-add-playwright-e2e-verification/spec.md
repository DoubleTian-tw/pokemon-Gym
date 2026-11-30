# Change Spec: 2026-11-29-add-playwright-e2e-verification

## 目標模組

e2e-testing

## Mode

new

## 需求描述

導入 `@playwright/test`，建立可重跑的 E2E 驗證：以手機尺寸 Chromium，對 `pnpm build && pnpm start` 起的正式環境跑 4 條核心流程（Smoke、選守衛、推薦打手、相剋標籤）。同步更新 `.ai/` 下的 AI 流程文件與 `docs/` 測試指南，讓 pipeline 的 UI 驗證有可執行的依據，取代只列人工清單。

## 動機

技術債／開發流程改善：目前 UI 驗證只能靠人工手機瀏覽器操作，AI pipeline（run-change、bug-fix）無法自動確認 UI 沒壞。

## 驗收標準（Acceptance Criteria）

### 工具與指令

- [ ] `pnpm test:e2e` 在乾淨環境一次跑完，退出碼 0
- [ ] Playwright `webServer` 自動執行 `pnpm build && pnpm start`，不需先手動開伺服器
- [ ] 僅 Chromium、手機尺寸視窗；安裝步驟為 `pnpm exec playwright install chromium`
- [ ] 失敗時保留截圖與 trace 於 `test-results/`，且已加入 `.gitignore`
- [ ] 新增檔案通過 `pnpm format:check`、`pnpm exec tsc --noEmit`、`pnpm lint`、`pnpm build`

### 核心流程 spec（用 `getByRole` / `getByLabel`，不新增 `data-testid`）

- [ ] Smoke：首頁載入成功，沒有 console error
- [ ] 選守衛：開對話框、搜尋、選一隻，守衛列出現該守衛；可移除與清空
- [ ] 推薦打手：選守衛後，舞台內節點按鈕數量大於守衛數（攻擊方與守衛節點皆為 `<button aria-label>`，不以 label 文字區分）
- [ ] 相剋標籤：選守衛後，經「畫布顯示設定」關閉「頭像旁顯示剋制倍率」（切到連線膠囊模式）並點選舞台內一個守衛節點，相剋標籤膠囊有渲染（只驗證元素存在，不驗證文字內容；預設的節點標籤模式下不會出現膠囊）。該膠囊沒有 role／aria-label，此項為「不使用 `getByRole`／`getByLabel`」規則的唯一例外：允許範圍受限、不比對文字的 CSS locator
- [ ] 移除 legacy 的 `UncoveredAlertStrip`（從未掛載的死碼）後，原本的未覆蓋提示流程不再列入 E2E；節點上的未覆蓋虛線框屬樣式表現，不在 E2E 範圍
- [ ] 測試用固定指定的寶可夢（例如搜尋「噴火龍」），不取資料第一筆

### 驗證原則與閘門

- [ ] Playwright 流程一律不納入任何文字對齊驗證（文案、標籤文字、按鈕文字、數字倍率顯示等），此規則適用於本 change 與之後所有使用 Playwright 的流程（`run-change`、`bug-fix`、`auto-e2e-test`）；`aria-label` 與 role 僅用於定位元素，不作為斷言對象
- [ ] 文字相關規範（例如「畫面不得顯示 `2x`/`4x`、僅用 5 級中文標籤」）改由人工驗收，列於 `test-output.md` 的「待人工驗收」
- [ ] 測試名稱帶 `[E2E-xx]` 編號，與本 spec 的驗收標準一一對應
- [ ] tester 實跑 `pnpm test:e2e` 出現紅燈時，不得自行放行，也不得放寬斷言或刪除案例；須標記 `needs_human`，經人工確認後才繼續
- [ ] 人工確認通過後即可進 commit 階段，e2e 本身不另設硬性阻擋
- [ ] 手機真機觸控、視覺細節等 Playwright 無法涵蓋的項目，列於 `test-output.md` 的「待人工驗收」，不阻擋 commit
- [ ] 歸檔時將 e2e 覆蓋清單（編號與對應流程）併入 `docs/features/e2e-testing/`

### 文件與流程

- [ ] `docs/testing-guidelines.md` 與 `docs/ai-workflow.md` 移除「Playwright 尚未設定」，改寫成實際指令與流程
- [ ] `.ai/skills/auto-e2e-test/SKILL.md` 寫明 spec 目錄、命名與執行指令，並明列「不得產生文字斷言」
- [ ] `.ai/skills/bug-fix/SKILL.md` UI 類驗證改為實際跑 Playwright
- [ ] `.ai/agents/tester.md`、`.ai/skills/_references/change-lifecycle.md`、`.ai/skills/code-review-loop/SKILL.md`、`docs/changes/README.md` 納入 e2e 階段並對齊用語
- [ ] 只改 `.ai/`，再以 `pnpm sync:ai` 同步到 `.claude/`、`.agents/`

## 範圍（Scope）

### 包含

- 安裝 `@playwright/test`、`playwright.config.ts`、`test:e2e` 指令
- 5 條核心流程的 spec 與失敗證據保留
- 上述文件與 AI 流程更新
- 移除 legacy 死碼：`src/app/_components/uncovered-alert-strip.tsx`，以及 `use-gym-workspace.ts` 中無人使用的 `uncoveredDefenders` 回傳（僅清除死碼，不改變任何畫面行為；引擎的 `uncoveredDefenders` 與節點虛線框仍被 `graph-layout.ts`／`graph-halo-node.tsx` 使用，必須保留）

### 不包含（Out of Scope）

- CI（GitHub Actions）整合
- Vitest 或任何 Node 單元測試導入
- 任何文字對齊驗證（文案、標籤、倍率顯示）
- 視覺截圖比對、跨瀏覽器（Firefox、WebKit）
- 修改產品功能或新增 `data-testid`（上方列的 legacy 死碼移除為唯一例外，且不改變畫面行為）
- 重新掛載 `UncoveredAlertStrip` 或新增未覆蓋提示功能
- `/pokedex`、`/about`、`/ui-preview` 等其他路由的測試

## 連動模組

- `.ai/`（skills、agents）：文件更新，需跑 `pnpm sync:ai`
- `docs/`：testing-guidelines、ai-workflow、changes/README
- `package.json`、`.gitignore`、`eslint.config.mjs`、`tsconfig.json`：新增腳本與忽略規則，並確認 e2e 目錄納入檢查

## 非功能性需求

- 效能：因為要先 build，單次完整執行預期數分鐘，可接受
- 安全：不使用憑證；不存取外部服務（測試不依賴外部 CDN 圖）
- 相容性：Node 24.x、pnpm；不影響 `pnpm build` 與 `reactCompiler`

## 待澄清項目

- Vitest 落差：`bug-fix`、`refactor`、`tester`、`implementer` 都要求 Node Vitest，但 repo 沒裝，另開 change 處理
- 被指定的寶可夢必須長期存在於 roster（與 `sync:pokemon` 更新機制的相容性）
- spec 目錄放哪：根目錄 `e2e/`，或遵循 Route Co-location 放在 `src/app/` 下？（SA 階段決定）
- `format` 與 `format:check` 目前只涵蓋 `src` 與少數設定檔，e2e 目錄與 `playwright.config.ts` 要不要納入（SA 階段決定）
- 若後續 change 異動資料結構或 UI，e2e 流程需同步確認

## 參考資料

- 既有 SA／SD：無（`docs/features/e2e-testing/` 不存在，視為 new）
- 相關文件：`docs/testing-guidelines.md`、`docs/ai-workflow.md`、`docs/development-guidelines.md`
- 來源：`/discuss-spec` 4 輪討論（定位、邊界、驗收、非功能性）
