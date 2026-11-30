---
stage: review
agent: reviewer
status: done
duration_seconds: 300
review_iteration: 2
---

## Review 結果

### 🚨 嚴重錯誤（必修）
無。

### ⚠️ 違反規範
1. `e2e/*.spec.ts` 以 `./support/...` 匯入。`docs/code-style-guide.md` 第 127-128 行寫「只有同資料夾允許 `./`、跨資料夾一律 `@/`」，而 `support/` 是子資料夾。`tsconfig` 的 `@/*` 只對應 `src/`，e2e 沒有可用的 `@/` 別名。這是合理的例外，但規範文件沒有記載。建議在 `docs/code-style-guide.md` 補一句「`e2e/` 內允許 `./support/*`」，或在 `docs/testing-guidelines.md` 說明。不需改程式碼，也不阻斷流程。

### 💡 建議改善
1. E2E-01 只開無守衛首頁，不載入精靈圖。implementer 已自承外部圖錯誤只有在有守衛時才偵測得到，這個測試的偵測力因此偏弱。建議在 `test-output.md` 如實標註，或之後讓 E2E-01 改開 `/?d=charizard`。
2. E2E-03 的「節點按鈕數 > 守衛數」目前站得住。空狀態有 2 個按鈕，但前一行 `removeButtons` 已鎖定有 1 位守衛，所以空狀態不可能同時存在。error 狀態只有 1 個重試鈕，不會多過 1。loading 狀態沒有按鈕。「顯示全部」鈕只在選取節點後才出現。此測試不能區分「推薦打手有幾隻」，只能偵測「完全沒有打手」。這符合 SD 的定位。
3. E2E-04 的 `div.glass-tinted.pointer-events-none` 目前只命中 `graph-svg-layer.tsx:99` 的邊中點膠囊，因為 `graph-halo-node.tsx` 與舞台角標都是 `span`。這個選擇器依賴 class 與標籤，日後重構易失效，但已限定在舞台內、只斷言數量、沒有被其他流程援用，符合 SD 的例外。預設值是 `node-badge`，所以點開關才會切到 `edge-pill`，前置步驟沒有被預設狀態掩蓋。

### ✅ 通過項目
1. **死碼移除**：`src/` 只動兩處。一是刪除 `uncovered-alert-strip.tsx`（已確認無引用），二是移除 hook 回傳的 `uncoveredDefenders` 欄位（2 行刪除），沒有行為改變。引擎、`_types/gym.ts`、`graph-layout.ts`、`graph-halo-node.tsx`、`globals.css` 都沒有出現在 diff 裡。
2. **無文字對齊斷言**：e2e 所有斷言都是數量、可見性、URL query 與 console／pageerror 計數。name、aria-label 只用於定位，沒有比對畫面文字或數字倍率。
3. **沒有新增 `data-testid`，也沒有改產品功能。**
4. **`playwright.config.ts`**：
   - 埠 3100、`NODE_ENV=production`、`reuseExistingServer: false`、單一 worker、retries 0。
   - timeout 30 秒，webServer 300 秒。
   - trace 與 screenshot 只在失敗時保留，`outputDir` 是 `test-results`。
   - 沒有任何秘密。
5. **文件改寫**：
   - 殘留字串搜尋沒有「Playwright 尚未設定」。
   - `tester.md` 第 85 行明確寫了紅燈不得自行放行，且要標 `needs_human`。
   - `tester.md` 第 105 行明確禁止文字對齊斷言。
   - 第 42 行的「唯一允許的瀏覽器 runner 為 Playwright」與 SD 第 12 章一致。
6. **`.ai/` 與 `.claude/`、`.agents/` 一致**：`diff -rq` 只差 `commands/README.md`，這是 `sync-ai.mjs` 刻意排除的。`.claude/` 與 `.agents/` 已被 gitignore。
7. **`.gitignore` 與 eslint ignores** 都含 `test-results`、`playwright-report`。目前 `test-results/` 已被忽略，`playwright-report` 目錄尚未產生，所以 `check-ignore` 無法驗證，但規則已寫入。
8. **閘門**：我重跑了 `pnpm format:check`、`tsc --noEmit`、`lint`，全部通過。`build` 與 `test:e2e` 採信 `impl-output` 的實跑結果，我沒有重跑。
9. Implementer 沒有越界撰寫 `src/` 單元測試，也沒有放寬既有測試。

**結論**：無嚴重錯誤。上方 1 項違規屬文件補註，可由 orchestrator 決定是否在本輪處理。

---

## 第 2 輪複查（review_iteration: 2）

### 🚨 嚴重錯誤（必修）
無。

### ⚠️ 違反規範
無。第 1 輪的 ⚠️ 已解決：
- `docs/code-style-guide.md` 第 130 行新增「例外：`e2e/`」。
- `AGENTS.md` Import 規範同步補上例外。
- 兩處說法一致：e2e 內互相匯入用 `./`、`./support/`，且不得匯入 `src/`。
- 與既有規則不矛盾：`src/` 內仍維持「跨資料夾用 `@/`、禁止 `../`」，例外只限 `e2e/`，理由（`@/` 只對應 `src/`）也與 tsconfig 相符。
- 實際匯入核對：`e2e/` 內只有 `./support/*` 與 `./e2e-targets`，沒有 `../`，也沒有匯入 `src/`。

### 💡 建議改善
沿用第 1 輪，不重審。

### ✅ 通過項目
- 本輪修改範圍僅文件（`docs/code-style-guide.md`、`AGENTS.md`、`impl-output.md`），沒有新增 `src/` 變更。
- `pnpm format:check` 通過。

**無發現問題，可進入下一階段**
