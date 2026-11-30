---
stage: sa
agent: sa-writer
status: done
duration_seconds: 180
files_touched:
  - docs/changes/2026-11-28-gym-meta-ranking-and-filtering/sa.md
  - docs/changes/2026-11-28-gym-meta-ranking-and-filtering/tasks.md
  - docs/changes/2026-11-28-gym-meta-ranking-and-filtering/handoff/sa-output.md
---

## 完成項目

- 偵測既有模組級文件 `docs/features/data-layer/data-layer-sa.md`（587 行）實際存在，依規範強制採 **upgrade 模式**，保留全部 v1.0 章節結構並以 `**[🆕 v1.1]**` 標註本次更新，產出完整升級版 SA 文件 `docs/changes/2026-11-28-gym-meta-ranking-and-filtering/sa.md`（691 行）。
- 依最新 `spec.md` 與現行程式碼對齊，移除先前版本遺留矛盾（移除 `yamask` 錯誤歸類，確定一般型態分支進化覆寫為 `farfetchd`、`mr_mime`、`corsola`、`linoone`、`qwilfish` 共 5 種；由人工寫死陣列改為 GO Hub Top 50 守衛／Top 100 打手離線同步至 `src/data/gym-meta.json`；補齊 Mega／Primal／特殊強力型態／上榜精選 Shadow 收錄、暗影 `1.2x` 攻擊／`5/6` 防禦倍率補正與打手名次順位優先規則）。
- 涵蓋與更新章節清單（共 10 章）：
  - 第 1 章（功能與頁面範圍）：更新 1.1、1.2、1.3（GO Hub 離線同步 `gym-meta.json`、新型態擴充、Top 50／Top 100 規則與 `?d=` 過濾）。
  - 第 2 章（使用情境）：更新 2.1、2.2、2.3、2.4（URL `?d=` 過濾、彈窗前 50 名置頂＋`僅最終進化`、推薦打手排名順位與暗影補正、離線同步與快照降級）。
  - 第 3 章（UI 組成與操作）：更新 3.1、3.2、3.3（`.glass-tinted` 星號徽章、前 50 名 `常見` 標籤、排序切換與開關行為）。
  - 第 4 章（畫面狀態與回應）：更新 4.1、4.2（維持 4.3 原文不動）。
  - 第 5 章（使用者流程圖）：更新 5.1、5.2、5.3。
  - 第 6 章（資料互動與生命週期）：更新 6.1、6.2、6.3、6.4、6.5、6.6（新增 `src/data/gym-meta.json` 契約與降級保留）。
  - 第 7 章（業務規則與權限）：更新 7.1、7.2（維持 7.3 僅文字對齊合法可守衛詞彙）。
  - 第 8 章（待澄清事項）：更新已確認決議（移除舊數字與 `yamask` 矛盾）與 9 項 SD 設計提示。
  - 第 9 章（非功能性需求）：更新效能（合理靜態 bundle 規模）、新增「穩定性與降級」類別與多檔可維護性要求。
  - 第 10 章（版本歷史）：保留 v1.0 紀錄並新增 v1.1 變更摘要。
- 更新 `docs/changes/2026-11-28-gym-meta-ranking-and-filtering/tasks.md` SA 階段勾選項目。

## 給下一棒的提示

- **對 SD 影響最大的 SA 章節**：
  1. **第 2.4 節與第 6.1／6.2／7.1 節（離線同步與型態／榜單擴充）**：`scripts/sync-pokemon.mjs` 目前僅實作基礎＋四大地區型態與 `canDefendGym` / `isFinalEvolution`（5 種覆寫已對齊），**尚未實作** GO Hub（`/best/gym-defenders` Top 50、`/best/raid-attackers` Top 100）抓取、`src/data/gym-meta.json` 產出與既有快照降級保護，也**尚未擴充** `PokemonForm`（`src/types/pokemon.ts`）與 Mega／Primal／特殊型態／上榜精選 Shadow 解析。
  2. **第 2.3 節與第 7.1 節（推薦打手排序與暗影戰力補正）**：現行 `src/lib/gym-meta.ts` 仍為硬編碼陣列且 `getAttackerPowerScore` 未套用暗影 `1.2x` 攻擊／`5/6` 防禦倍率；現行 `src/app/_lib/matchup-engine.ts` 仍以布林 `Number(b.isPopular) - Number(a.isPopular)` 排序且 `sortMode === "dex"` 僅比較 `a.dexId - b.dexId`。SD 須設計改讀 `src/data/gym-meta.json`、匯出 `COMMON_DEFENDER_RANK_MAP`（Top 50）與 `POPULAR_ATTACKER_RANK_MAP`（Top 100）、升級排序為 `coveredCount` → `score` → `popularAttackerRank`（index `0..99` 升冪，優於 100 名外）→ `powerScore`（含暗影補正）→ `maxCp`，並為同 `dexId` 補齊依 `FORM_ORDER` 排序。
  3. **第 9 章（穩定性與 CI 同步）**：需檢視 `.prettierignore`（納入 `gym-meta.json`）與 `.github/workflows/sync-pokemon.yml`（diff 檢查與 `git add` 同時涵蓋 `src/data/pokemon-roster.json` 與 `src/data/gym-meta.json`），並更新 `docs/data-layer-guide.md`。
- **已完成對接之既有實作（SD 須確認契約相容不破壞）**：
  - `src/app/_hooks/use-gym-workspace.ts` 已透過 `GYM_DEFENDABLE_ID_SET` 過濾 `?d=` 與 `toggleDefender`，並持有 `sortMode` 與 `onlyFinalEvolution` 狀態（關閉彈窗僅清空 `searchQuery`）。
  - `src/app/_components/defender-picker-dialog.tsx` 與 `src/app/_hooks/use-virtual-grid.ts` 已實作固定高 `132px` 虛擬網格、`resetKey` 重置與左上角 `常見` 標籤。
  - `src/app/_components/graph-halo-node.tsx` 已實作攻擊方左上角 `.glass-tinted` 星號徽章。
- **SD 設計提示（9 項）**：已全數整理於 `sa.md` 第 8 章，請逐一規劃技術方案。

## 待澄清事項

- **目前待確認項目：0 項**（所有產品規則與介面行為均已於最新 `spec.md`、`docs/domain/pokemon-go-mechanics.md` 與現行程式碼釐清，無 P0/P1/P2 阻擋項）。

## 風險或人工確認點

- ⚠️ **GO Hub 頁面結構解析穩定性**：`db.pokemongohub.net` 為外部網頁，SD 階段須實作嚴謹的解析與 ID 對齊映射（例如 Mega／Primal／Shadow／多型態與 `pvpoke` `speciesId` 轉換），並設定明確的名次不足降級門檻，確保解析失敗時完整保留 repo 既有 `src/data/gym-meta.json`。
- ⚠️ **新型態繁中命名與專屬 Sprite 覆蓋率**：Mega（含 X/Y 雙型態）、Primal、闇黑／焰白酋雷姆、合體奈克洛茲瑪、劍／盾之王蒼響／藏瑪然特、靈獸型態與 Shadow 打手的 `zhName` 與 PokéAPI Sprite slug 差異較大，SD 階段須明確定義對照表與降級檢查，避免出現英文殘留或無圖警告暴增。
- ⚠️ **擴充後靜態檔案體積**：納入 Mega／Primal／特殊型態與前 100 名 Shadow 後，`pokemon-roster.json` 筆數將增加，SD 與實作階段須實測並確認 gzip 體積維持合理靜態 bundle 規模。

## 統計

- 讀取檔案：16 個（`spec.md`、`status.json`、`tasks.md`、`sa-documentation-style-guide.md`、`development-guidelines.md`、`data-layer-guide.md`、`pokemon-go-mechanics.md`、`docs/features/data-layer/data-layer-sa.md`、先前 `sa.md`、以及 `src/` 與 `scripts/` 相關檔案）
- 產出／更新：`sa.md`（691 行）、`handoff/sa-output.md`、`tasks.md`
