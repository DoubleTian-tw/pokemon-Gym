---
stage: sa
agent: sa-writer
status: done
---

## 偵測模式

- upgrade。依據：`docs/features/data-layer/data-layer-sa.md` 存在（690 行，v1.1）。
- 輸出 `sa.md` 為完整全文 v1.2，保留 v1.0／v1.1 所有章節，變更處以 `[🆕 v1.2]` 標記。

## 修改／新增的 section

- 標頭、1.1（目的、包含、不包含）、1.2、1.3
- 2.3（取前 N 名、SD 提示）、**新增 2.5 情境五**
- 3.1、3.2（新增數量下拉、往左拖移、重置視角、恢復預設值等操作列）、3.3
- 4.1（新增「打手少於數量」「已拖離初始視角」兩狀態）、4.2、4.3
- **新增 5.4 流程圖**
- 6.1、6.2（偏好契約）、6.3、6.4、6.5、6.6
- 7.1（新增 6 條規則）、7.2
- 8（新增 Q1-Q6、已確認決議、SD 提示 10-14）、9、10（v1.2）
- 保留不動：2.1、2.2、2.4、5.1–5.3 主體（僅 5.1、5.2 加註）、7.3

## 給 sd-writer 的重點

- 最關鍵：2.5、7.1 新增規則、4.1、SD 提示 10-14。
- 現況程式碼依據：`matchup-engine.ts:140` `maxAttackers = 4`；`graph-layout.ts` `GRAPH_WIDTH=340`、`ATTACKER_X=56`、`DEFENDER_X=284`，高度以 `max(360, maxRows*82+44)`（需改為固定 6 隻）；`graph-geometry.ts` `computeColumnPositions` 僅單欄；`graph-viewport.ts` `INITIAL_VIEWPORT={0,0,1}`；`use-canvas-preferences.ts` key `...:v2`，解析逐欄驗證、損毀則整份回預設。
- `use-graph-viewport.ts`、`use-gym-workspace.ts` `resetView`、`canvas-options-dialog.tsx` 我僅以 grep 確認符號，未逐行讀，SD 須自行讀碼。
- UI 僅顯示 5 級中文標籤；e2e 不納入文字對齊驗證。

## 待澄清事項

- P0：0
- P1：Q1 遠欄連線穿過近欄節點之淡化細節；Q2 最後一欄不足整欄的精確格位規則（SA 未自行發明）
- P2：Q3 欄寬／間距數值；Q4 儲存寫入失敗時下拉是否仍生效（沿用現況）；Q5 重置視角是否重置 zoom（以現況 `resetView` 為準）；Q6 是否新增數量下拉 e2e（SA 建議補一條：選項、預設 12、重整保留；範圍由 SD 決定）

## SD 設計提示

1. 數量傳遞路徑（偏好 → workspace → `computeGymMatchups`）與常數單一來源。
2. 欄式交錯座標演算法、動態寬度、固定高度、與 `positionOverrides`、edge fan-out 相容。
3. 初始視角偏移計算與自動重置時機（數量變更、守衛增刪；同時清 `lockedNodeIds`）。
4. 偏好欄位名稱、key 是否升版、舊偏好相容。
5. 下拉元件選型與可近用性。
6. 144 條連線 SVG 效能。

## 風險

- 偏好若升版 key 會使舊使用者其他偏好遺失，需 SD 權衡。
- 文件為整份重寫，archive 前請 diff 確認 v1.0／v1.1 內容未被意外改動。
