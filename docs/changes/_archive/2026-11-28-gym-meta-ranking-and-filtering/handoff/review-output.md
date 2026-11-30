---
stage: review
agent: reviewer
status: done
duration_seconds: 150
review_iteration: 1
---

## Review 結果

**無發現問題，可進入下一階段**

### 🚨 嚴重錯誤（必修）

無。

### ⚠️ 違反規範

無。

### 💡 建議改善

1. `src/app/_types/gym.ts:27`、`77`：`RecommendedAttacker.isPopular` 與 `GraphNodeViewModel.isPopularAttacker` 的註解仍寫為「策展熱門打手」，後續維護時可同步調整為「GO Hub 前 100 名熱門打手」，與 `sd.md` 第 5.2 節語意一致（純註解文字，不影響功能與型別）。

### ✅ 通過項目

- **需求與資料契約一致性**：
  - `src/types/pokemon.ts`：完整擴充 `PokemonForm` 納入 `"mega" | "primal" | "shadow" | "special"`，新增並匯出 `POKEMON_FORM_ORDER` 與 `GymMetaData`，型別宣告（`interface` / `type`）符合 `docs/code-style-guide.md`。
  - `.prettierignore`：已納入 `src/data/gym-meta.json` 與 `src/data/pokemon-roster.json`，避免標準 2 空格 JSON 與 Prettier 排版衝突。
- **離線同步腳本與靜態產物驗證（`scripts/sync-pokemon.mjs`、`src/data/pokemon-roster.json`、`src/data/gym-meta.json`）**：
  - GO Hub 抓取與降級保護：`extractGoHubSlugs` 與 `mapGoHubSlugToSpeciesId` 正確映射基礎、地區、Mega（含 X/Y）、Primal、特殊型態與 Shadow；遇未釋出條目（如 `642-Therian_Shadow`）安全略過並印出 warning；低於門檻（守衛 `30`／打手 `60`）或請求失敗時保留既有 `src/data/gym-meta.json` 快照並延用既有 `*_shadow` ID 作為後備，且採 `.tmp` 原子寫入。
  - 型態擴充與欄位推導：`POKEAPI_QUERY` 已納入 `%-mega%`、`%-primal%`、`%-origin%`、`%-therian%` 與明確特殊型態 slug；`deriveCanDefendGym` 對 `mega` / `primal` / `shadow` / `special` 回傳 `false`、白名單保留 `meltan`/`melmetal`、排除傳說／幻獸／究極異獸；`deriveIsFinalEvolution` 對 `mega` / `primal` / `shadow` / `special` 回傳 `true`，`NORMAL_FORM_FINAL_OVERRIDES` 固定為 5 種（`farfetchd`、`mr_mime`、`corsola`、`linoone`、`qwilfish`，不含 `yamask`，實測 `yamask` 與 `yamask_galarian` 皆為 `false`）；`shadow` 型態直接複用非暗影 PokéAPI 物件與繁中名稱並加「暗影」前綴。
  - 靜態資料抽查：`src/data/pokemon-roster.json` 共 `1131` 筆（`normal` 954、`mega` 61、`primal` 2、`special` 18、`shadow` 39、`alolan` 18、`galarian` 19、`hisuian` 16、`paldean` 4），0 筆欄位缺漏、0 筆 `mega`/`primal`/`shadow`/`special` 混入 `canDefendGym: true`，體積 `488.40 KB` raw / `47.25 KB` gzip（`< 60 KB`）；`src/data/gym-meta.json` 含 `commonDefenderIds` `50` 筆（全數存在且 `canDefendGym === true`）與 `popularAttackerIds` `99` 筆（全數存在且去重無誤），體積 `2.92 KB` raw / `0.95 KB` gzip。
- **Meta 戰力補正與推薦演算法（`src/lib/gym-meta.ts`、`src/app/_lib/matchup-engine.ts`）**：
  - `src/lib/gym-meta.ts` 已改由 `@/data/gym-meta.json` 靜態匯入並匯出 `POPULAR_ATTACKER_RANK_MAP`（`0..98`）；`getAttackerPowerScore` 對 `form === "shadow"` 正確套用 `baseAttack * 1.2` 與 `baseDefense * (5 / 6)` 倍率。
  - `src/app/_lib/matchup-engine.ts` `computeGymMatchups` 實作 `coveredCount` → `score` → `popularAttackerRank`（顯式判斷 `a.popularAttackerRank !== b.popularAttackerRank` 避免 `Infinity - Infinity` 產出 `NaN`）→ `powerScore` → `maxCp` 排序；`filterPokemonRoster` 於 `sortMode === "dex"` 依 `dexId` → `POKEMON_FORM_ORDER` → `id` 穩定排序，空搜尋詞下 `onlyFinalEvolution` 保留 `isFinalEvolution || isCommonGymDefender`，有搜尋詞時放寬進化階級限制。
- **排程、文件、前端相容性與程式碼風格**：
  - `.github/workflows/sync-pokemon.yml` 與 `docs/data-layer-guide.md` 同步更新涵蓋 `src/data/gym-meta.json`、GO Hub 流程、新型態分類、5 種覆寫、`POPULAR_ATTACKER_RANK_MAP` 與暗影倍率規則。
  - `src/app/` 相關元件與 hook（`use-gym-workspace.ts`、`defender-picker-dialog.tsx`、`graph-halo-node.tsx`、`graph-layout.ts`）契約完全相容；經檢查全 `src/` 無 `../` 爬層匯入、無 `index.ts`/`index.tsx` barrel file，符合 4 段式 import、`export function` 與 React Compiler 規範。
- **靜態驗證與 Features 文件比對**：
  - Reviewer 本機實跑唯讀驗證：`pnpm format:check`、`pnpm exec tsc --noEmit`、`pnpm lint` 皆以退出碼 `0` 通過（0 errors / 0 warnings）；`impl-output.md` 亦完整記錄 `pnpm sync:pokemon`（含無效 `GO_HUB_DEFENDERS_URL` 降級保護實測）與 `pnpm build` 於 Node `v24.22.3` 通過。
  - Features 文件比對：`sa.md`（691 行 vs 既有 `data-layer-sa.md` 587 行）與 `sd.md`（809 行 vs 既有 `data-layer-sd.md` 605 行）無行數縮水、無關章節皆完整保留、對應變動與版本歷史（`v1.1` / `v1.3`）皆已正確更新。
