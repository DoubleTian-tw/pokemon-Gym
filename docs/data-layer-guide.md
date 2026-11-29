# 資料層指南（零 DB 靜態同步架構）

> 受眾：AI（Claude Code）與專案開發者。本文件定義 **Pokémon Gym** 的正式資料層架構、離線同步流程與前端存取契約。
> **狀態：已定案（零 DB 靜態同步 / Zero-DB Static Sync）**
> 通用元件／型別規範 → [`code-style-guide.md`](code-style-guide.md)；目錄與 Server/Client 邊界 → [`development-guidelines.md`](development-guidelines.md)。

---

## 現階段決策

- **零 DB 靜態同步架構**：不拆分離式後端服務、不新增 `src/app/api/` Route Handlers、不啟用執行期資料庫（Firebase / Supabase）。
- **前端執行期零外部 API 阻塞**：首頁 `/` 與未來 `/pokedex` 直接讀取隨專案打包的精簡靜態圖鑑 `src/data/pokemon-roster.json`（gzip 壓縮 < 60KB）與離線同步的道館排行榜快照 `src/data/gym-meta.json`，僅圖片圖資由瀏覽器載入靜態 `spriteUrl`；執行期絕不請求 `db.pokemongohub.net`。
- **舊程式碼隔離備份**：既有 Firebase 設定與舊 API 仍隔離於 `src/legacy-backup/`（包含 `firebaseConfig.jsx`、`api/`、`data.js`），僅供歷史參考，**嚴禁於正式程式中讀取或啟用**。

---

## 上游資料來源與離線同步管線

### 1. 上游資料來源

1. **`pvpoke/pvpoke` Gamemaster JSON**（MIT 授權，免金鑰）：
   - URL：`https://raw.githubusercontent.com/pvpoke/pvpoke/master/src/data/gamemaster/pokemon.json`
   - 提供欄位：`speciesId`、`speciesName`、`dex`、`baseStats`（`atk`、`def`、`hp`）、`types`、`released`、`tags`。
2. **PokéAPI GraphQL v1beta2**（公開免金鑰）：
   - Endpoint：`https://graphql.pokeapi.co/v1beta2`
   - 查詢：`language_id = 4`（`zh-Hant` 繁體中文名稱）、`is_legendary`、`is_mythical`、`evolves_from_species_id` 與各形態 `pokemonsprites`（`official-artwork`、`home`；涵蓋基礎、地區、Mega、Primal、起源／靈獸與指定特殊強化型態）。
3. **Pokémon GO Hub Database**（離線抓取公開排行榜，免金鑰）：
   - 守衛榜：`https://db.pokemongohub.net/best/gym-defenders`（環境變數覆寫 `GO_HUB_DEFENDERS_URL`）
   - 打手榜：`https://db.pokemongohub.net/best/raid-attackers`（環境變數覆寫 `GO_HUB_ATTACKERS_URL`）
   - 產出：`src/data/gym-meta.json`（前 50 名合法守衛 `commonDefenderIds` 與前 100 名強勢打手 `popularAttackerIds`）。

### 2. 過濾、映射與排序規則（`scripts/sync-pokemon.mjs`）

- **執行指令**：`pnpm sync:pokemon`
- **收錄條件**：
  - 保留 `released === true` 之基礎型態（`normal`）與四大 Pokémon GO 地區型態（`alolan`／`galarian`／`hisuian`／`paldean`，含帕底亞肯泰羅三亞型 `tauros_combat`／`tauros_blaze`／`tauros_aqua`）。
  - 納入全部已實裝 `mega`（含 `mega_x` / `mega_y`）、`primal`（原始回歸）與 `SPECIAL_FORM_META` 收錄之戰鬥強化特殊型態（`special`，如起源、靈獸、闇黑／焰白酋雷姆、合體奈克洛茲瑪、劍／盾之王蒼響／藏瑪然特、覺悟凱路迪歐、解放胡帕等）。
  - 暗影（`shadow`）採精選上榜制：僅收錄進入 GO Hub 前 100 名打手榜且存在於 PvPoke `released: true` 的暗影打手（`id` 為 `<base_or_form>_shadow`）。
- **排除條件**：排除未上榜暗影複本、`duplicate`、`_xs`/`_xl`/`_apex`/`_armored`、裝扮／活動限定型態與未收錄之非地區型多戰鬥型態。
- **中文名稱與圖資降級**：
  - 地區型態依序加上繁中前綴（`阿羅拉`／`伽勒爾`／`洗翠`／`帕底亞`），並對應 PokéAPI slug（`-alola`／`-galar`／`-hisui`／`-paldea`）。
  - `mega` 命名為 `超級{原種繁中名}[X|Y]`；`primal` 命名為 `原始{原種繁中名}`；`special` 依 `SPECIAL_FORM_META` 對照；`shadow` 複用對應非暗影型態之 PokéAPI Pokemon 物件並加上 `暗影` 前綴。
  - 圖資 3 層降級：`official-artwork.front_default` → `home.front_default`（印出 warning）→ 原種 `dexId` `official-artwork`（印出 warning）。
- **Lv50 `maxCp` 公式**：`max(10, floor(((atk + 15) * sqrt(def + 15) * sqrt(hp + 15) * 0.84029999^2) / 10))`。
- **守衛資格推導（`canDefendGym`）**：`mega`、`primal`、`shadow`、`special` 一律為 `false`；其餘白名單 `GYM_DEFENDER_WHITELIST`（`meltan`、`melmetal`）恆為 `true`，並排除 PokéAPI `is_legendary` / `is_mythical` 以及 `pvpoke` `tags` 含 `"legendary"`、`"mythical"`、`"ultrabeast"` 之角色。
- **最終進化推導（`isFinalEvolution`）**：`mega`、`primal`、`shadow`、`special` 一律為 `true`；其餘以全體物種 `evolves_from_species_id` 反查前置進化物種集合（無進化單階角為 `true`），並針對僅限地區型態可再進化的固定 5 種一般型態（`farfetchd`、`mr_mime`、`corsola`、`linoone`、`qwilfish`，`form === "normal"`，不含 `yamask`）覆寫為 `true`（其地區型態保持 `false`）。
- **GO Hub 最小名次門檻與快照降級保護**：有效守衛須達 `30` 隻且有效打手須達 `60` 隻方寫入 `src/data/gym-meta.json`（上限為前 `50` 守衛與前 `100` 打手）；若 GO Hub 請求失敗、逾時或解析未達門檻，則自動印出警告並**完整保留既有 `src/data/gym-meta.json` 快照**（並沿用其中的 `*_shadow` ID 維持精選暗影收錄），僅於完全無既有快照時才以 `exit 1` 中止。
- **確定性排序與原子寫入**：依 `dexId` 升冪 → `FORM_ORDER`（`normal..paldean..special..mega..primal..shadow`）→ `id` 升冪排序，經 Schema 驗證通過（含 `canDefendGym` 與 `isFinalEvolution` 布林檢核）後先寫 `.tmp` 暫存檔再原子更名覆寫；寫入或更名過程以 `try...catch` 包覆並清理 `.tmp`，關鍵上游（`pvpoke`／PokéAPI）異常時以 `exit 1` 中止，**絕不覆寫既有可用靜態檔**。
- **格式檢查例外**：`src/data/pokemon-roster.json` 與 `src/data/gym-meta.json` 均已加入 `.prettierignore`，避免標準 2 空格 JSON 排版與 Prettier 衝突。

### 3. 每週自動化排程（`.github/workflows/sync-pokemon.yml`）

- 支援每週定時 `schedule` 與手動 `workflow_dispatch`。
- 僅在 `src/data/pokemon-roster.json` 或 `src/data/gym-meta.json` 產生實質差異且通過 `format:check`、`tsc --noEmit`、`lint` 與 `build` 後，自動 `git add` 兩者並建立或更新 PR 至 `main`（嚴守禁止直接 push `main` 規範）。

---

## 型別契約與存取邊界

### 1. 全站共用型別（`src/types/pokemon.ts`）

- `PokemonForm`：`"normal" | "alolan" | "galarian" | "hisuian" | "paldean" | "mega" | "primal" | "shadow" | "special"`
- `POKEMON_FORM_ORDER`：`Record<PokemonForm, number>`（同 `dexId` 型態排序權重）
- `PokemonCandidate`：`id`、`dexId`、`zhName`、`enName`、`form`、`types`、`spriteUrl`、`baseAttack`、`baseDefense`、`baseStamina`、`maxCp`、`canDefendGym`、`isFinalEvolution`
- `GymMetaData`：`commonDefenderIds`（Top 50 守衛）、`popularAttackerIds`（Top 100 打手）

### 2. 靜態圖鑑存取入口（`src/lib/pokemon-roster.ts`）

- `POKEMON_ROSTER: readonly PokemonCandidate[]`（完整圖鑑，供推薦打手池計算）
- `POKEMON_ROSTER_ID_SET: ReadonlySet<string>`（全圖鑑 ID O(1) 查詢）
- `POKEMON_ROSTER_BY_ID: ReadonlyMap<string, PokemonCandidate>`（供已選守衛縮圖列等 O(1) 查詢）
- `GYM_DEFENDABLE_ROSTER: readonly PokemonCandidate[]`（預過濾 `canDefendGym === true`，供守衛選角彈窗使用）
- `GYM_DEFENDABLE_ID_SET: ReadonlySet<string>`（供 URL `?d=` 參數與 `toggleDefender` O(1) 合法守衛驗證）
- `DEFAULT_SAMPLE_DEFENDER_IDS: readonly string[]`

### 3. 道館 Meta 榜單與戰力模組（`src/lib/gym-meta.ts`）

- **靜態匯入 `src/data/gym-meta.json`（不於執行期發送爬蟲請求）**：
  - `DefenderSortMode`：`"meta" | "dex"`
  - `COMMON_GYM_DEFENDER_IDS`（來自 GO Hub 前 50 名合法守衛，必含 `chansey`）與 `COMMON_DEFENDER_ID_SET` / `COMMON_DEFENDER_RANK_MAP`（決定選角彈窗 `常見優先` 置頂順位、`常見` 標籤與 `僅最終進化` 白名單）
  - `POPULAR_GYM_ATTACKER_IDS`（來自 GO Hub 前 100 名強勢打手）與 `POPULAR_ATTACKER_ID_SET` / `POPULAR_ATTACKER_RANK_MAP`（映射至 `0..99` 名次順位，用於推薦打手排名比較與舞台節點熱門星號徽章）
  - `ATTACKER_BLACKLIST_IDS`（含 `slaking`、`shedinja`）與 `ATTACKER_BLACKLIST_SET`（排除無普攻傷害或特殊機制陷阱角）
- **純計算函式**：
  - `getDefenderBulk`：`baseDefense * baseStamina`
  - `getAttackerPowerScore`：`effectiveAttack * (effectiveDefense * baseStamina) ** 0.25`；當 `pokemon.form === "shadow"` 時自動套用官方 `1.2x` 攻擊與 `5/6` 防禦倍率補正。
- **維護規範**：更新排行榜時請執行 `pnpm sync:pokemon` 自動同步 `src/data/pokemon-roster.json` 與 `src/data/gym-meta.json`，避免人工手動修改造成與圖鑑 `speciesId` 脫鉤。

### 4. Server / Client Bundle 邊界

- 靜態圖鑑 JSON 與靜態 Meta JSON 由 Client 端模組直接匯入 `@/lib/pokemon-roster` 與 `@/lib/gym-meta`，**不經由 Server Component `page.tsx` props 傳遞**，避免 Next.js RSC Flight Payload 重複序列化千筆資料。

---

## 執行期開發規範

1. **禁止導入執行期資料層套件**：本架構不須、亦禁止擅自安裝 `axios`、`@tanstack/react-query`、`zustand`、`zod` 等外部資料層／狀態管理套件。
2. **禁止新增後端 API 路由**：維持純靜態與 Client 計算模式，不新增 `src/app/api/` Route Handlers。
3. **禁止殘留假資料**：正式資料層已全面上線，不可再建立 `src/app/**/_mock/mock-roster.ts` 取代正式靜態圖鑑（UI 展示專用靜態 fixture 如 `ui-preview/_mock/` 除外）。
