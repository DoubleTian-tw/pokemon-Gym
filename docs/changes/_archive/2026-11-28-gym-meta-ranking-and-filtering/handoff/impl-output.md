---
stage: implement
agent: implementer
status: done
duration_seconds: 320
files_touched:
  - src/types/pokemon.ts
  - .prettierignore
  - scripts/sync-pokemon.mjs
  - src/data/pokemon-roster.json
  - src/data/gym-meta.json
  - src/lib/gym-meta.ts
  - src/app/_lib/matchup-engine.ts
  - .github/workflows/sync-pokemon.yml
  - docs/data-layer-guide.md
  - docs/changes/2026-11-28-gym-meta-ranking-and-filtering/tasks.md
  - docs/changes/2026-11-28-gym-meta-ranking-and-filtering/handoff/impl-output.md
---

## 完成項目

- **分支狀態**：維持於既有分支 `feat/pokemon-go-static-data-layer` 完成 `sd.md` v1.3 實作（未執行 `git checkout dev`、`git commit` 或 `git push`）。
- **新建檔案（1 個）**：
  - `src/data/gym-meta.json`：離線同步自 Pokémon GO Hub Database（`/best/gym-defenders` 與 `/best/raid-attackers`）的靜態道館 Meta 快照，收錄 `commonDefenderIds` Top 50（全數滿足 `canDefendGym === true`）與 `popularAttackerIds` Top 99（含 `642-Therian_Shadow` 略過後之有效 releases，raw `2.92 KB` / gzip `0.95 KB`）。
- **修改檔案（8 個）**：
  - `src/types/pokemon.ts`：擴充 `PokemonForm` 納入 `"mega" | "primal" | "shadow" | "special"`，新增並匯出 `POKEMON_FORM_ORDER` 與 `GymMetaData` interface。
  - `.prettierignore`：新增忽略 `src/data/gym-meta.json`。
  - `scripts/sync-pokemon.mjs`：
    - 實作 GO Hub（`/best/gym-defenders`、`/best/raid-attackers`）HTML 解析、slug 轉 PvPoke `speciesId`、最低名次門檻檢核（守衛 `>= 30`、打手 `>= 60`）與既有 `src/data/gym-meta.json` 快照降級保護（失敗時印出警告並保留快照、同時延用既有 `*_shadow` ID 維持暗影收錄）。
    - 擴充 `POKEAPI_QUERY`（`%-mega%`、`%-primal%`、`%-origin%`、`%-therian%` 與明確特殊 slug）與型態解析，納入 `mega`（61 筆）、`primal`（2 筆）、`SPECIAL_FORM_META` `special`（18 筆）與 GO Hub Top 100 精選 `shadow`（39 筆，複用對應非暗影 PokéAPI 物件與繁中名稱）。
    - `deriveCanDefendGym` 對 `mega` / `primal` / `shadow` / `special` 回傳 `false`；`deriveIsFinalEvolution` 對 `mega` / `primal` / `shadow` / `special` 回傳 `true`，並維持固定 5 種 `NORMAL_FORM_FINAL_OVERRIDES`（`farfetchd`、`mr_mime`、`corsola`、`linoone`、`qwilfish`，不含 `yamask`）。
    - 原子寫入 `src/data/pokemon-roster.json`（共 `1131` 筆，圖片降級警告 `0` 筆，raw `488.40 KB` / gzip `47.25 KB`）與 `src/data/gym-meta.json`。
  - `src/data/pokemon-roster.json`：由 `pnpm sync:pokemon` 重新同步產出（含 Mega / Primal / Special / 精選 Shadow，可守衛 `928` 筆、最終進化 `664` 筆）。
  - `src/lib/gym-meta.ts`：移除硬編碼陣列改由 `@/data/gym-meta.json` 靜態匯入，新增匯出 `POPULAR_ATTACKER_RANK_MAP`，並更新 `getAttackerPowerScore` 針對 `pokemon.form === "shadow"` 套用官方 `baseAttack * 1.2` 與 `baseDefense * (5 / 6)` 倍率。
  - `src/app/_lib/matchup-engine.ts`：`computeGymMatchups` 將 tier 3 排序改為 `POPULAR_ATTACKER_RANK_MAP`（顯式判斷 `rankA !== rankB` 避免 `Infinity - Infinity` 產出 `NaN`）；`filterPokemonRoster` 於 `sortMode === "dex"` 補齊同 `dexId` 依 `POKEMON_FORM_ORDER` 與 `id` 排序。
  - `.github/workflows/sync-pokemon.yml`：diff 檢查、`git add` 與 PR body 同步涵蓋 `src/data/pokemon-roster.json` 與 `src/data/gym-meta.json`。
  - `docs/data-layer-guide.md`：更新上游資料來源（納入 GO Hub）、新型態分類、快照降級保護、5 種覆寫、`POPULAR_ATTACKER_RANK_MAP` 與暗影倍率規範。
- **相容性檢查（維持不變）**：核對 `use-gym-workspace.ts`、`defender-picker-dialog.tsx`、`graph-halo-node.tsx`、`graph-layout.ts` 與 `pokemon-roster.ts`，均與新 `PokemonForm`、`GymMetaData` 及 `gym-meta.ts` 契約完全相容且無缺 key 或型別錯誤。
- **驗證指令實跑結果**（Node `v24.22.3` 環境，全數 exit code `0`）：
  - `pnpm sync:pokemon`：通過（1131 筆、gzip `47.25 KB` `< 60KB`；GO Hub Top 50 守衛 / Top 99 打手、gzip `0.95 KB`；4 筆未實裝／無對應 slug 略過警告）
  - `GO_HUB_DEFENDERS_URL="http://127.0.0.1:9/invalid" pnpm sync:pokemon`：通過（印出 `[GO Hub 降級保護]` 警告並完整保留 `src/data/gym-meta.json` SHA-256 一致不覆寫）
  - `pnpm format` / `pnpm format:check`：通過（All matched files use Prettier code style!）
  - `pnpm exec tsc --noEmit`：通過
  - `pnpm lint`：通過（0 errors / 0 warnings）
  - `pnpm build`：通過（靜態預渲染 `/`, `/about`, `/pokedex`, `/ui-preview` 成功）

## 給下一棒的提示

### 高風險檢查區（給 `reviewer` 與 `tester`）

1. **`scripts/sync-pokemon.mjs` 型態擴充與 GO Hub 降級邊界**：
   - 驗證 `deriveCanDefendGym` 對 `mega` / `primal` / `shadow` / `special` 一律回傳 `false`，`meltan` / `melmetal` 維持 `true`。
   - 驗證 `deriveIsFinalEvolution` 對 `mega` / `primal` / `shadow` / `special` 回傳 `true`，`NORMAL_FORM_FINAL_OVERRIDES` 僅為 5 種（不含 `yamask`，`yamask` 與 `yamask_galarian` 均為 `false`）。
   - 驗證 GO Hub 映射略過未釋出條目（如 `642-Therian_Shadow`）不中斷同步，且異常 URL 時保留既有 `src/data/gym-meta.json` 快照。
   - 驗證 `shadow` 型態複用非暗影圖資（無大量降級警告）。
2. **`src/lib/gym-meta.ts` 與 `src/app/_lib/matchup-engine.ts`（供 `tester` 撰寫 Vitest）**：
   - `getAttackerPowerScore` 於 `form === "shadow"` 套用 `1.2x` 攻擊／`5/6` 防禦倍率，非暗影維持原值。
   - `computeGymMatchups` 同覆蓋數與分數下依 `POPULAR_ATTACKER_RANK_MAP`（`0..99` 升冪）決勝，Top 100 一律優於 100 名外（`Infinity`），同為 100 名外時正確退回 `powerScore`（無 `NaN` 破壞排序）。
   - `filterPokemonRoster` 於 `sortMode === "dex"` 在相同 `dexId` 下依 `POKEMON_FORM_ORDER` 確定性排序。

### 已知未處理的 Edge Case

- GO Hub `/best/raid-attackers` 前 100 名中的第 46 名 `642-Therian_Shadow` 因目前 PvPoke `released: true` 尚未實裝 `thundurus_therian_shadow`，同步腳本按設計印出 warning 並安全略過，故 `popularAttackerIds` 實際寫入 `99` 筆（高於最小門檻 `60` 筆）；待未來 PvPoke 釋出後重跑 `pnpm sync:pokemon` 即可自動納入。
- GO Hub `/best/gym-defenders` 第 56/60/67 名 `916-Female` / `982-Three-Segment_Form` / `982-Two-Segment_Form` / `593-Female` 屬性別／體節細分展示變體，不在前 50 名置頂範圍，同步時安全略過。

## 風險或人工確認點

- ⚠️ **待人工 `pnpm dev` 目視驗證項目（本階段僅執行靜態檢查、同步實測與 build，未啟動開發伺服器實機操作）**：
  1. 開啟 `/` 點擊新增守衛，確認預設 `常見優先` 前排為 GO Hub Top 50 常見守衛（含 `常見` 標籤、固定 `132px` 卡片無跳動），切換 `圖鑑編號` 時同圖鑑編號依型態順序（一般 → 地區）排列；搜尋「超夢」、「超級烈空坐」、「暗影」均不會出現。
  2. 針對 `blissey` 或弱超能力／弱龍守衛，確認推薦打手能出現 Mega／Primal／特殊型態（如 `kyurem_black`、`necrozma_dawn_wings`）與上榜暗影打手（如 `mewtwo_shadow`），長名稱無撐破卡片或節點膠囊，且前 100 名推薦打手左上角 `.glass-tinted` 星號徽章不與 `x/N` 覆蓋數重疊。

## 統計

- 讀取檔案：15 個（`.ai/agents/implementer.md`、`sa.md`、`sd.md`、`handoff/sd-output.md`、`tasks.md`、`handoff-format.md`、`development-guidelines.md`、`code-style-guide.md`、`data-layer-guide.md`、`src/types/pokemon.ts`、`.prettierignore`、`scripts/sync-pokemon.mjs`、`src/lib/gym-meta.ts`、`src/app/_lib/matchup-engine.ts`、`.github/workflows/sync-pokemon.yml`、`src/lib/pokemon-roster.ts`、`use-gym-workspace.ts`、`defender-picker-dialog.tsx`、`graph-halo-node.tsx`、`graph-layout.ts`）
- 修改／新建檔案：11 個（程式碼／資料／設定／文件 9 個 + `tasks.md` 與 `impl-output.md` 2 個）
