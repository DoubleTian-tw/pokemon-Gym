---
stage: sd
agent: sd-writer
status: done
duration_seconds: 210
files_touched:
  - docs/changes/2026-11-28-gym-meta-ranking-and-filtering/sd.md
  - docs/changes/2026-11-28-gym-meta-ranking-and-filtering/tasks.md
  - docs/changes/2026-11-28-gym-meta-ranking-and-filtering/handoff/sd-output.md
---

## 完成項目

- 確認既有模組級文件 `docs/features/data-layer/data-layer-sd.md`（605 行）實際存在，依規範採 **upgrade 模式**，完整保留 v1.2 全部 13 章節架構與非本次變更內容，並於受影響章節標註 `**[🆕 v1.3]**`，產出完整升級版 SD 文件 `docs/changes/2026-11-28-gym-meta-ranking-and-filtering/sd.md`。
- 依最新 `spec.md`、`sa.md`、`handoff/sa-output.md` 與現行程式碼／實測上游（PvPoke、`PokéAPI GraphQL v1beta2`、`db.pokemongohub.net`）完成技術細化：
  - 移除舊草稿之 6 種 `NORMAL_FORM_FINAL_OVERRIDES` 錯誤（確認為固定 5 種：`farfetchd`、`mr_mime`、`corsola`、`linoone`、`qwilfish`，排除 `yamask`）與人工硬編碼陣列設計。
  - 設計 `PokemonForm` 擴充（納入 `"mega" | "primal" | "shadow" | "special"`）、`POKEMON_FORM_ORDER` 與 `GymMetaData` 契約（`src/types/pokemon.ts`）。
  - 設計 GO Hub（`/best/gym-defenders` Top 50、`/best/raid-attackers` Top 100）離線抓取、slug 映射、`src/data/gym-meta.json` 原子寫入與既有快照降級保護（`scripts/sync-pokemon.mjs`），並整合 Mega／Primal／特殊強力型態／上榜精選 Shadow 收錄與繁中命名／Sprite 對齊（Shadow 複用非暗影圖資與名稱）。
  - 設計 `src/lib/gym-meta.ts` 改由 `@/data/gym-meta.json` 讀取、匯出 `POPULAR_ATTACKER_RANK_MAP`（0..99）並為 `getAttackerPowerScore` 套用暗影 `1.2x` 攻擊／`5/6` 防禦倍率。
  - 設計 `src/app/_lib/matchup-engine.ts` 升級 `computeGymMatchups` 排序為 `coveredCount` → `score` → `popularAttackerRank`（GO Hub 前 100 名順位）→ `powerScore` → `maxCp`，並為 `filterPokemonRoster` `sortMode === "dex"` 補齊同 `dexId` 型態次序。
  - 納入 `.prettierignore`、`.github/workflows/sync-pokemon.yml` 與 `docs/data-layer-guide.md` 同步更新，並確認與既有已完成之 `use-gym-workspace.ts`、`defender-picker-dialog.tsx`、`graph-halo-node.tsx` UI 契約相容。
- 更新 `docs/changes/2026-11-28-gym-meta-ranking-and-filtering/tasks.md` SD 階段勾選項目。

## 給下一棒的提示

### Implementer 檔案拆分與改動清單

本次變更不涉及新頁面切版，UI 互動（`use-gym-workspace.ts`、`defender-picker-dialog.tsx`、`graph-halo-node.tsx`）已在先前記錄中實作到位；Implementer 聚焦於資料層與計算引擎升級：

1. **修改 `src/types/pokemon.ts`**：擴充 `PokemonForm` 納入 `"mega" | "primal" | "shadow" | "special"`，新增 `POKEMON_FORM_ORDER` 與 `GymMetaData`。
2. **修改 `.prettierignore`**：新增忽略 `src/data/gym-meta.json`。
3. **修改 `scripts/sync-pokemon.mjs`（核心）**：
   - 新增 GO Hub（`/best/gym-defenders`、`/best/raid-attackers`）HTML 解析、slug 轉 PvPoke `speciesId`、最小名次門檻檢核（守衛 >= 30、打手 >= 60）與既有 `src/data/gym-meta.json` 快照降級保護。
   - 擴充 `POKEAPI_QUERY` 與新型態解析（`mega`、`primal`、`special`、`goHubTopShadowIds` 精選 `shadow`）、`SPECIAL_FORM_META` 繁中名／PokéAPI slug 對照、`shadow` 複用對應非暗影 Sprite、`deriveCanDefendGym`（Mega／Primal／Shadow／Special 強制 `false`）與 `deriveIsFinalEvolution`（Mega／Primal／Shadow／Special 強制 `true`，維持 5 種 `NORMAL_FORM_FINAL_OVERRIDES`）。
   - 重新產出 `src/data/pokemon-roster.json` 與新增 `src/data/gym-meta.json`。
4. **修改 `src/lib/gym-meta.ts`**：移除硬編碼陣列改由 `@/data/gym-meta.json` 靜態匯入，匯出 `POPULAR_ATTACKER_RANK_MAP`，並更新 `getAttackerPowerScore` 針對 `pokemon.form === "shadow"` 套用 `baseAttack * 1.2` 與 `baseDefense * (5 / 6)`。
5. **修改 `src/app/_lib/matchup-engine.ts`**：
   - `computeGymMatchups` 以 `POPULAR_ATTACKER_RANK_MAP`（預設 `Infinity`）取代布林 `isPopular` 排序（顯式比較 `rankA !== rankB` 避免 `Infinity - Infinity` 產出 `NaN`）。
   - `filterPokemonRoster` `sortMode === "dex"` 補齊 `POKEMON_FORM_ORDER[a.form] - POKEMON_FORM_ORDER[b.form] || a.id.localeCompare(b.id, "en")`。
6. **修改 `.github/workflows/sync-pokemon.yml` 與 `docs/data-layer-guide.md`**：workflow diff 與 `git add` 同時納入 `src/data/pokemon-roster.json` 與 `src/data/gym-meta.json`；同步更新文件。

### 與既有程式碼的落差／衝突點

- 現行 `src/lib/gym-meta.ts` 仍為硬編碼 30 守衛／58 打手陣列且 `getAttackerPowerScore` 尚未納入暗影倍率，須全數改由 `src/data/gym-meta.json` 驅動。
- 現行 `src/app/_lib/matchup-engine.ts` 仍使用 `Number(b.isPopular) - Number(a.isPopular)` 排序且 `sortMode === "dex"` 未顯式對同 `dexId` 排型態順序。
- 現行 `scripts/sync-pokemon.mjs` 尚排除所有 `mega`、`primal`、`shadow` 且尚未抓 GO Hub；`POKEAPI_QUERY` 亦尚未涵蓋 `%-mega%`、`%-primal%`、`%-origin%`、`%-therian%` 與 `necrozma-dawn`／`necrozma-dusk`／`zacian-crowned`／`zamazenta-crowned`／`kyurem-black`／`kyurem-white` 等。
- 既有 `src/app/_hooks/use-gym-workspace.ts`、`src/app/_components/defender-picker-dialog.tsx`、`src/app/_components/graph-halo-node.tsx`、`src/app/_lib/graph-layout.ts` 與 `src/lib/pokemon-roster.ts` 契約已完整對齊，**無衝突，實作時維持既有 UI 契約即可**。

### 建議實作順序

`src/types/pokemon.ts` + `.prettierignore` → `scripts/sync-pokemon.mjs` 並執行 `pnpm sync:pokemon` 產出雙 JSON → `src/lib/gym-meta.ts` → `src/app/_lib/matchup-engine.ts` → `.github/workflows/sync-pokemon.yml` + `docs/data-layer-guide.md` → 全量驗證（`pnpm sync:pokemon`、`pnpm format:check`、`pnpm exec tsc --noEmit`、`pnpm lint`、`pnpm build`）＋首頁實測。

### Upgrade 模式章節異動明細

- **修改／擴充章節**：文件頭部、第 1 節（1.1、1.2）、第 2 節（2.1 互動入口表）、第 3 節（3.1、3.3、3.4）、第 4 節（4.1、4.2）、第 5 節（5.1、5.2、5.3）、第 6 節（6.2）、第 8 節（8.2）、第 9 節、第 10 節（10.1、10.2、10.5）、第 11 節（11.1、11.2）、第 12 節（12.1、12.2、12.3）、第 13 節（新增 `v1.3`）。
- **保留不動章節**：第 7 節（除詞彙與現況一致外，規則結構完整保留）、第 8.1 / 8.3 節、第 10.3 / 10.4 節，以及全部既有 v1.2 架構與 `useVirtualGrid` / `type-chart` / SVG 漸層規範。

### 測試策略與驗收對應

- 適用：已列於 `sd.md` 第 11 節，包含 `pnpm sync:pokemon`、`pnpm format:check`、`pnpm exec tsc --noEmit`、`pnpm lint`、`pnpm build` 與 7 項業務規則驗證（含 GO Hub 離線降級模擬、5 種覆寫確認、Mega／Primal／特殊／精選 Shadow 檢查、Top 100 排名與暗影戰力補正驗證）。

## 風險或人工確認點

- ⚠️ **GO Hub 頁面與 PvPoke 實裝落差（如 `642-Therian_Shadow`）**：實測 GO Hub `/best/raid-attackers` 前 100 名時，第 46 名為 `642-Therian_Shadow`（對應假想 `thundurus_therian_shadow`），但目前 PvPoke `released: true` 僅有 `thundurus_incarnate_shadow` 與 `thundurus_therian`。實作 `scripts/sync-pokemon.mjs` 時須安全略過未在 PvPoke 釋出的映射條目並印出 warning，不可因此中止同步或破壞排名對齊。
- ⚠️ **PokéAPI 與 PvPoke 特殊型態 slug 差異**：實測 PokéAPI 使用 `necrozma-dawn`、`necrozma-dusk`、`zacian-crowned`、`zamazenta-crowned`（而非 `necrozma-dawn-wings`、`zacian-crowned-sword`），且 PokéAPI 無 `-shadow` 獨立條目；務必依 `sd.md` 第 4.1 節 `SPECIAL_FORM_META` 對照表實作並於 Shadow 型態複用對應非暗影 Sprite。
- ⚠️ **Shadow 繁中命名與長名稱截斷**：確認 `pokemon-roster.json` 擴充後 `gzip` 體積維持輕量（目標 < 60KB 或合理範圍內並於 script 印出實際值），且確認 Mega／Primal／特殊／暗影名稱在 `DefenderPickerDialog`（固定高 `132px`）與 `GraphHaloNode`（`48×48px`）無跑版。
- ⚠️ **GO Hub 降級測試**：實作完成後建議以錯誤 `GO_HUB_DEFENDERS_URL` 測試一次離線／失效降級，驗證 repo 既有 `src/data/gym-meta.json` 完整保留不受覆寫。
- **高風險設計點數量**：9 項（詳見 `sd.md` 第 12.2 節）；**待澄清項目**：0 項。

## 統計

- 讀取檔案：22 個（`.ai/agents/sd-writer.md`、`spec.md`、`sa.md`、`handoff/sa-output.md`、`status.json`、`tasks.md`、`sd-documentation-style-guide.md`、`data-layer-guide.md`、`style-guide.md`、`development-guidelines.md`、`code-style-guide.md`、`docs/features/data-layer/data-layer-sd.md`、先前 `sd.md`、`handoff-format.md` 與相關 `scripts/`、`src/`、`.github/`、`.prettierignore`、`package.json` 檔案，並以唯讀指令核對即時 GO Hub / PvPoke / PokéAPI 資料結構）
- 產出／更新：`sd.md`、`handoff/sd-output.md`、`tasks.md`
