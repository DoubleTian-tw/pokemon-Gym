---
stage: sd
agent: sd-writer
status: done
---

## 偵測模式

- upgrade。依據：`docs/features/data-layer/data-layer-sd.md` 存在（809 行，v1.3）。
- `sd.md` 為完整全文 v1.4（1031 行 ≥ 809），第 1～13 章全數保留，變更處以 `[🆕 v1.4]` 標記。

## 修改／新增的 section

- 標頭、1.1、1.2（新增第 8～11 點）
- 2.1（互動入口新增 3 列、檔案說明）
- 3.1 檔案樹、3.2（下拉選型）、3.3（修改 `useGymWorkspace`、`computeGymMatchups`、`graph-layout`；新增 `attacker-count.ts`、`useCanvasPreferences`、`CanvasOptionsDialog`、欄式座標、初始視角四塊）、3.4
- 4（4.1 不變；4.2 新增資料流）、5.2（`CanvasPreferences`）、6.1／6.2、7、8.1、9、10（新增 6、7）、11（新增 e2e 與驗收列）、12.1（第 6 項）、12.2（新增 10～17）、12.3、13（v1.4）
- 保留不動：離線同步全部內容（4.1、8.2）、`DefenderPickerDialog`、`useVirtualGrid`、`gym-meta.ts` 責任明細

## 對 SA 的讀碼補充／發現

1. **`resetView` 現況**：僅清 `lockedNodeIds` 並 `resetVersion+1`，`CounterGraphStage` 以 `key={resetVersion}` remount `GraphEngineSvg`；`GraphEngineSvg` 收到 `resetVersion` prop 但未使用。結果：重置視角會同時重置 zoom 與拖移節點座標（SA Q5 已據此決議）。
2. **內容容器置中陷阱**：現況內容用 `mx-auto`，寬度超過舞台（最大 820px）時 margin auto 退化為 0，會讓初始視角公式失效。這是本次最大實作風險（12.2 第 10 點）。
3. SA 描述與現況程式碼無衝突；SA 「重置視角縮放」待澄清已由讀碼解決。

## 設計決策摘要

- 偏好欄位 `attackerCount: 6|12|18|24`，**localStorage key 維持 `v2` 不升版**（逐欄驗證，缺欄自然退回 12，不丟失其他偏好）。
- 常數單一來源：`src/app/_lib/attacker-count.ts`。
- `computeGymMatchups(…, maxAttackers = DEFAULT_ATTACKER_COUNT)`，workspace 明確傳 `preferences.attackerCount`；排序規則不動。
- 自動回初始視角：沿用 `resetView()`；於「數量變更、守衛清單變動、清空守衛、恢復預設值」呼叫；另在 `GraphEngineSvg` 加複合 key（`resetVersion|attackerCount|defenderIds`）涵蓋瀏覽器上一頁與跨分頁 storage 事件。
- 初始視角：`x = (340 - graphWidth)/2`，與舞台寬度無關。
- 欄式座標（SD 提案）：6 格網格 `y=58+i*84.4`、5 容量欄用中點；最後一欄 `m<c` 取連續 m 格、起點 `floor((c-m)/2)`；單欄整欄置中；高度固定 536；寬度 `340+(欄數-1)*120`。
- 下拉用原生 `<select>`（專案無 Select 原語）。

## 拆分建議（檔案）

新建：`src/app/_lib/attacker-count.ts`、`e2e/attacker-count.spec.ts`
修改：`src/app/_types/gym.ts`、`src/app/_hooks/use-canvas-preferences.ts`、`src/app/_hooks/use-gym-workspace.ts`、`src/app/_hooks/use-graph-viewport.ts`、`src/app/_lib/matchup-engine.ts`、`src/app/_lib/graph-geometry.ts`、`src/app/_lib/graph-layout.ts`、`src/app/_lib/graph-viewport.ts`、`src/app/_components/graph-engine-svg.tsx`、`src/app/_components/counter-graph-stage.tsx`、`src/app/_components/canvas-options-dialog.tsx`、`e2e/support/e2e-targets.ts`
不需修改：`gym-workspace.tsx`、`graph-svg-layer.tsx`、`graph-halo-node.tsx`、同步腳本與資料檔

## 建議實作順序

見 `sd.md` 12.1 第 6 項（常數 → 偏好 → 引擎與 workspace → 座標 → 視角 → 下拉 → e2e → 全量驗證）。

## 高風險設計點（共 8 項新增，sd.md 12.2 第 10～17）

1. 內容容器寬於舞台時置中失效（最高風險）
2. 自動重置依賴 remount，防漏觸發／過度觸發
3. 偏好欄位與 key 不可升版
4. 欄距 120 與名稱膠囊／oppositeBadges 重疊
5. 舞台高度固定 536 的版面影響
6. 144（最壞約 288）條 SVG 路徑效能，不得虛擬化
7. 最後一欄格位規則為提案（`c=5,m=1` 邊界落正中心）
8. 原生 select 視覺與主題

> ⚠️ **給 Implementer：本次切版（畫布多欄）無設計稿，請嚴格依 `sd.md` 3.3 規則實作，絕對禁止腦補排版或額外視覺元素；樣式細節依 `docs/style-guide.md` 與同檔既有元件。**

## 待澄清事項（3 項，皆非阻擋）

- Q1（P1）遠欄連線淡化：SD 預設不新增淡化，實測過亂再議
- Q2（P1）最後一欄精確格位：SD 提案規則，**需人工確認**，特別是 `c=5,m=1` 落正中心邊界
- Q3（P2）欄距數值：提案 120，實測可調

已於 SD 決議：Q4 沿用現況（寫入失敗不生效、不報錯）、Q5 重置視角同時重置縮放與拖移座標、Q6 新增 `E2E-05`。

## 測試策略

- 專案無單元測試框架，純函式靠 tsc + 目視驗收。
- 新增 `E2E-05`：下拉選項值 6/12/18/24、預設 12、`selectOption("6")` 後 reload 保留；節點數量比較為可選。e2e-targets 新增 `attackerCountSelect: "打手數量"` 僅作定位；不納入任何標籤文字對齊驗證。
- 既有 E2E-01～04 須全通過（E2E-04 的 `nodeButtons.last()` 為守衛節點，在初始視角內）。
- 必跑：`pnpm format:check`、`pnpm exec tsc --noEmit`、`pnpm lint`、`pnpm build`、`pnpm test:e2e`。
- 手動驗收：375／548／932px 寬、N=6/12/18/24、少於 N、上一頁、舊偏好相容，見 `sd.md` 11.2。

## 與既有架構／SA 的衝突點

- 無阻擋性衝突。SA 規則「最後一欄不置於正中央」與交錯規則在 `c=5,m=1` 邊界有張力，已列 Q2。
- `archive` 前請 diff：`sd.md` 對 v1.3 內容僅新增 `[🆕 v1.4]` 段落，並更動兩處既有字句（`computeGymMatchups` 簽名預設值 `4` → `DEFAULT_ATTACKER_COUNT`、6.2 ready 列「最多 4 隻」→ N 隻）。
