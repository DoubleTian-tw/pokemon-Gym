---
stage: test
agent: tester
status: done
test_iterations: 0
files_touched:
  - docs/changes/2026-11-29-add-playwright-e2e-verification/handoff/test-output.md
---

## 完成項目

- 未新增或修改任何測試檔。本 change 的測試產物就是 implementer 建立的 `e2e/` 4 個 spec 與 `e2e/support/`，tester 只抽檢、不改。
- 本專案 `package.json` 無 `test` script。本 change 不引入 Vitest，列為待另開 change。
- 既有 `*.test.ts`：本 change 沒有動，無放寬舊斷言問題。

## 完成閘門實跑（真實輸出）

| 指令 | 結果 |
| ---- | ---- |
| `pnpm format:check` | 退出碼 0，All matched files use Prettier code style |
| `pnpm exec tsc --noEmit` | 退出碼 0 |
| `pnpm lint` | 退出碼 0 |
| `pnpm build` | 退出碼 0 |
| `pnpm test:e2e` | 退出碼 0，4 passed（約 9.9 秒） |

E2E 案例：E2E-04 相剋標籤膠囊（1.8s）、E2E-02 選擇／移除／清空守衛（2.1s）、E2E-03 推薦打手節點（888ms）、E2E-01 首頁無 console error（882ms）。皆綠，無紅燈，不需 needs_human。

## 防作弊與規範抽檢

- 無文字對齊斷言：斷言僅有 `toHaveCount`、`toBeVisible`／`toBeHidden`、`toBeGreaterThan`、URL query 與 console／pageerror 計數。name／aria-label 只用於定位。
- 無 `data-testid`，無匯入 `src/`（只有 `./support/*`、`./e2e-targets`）。
- 無永遠為真或寬鬆斷言。E2E-01 以 `toHaveLength(0)` 斷言錯誤為 0；E2E-02 有前後對照（0 → 1 → 0、query 含／不含）。
- E2E-04 CSS locator（`div.glass-tinted.pointer-events-none`）限定在 `stage(page)` 內，只斷言數量、不比對文字。
- 未放寬斷言、未刪除 `[E2E-xx]` 案例；未改 `src/`、status.json、sa/sd/spec。

## 偵測力限制（如實標註，承接 review）

1. E2E-01 開的是無守衛首頁，不載入精靈圖，對外部圖片錯誤的偵測力偏弱（implementer 實測：取消攔截後仍綠；`/?d=charizard` 未攔截時 console error 為 6）。建議之後改開 `/?d=charizard`。
2. E2E-03 只能偵測「完全沒有打手」（節點按鈕數 > 守衛數），無法區分推薦打手實際有幾隻或排序正確性。符合 SD 定位。
3. E2E-04 selector 依賴 `glass-tinted` 與 `pointer-events-none` class 與 `div` 標籤，日後重構易失效。

## 工作區檢查

- `git status`：`test-results/` 與 `playwright-report/` 未被追蹤（`test-results` 已被 `git check-ignore` 確認忽略；`playwright-report` 目錄未產生，規則已寫入 `.gitignore`）。
- 待 commit 提示：`e2e/`、`playwright.config.ts` 為未追蹤新檔，需 `git add`；死碼刪除 `uncovered-alert-strip.tsx` 已 staged，其餘為 unstaged。

## 待人工驗收

- `pnpm dev` 開 `/?d=charizard`，目視確認死碼移除後畫面與先前一致（含未覆蓋守衛的虛線框）。
- 畫面不得顯示 `2x`/`4x` 或數字倍率，僅用 5 級中文標籤；確認標籤與按鈕文案。
- 手機真機觸控、拖曳平移／縮放手勢。
- 外部精靈圖在真實網路下的載入與 fallback（e2e 已 stub，未覆蓋）。
- 歸檔時修正 `docs/features/data-layer/data-layer-sd.md:653` 對 `UncoveredAlertStrip` 的描述。

## 給 commit 階段的提示

- 符合完成閘門：format:check、tsc、lint、build、test:e2e 皆實跑全綠。
- Vitest 單元測試待另開 change。

## 風險或人工確認點

- ⚠️ 上述 3 項偵測力限制為已知，非阻斷。
- ⚠️ `pnpm test:e2e` 每次完整 build，埠 3100 被占用會直接報錯。
