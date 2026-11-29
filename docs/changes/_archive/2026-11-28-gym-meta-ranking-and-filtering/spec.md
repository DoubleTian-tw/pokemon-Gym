# Change Spec: 2026-11-28-gym-meta-ranking-and-filtering

## 目標模組
`data-layer`

## Mode
`upgrade`

## 需求描述
升級 Pokémon Gym 靜態資料層、離線同步腳本、守衛選角視窗與推薦打手引擎：
1. 在 `scripts/sync-pokemon.mjs` 離線同步階段自動推導「可守衛道館（`canDefendGym`）」與「最終進化（`isFinalEvolution`）」欄位，並從權威來源 Pokémon GO Hub Database（`db.pokemongohub.net`）自動抓取最新**前 50 名道館守衛**與**前 100 名進攻打手**名單，產出靜態 `src/data/gym-meta.json`（含既有快照降級保護），取代人工寫死清單。
2. 擴充 `src/data/pokemon-roster.json` 收錄範圍以對齊權威排行榜：正式納入 **Mega（超級進化）**、**Primal（原始回歸）**、**榜上特殊強力型態**（如闇黑／焰白酋雷姆、合體奈克洛茲瑪、劍／盾之王蒼響／藏瑪然特、靈獸型態等），以及**進入 GO Hub 前 100 名的暗影（Shadow）打手**，並為暗影打手於戰力指標套用官方 `1.2x` 攻擊／`5/6` 防禦倍率，Mega／Primal／Shadow 一律設為 `canDefendGym: false`。
3. 守衛選角視窗維持排除不可守衛神獸、支援「常見優先（前 50 名置頂＋Bulk 降冪）⇄ 圖鑑編號」排序切換、`僅最終進化` 開關（含搜尋例外與同頁記憶）、`常見` 視覺標籤及零掉幀虛擬網格渲染。
4. 推薦打手演算法升級為：`coveredCount`（覆蓋守衛數）→ `score`（相剋倍率分數）→ **GO Hub 前 100 名來源排名順位（1..100）** → `powerScore`（攻防平衡綜合戰力，100 名外決勝）→ `maxCp`，並於前 100 名熱門打手節點顯示星號徽章。

## 動機
UX 改善、領域精準度與長期資料可維護性升級：
1. 人工寫死在程式碼內的常見守衛／打手清單會隨版本更迭過時，新釋出的神獸、Mega 或高強度暗影寶可夢無法自動進入推薦或取得合理順位。
2. GO Hub 綜合打手榜第 55–100 名涵蓋各屬性頂尖 Mega、暗影與單屬王者（如超級大針蜂、暗影雷公、暗影象牙豬等），擴大至前 100 名並直接對齊來源順位（納入真實招式 DPS 表現），能大幅提升全屬性剋星推薦的實戰準確度；超過 100 名則回歸 `powerScore` → `maxCp` 排序。
3. 維持選角視窗排除不可放道館之神獸／Mega／Primal／暗影重複卡片，並透過 `常見優先`＋`Bulk` 排序讓玩家在道館前快速完成選角。

## 驗收標準（Acceptance Criteria）
- [ ] **權威排行榜自動同步**：執行 `pnpm sync:pokemon` 時，腳本自動向 `https://db.pokemongohub.net/best/gym-defenders` 與 `https://db.pokemongohub.net/best/raid-attackers` 擷取最新排行，產出 `src/data/gym-meta.json`：
  - `commonDefenderIds`：依來源名次收錄前 50 名合法守衛（皆滿足 `canDefendGym === true`）。
  - `popularAttackerIds`：依來源名次收錄前 100 名強勢打手（含基礎、地區、Mega、Primal、Shadow 與特殊型態）。
  - 具備離線／異常保護機制：外部請求失敗時保留 repo 既有 `src/data/gym-meta.json` 不致空值覆蓋。
- [ ] **資料層型態擴充（Mega / Primal / 特殊型態 / 精選 Shadow）**：
  - 執行 `pnpm sync:pokemon` 後，`pokemon-roster.json` 正式收錄 PvPoke 的 Mega／Primal 與榜上特殊強化型態（含正確屬性、三圍、中文名稱、專屬 Sprite 圖與 `isFinalEvolution: true`），且 Mega／Primal／Battle-fused 傳說皆為 `canDefendGym: false`。
  - **Shadow 收錄採用精選上榜制**：僅收錄打進 GO Hub 前 100 名打手榜的暗影寶可夢（`id` 為 `<base_or_form>_shadow`），`canDefendGym: false`（不重複污染守衛選角清單）、`isFinalEvolution: true`。
- [ ] **同步腳本基礎欄位與分支進化規則**：每筆 `PokemonCandidate` 皆含 `canDefendGym: boolean`（排除傳說／幻獸／究極異獸，白名單保留 `meltan`、`melmetal`；Mega／Primal／Shadow 為 `false`）與 `isFinalEvolution: boolean`（依 PokéAPI `evolves_from_species_id` 推導，單階角為 `true`；一般型態分支進化覆寫固定為 `farfetchd`、`mr_mime`、`corsola`、`linoone`、`qwilfish` 共 5 種）。
- [ ] **守衛選角神獸過濾與前 50 名置頂排序**：開啟守衛選擇彈窗時，僅顯示 `canDefendGym === true` 的寶可夢；彈窗提供 `常見優先`（預設）⇄ `圖鑑編號` 切換；`常見優先` 模式下，來自 `gym-meta.json` 的前 50 名常見守衛依權威順位固定置頂，其餘可守衛角色依 `Bulk = baseDefense × baseStamina` 由高到低排序；`圖鑑編號` 模式依 `dexId` 升冪排序（同 `dexId` 按型態順序）。
- [ ] **未進化角篩選、搜尋例外與狀態記憶**：彈窗提供 `僅最終進化` 開關（預設開啟），無搜尋詞時僅顯示 `isFinalEvolution === true` 與 `commonDefenderIds` 白名單（如吉利蛋）；輸入搜尋詞時暫時解除進化階級限制以搜尋初階怪（開關視覺保持不變）；關閉彈窗後保留同頁停留期間的排序與進化開關狀態，僅清空 `searchQuery`。
- [ ] **推薦打手排行順位與戰力計算升級**：
  - 自動排除 `isFinalEvolution === false` 與 `ATTACKER_BLACKLIST_SET`（如 `slaking`、`shedinja`）。
  - 排序順位為：`coveredCount`（降冪）→ `score`（降冪）→ **`popularAttackerRank`（GO Hub 前 100 名內依來源名次 index 0..99 升冪優先，前 100 名優於 100 名外）** → `powerScore`（降冪，暗影套用 `baseAttack * 1.2` 與 `baseDefense * (5 / 6)` 計算 `baseAttack * (baseDefense * baseStamina)^0.25`）→ `maxCp`（降冪）。
- [ ] **視覺小標籤與虛擬滾動流暢度**：
  - 選角彈窗中位於前 50 名常見守衛的卡片顯示左上角精簡 `常見` 標籤（不影響固定高 `132px` 虛擬滾動佈局）；虛擬網格捲動無白屏殘影。
  - 推薦圖譜打手節點若屬前 100 名熱門打手，於左上角顯示精簡 `.glass-tinted` 星號徽章。
- [ ] **URL 邊界處理**：造訪 `/?d=mewtwo,blissey` 或包含 Mega／Shadow ID 時自動過濾不可守衛角色，僅還原合法守衛；造訪 `/?d=pikachu,blissey` 正常還原。
- [ ] **既有品質與建置驗證**：`pnpm sync:pokemon`、`pnpm format:check`、`pnpm exec tsc --noEmit`、`pnpm lint`、`pnpm build` 皆通過，`pokemon-roster.json` gzip 體積維持合理靜態 bundle 規模。

## 範圍（Scope）
### 包含
- `scripts/sync-pokemon.mjs`：整合 PokéAPI／PvPoke 與 `db.pokemongohub.net`（`/best/gym-defenders` Top 50、`/best/raid-attackers` Top 100）離線同步流程；擴充 Mega、Primal、特殊型態與上榜暗影（Shadow）型態解析、中文命名、Sprite 對齊與靜態 JSON 寫出。
- `src/types/pokemon.ts`、`src/data/pokemon-roster.json`、`src/data/gym-meta.json`（新增）、`src/lib/pokemon-roster.ts`：擴充 `PokemonForm` 與圖鑑資料契約，將 Meta 名單改由 `gym-meta.json` 提供。
- `src/lib/gym-meta.ts`：改為讀取 `src/data/gym-meta.json` 並匯出 `COMMON_DEFENDER_RANK_MAP`（Top 50）、`POPULAR_ATTACKER_RANK_MAP`（Top 100）、`ATTACKER_BLACKLIST_SET`、`getDefenderBulk` 與支援暗影倍率補正的 `getAttackerPowerScore`。
- `src/app/_lib/matchup-engine.ts` 與相關前端型別／圖表元件：打手推薦採用「`coveredCount` → `score` → `GO Hub Top 100 名次` → `powerScore` → `maxCp`」排序，處理 Mega／Primal／Shadow／特殊型態展示與星號徽章。
- `src/app/_components/defender-picker-dialog.tsx`、`src/app/_hooks/use-gym-workspace.ts`、`src/app/_hooks/use-virtual-grid.ts`：對接前 50 名常見守衛排序與流暢虛擬網格。
- 更新 `docs/data-layer-guide.md` 記錄新型態分類、GO Hub 權威榜單同步命令與 `src/data/gym-meta.json` 維護流程。

### 不包含（Out of Scope）
- 導入完整寶可夢個別招式池（Fast / Charged Move Pool）與瀏覽器端即時戰鬥模擬
- 收錄全部 1,000+ 隻未上榜的暗影寶可夢複本
- 在 Next.js 執行期對 `db.pokemongohub.net` 或外部網站發送即時請求（所有權威名單僅在離線 `sync:pokemon` 階段同步）
- 使用者自訂常用名單、收藏隊伍或跨工作階段（`localStorage`／後端）持久化設定
- `/pokedex` 獨立圖鑑頁面實作

## 連動模組
- `data-layer`（主模組）：離線同步腳本、靜態資料檔案（`pokemon-roster.json`、`gym-meta.json`）、資料型別與查詢模組。
- 首頁 `/` 道館對戰工作區（`src/app/_components/`、`src/app/_hooks/`、`src/app/_lib/`、`src/app/_types/`）：守衛挑選彈窗 UI、URL 守衛驗證、相剋推薦引擎與打手星號徽章。

## 非功能性需求
- **效能**：所有排行與圖鑑資料皆為建置期靜態匯入（Zero Runtime Fetch）；`defender-picker-dialog.tsx` 維持固定高 `132px` 同步捲動虛擬網格，切換排序、搜尋與開關無掉幀。
- **穩定性與降級**：`scripts/sync-pokemon.mjs` 在外部網站暫時無法連線或結構微調導致解析不到足夠名次時，自動保留既有 `src/data/gym-meta.json` 快照，確保離線或 CI 建置不中斷。
- **安全**：維持零 DB、零執行期外部 API、零新增 `src/app/api/` Route Handlers；不讀取任何機密檔案。
- **相容性**：相容 iOS Safari、Android Chrome 與桌面瀏覽器；既有合法分享網址 `/?d=...` 向下相容。

## 參考資料
- 既有 SA：`docs/features/data-layer/data-layer-sa.md`
- 既有 SD：`docs/features/data-layer/data-layer-sd.md`
- 相關模組：首頁 `/` 道館對戰工作區（`src/app/_components/`、`src/app/_hooks/`、`src/app/_lib/`）
- 權威外部來源（離線同步用）：
  - `https://db.pokemongohub.net/best/gym-defenders`
  - `https://db.pokemongohub.net/best/raid-attackers`
