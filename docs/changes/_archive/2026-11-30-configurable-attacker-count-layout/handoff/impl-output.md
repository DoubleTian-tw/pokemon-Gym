---
stage: implement
agent: implementer
status: done
branch: feat/configurable-attacker-count-layout
---

## 觸發情境
implement（首次實作）

## 檔案
新建：src/app/_lib/attacker-count.ts、e2e/attacker-count.spec.ts
修改：src/app/_types/gym.ts、_hooks/use-canvas-preferences.ts、use-gym-workspace.ts、use-graph-viewport.ts、_lib/matchup-engine.ts、graph-geometry.ts、graph-layout.ts、graph-viewport.ts、_components/graph-engine-svg.tsx、counter-graph-stage.tsx、canvas-options-dialog.tsx、graph-svg-layer.tsx、e2e/support/e2e-targets.ts

## 人工決議落實
- Q1：GraphEdgeViewModel.isFar（來源打手欄 index>=2）；opacity 規則 isDimmed 0.09 > isFar 且未高亮 0.45 > 1。
- Q2：最後一欄起始格 floor((c-m)/2)，不加特例。
- Q3：COLUMN_PITCH_X = 120。
- localStorage key 維持 v2；座標函式放在 graph-geometry.ts（computeGraphWidth、GRAPH_BASE_WIDTH 亦在此，非 graph-layout.ts）。
- 內容容器置中：舞台改 flex justify-center，內容容器 shrink-0，避免寬於舞台時 mx-auto 失效。
- 下拉為原生 select（16px 手機字級），樣式沿用 OptionRow 風格；UI 僅顯示數字。

## 驗證（皆通過）
- pnpm format:check：pass
- pnpm exec tsc --noEmit：pass
- pnpm lint：pass
- pnpm build：pass
- pnpm test:e2e：未執行（需瀏覽器環境），請 tester 跑 E2E-01～05。

## 高風險／待人工確認（pnpm dev）
- 375/548/932px 下初始視角是否為「第 1 欄＋守衛」置中（flex 置中 + translate 偏移）。
- N=24 時欄距 120 是否與名稱膠囊／oppositeBadges 重疊；0.45 遠欄淡化觀感。
- 舞台高度固定 536 的版面。
- 數量變更／增刪守衛／恢復預設／重置視角是否回初始視角。
- 無設計稿，下拉視覺為依既有樣式自行排版。
