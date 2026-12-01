---
stage: review
agent: reviewer
status: done
duration_seconds: 120
review_iteration: 1
---

## Review 結果

### 🚨 嚴重錯誤（必修）
無

### ⚠️ 違反規範
無

### 💡 建議改善
1. src/app/_lib/graph-layout.ts import 順序：`@/app/_lib/defender-query` 置於 `@/lib/pokemon-types` 之後，建議同組內按字母排序（不影響功能）。
2. counter-graph-stage.tsx 的 key 字串內嵌 defenders map，可抽成具名變數以利閱讀。
3. 待 tester/人工以 pnpm dev 驗證 N=24 欄距 120 重疊與 0.45 淡化觀感（impl 已列為高風險）。

### ✅ 通過項目
- 欄式座標（容量 6/5 交錯、slotStep、起始格 floor((c-m)/2)、x = DEFENDER_X-228-k*120、graphWidth）與 SD 3.3 一致。
- 初始視角：computeInitialViewport x=(340-width)/2；舞台 flex justify-center + 內容 shrink-0 取代 mx-auto，數學上使守衛側維持原位。
- resetView 觸發點：數量變更、守衛增刪（有實際變更才觸發）、清空、恢復預設；key 含數量與守衛 id 重新掛載。
- 偏好逐欄驗證：isAttackerCount 驗證，非法值退回預設 12；key 維持 v2。
- isFar 規則：isDimmed 0.09 優先 > isFar 且未高亮 0.45 > 1；遠欄為 index>=2，風險邊以 targetId 判定。
- e2e/attacker-count.spec.ts 無文字斷言，label 集中於 e2e-targets；UI 僅顯示數字，無 2x/4x。
- 命名 kebab-case、無 barrel、跨資料夾 @/ import、export function。
- Features 文件：sa.md 843 行（features 690）、sd.md 1031 行（features 809），無縮水；版本歷史已 append，無關 section 未被亂改。
- impl 回報 format/tsc/lint/build 通過；未越界撰寫單元測試（e2e 由 tester 跑）。

無發現問題，可進入下一階段
