# Pokémon Gym 資料層與 Pokémon GO 相剋規則系統設計文件（SD）

> **版本：** v1.4
> **更新日期：** 2026-11-30
> **文件類型：** 前端功能 SD 文件
> **Change ID：** `2026-11-30-configurable-attacker-count-layout`（前版：`2026-11-28-gym-meta-ranking-and-filtering`；初版：`2026-11-28-pokemon-go-static-data-layer`）
> **對應 SA：** `sa.md` v1.2（SD 版號 v1.4 對應既有 SD v1.3 之下一版；SA 與 SD 版號不必一致）
> **目標模組：** `data-layer`（連動首頁 `/` 道館對戰分析工作區）

---

## 📋 目錄

- [1. 前端架構概述](#1-前端架構概述)
- [2. Route、Page 與 Layout 設計](#2-routepage-與-layout-設計)
- [3. Component 與 Server/Client 邊界設計](#3-component-與-serverclient-邊界設計)
- [4. 資料流與 API 串接設計](#4-資料流與-api-串接設計)
- [5. TypeScript 型別與資料模型](#5-typescript-型別與資料模型)
- [6. 狀態管理與畫面狀態設計](#6-狀態管理與畫面狀態設計)
- [7. 表單、驗證與使用者輸入處理](#7-表單驗證與使用者輸入處理)
- [8. 錯誤處理、權限呈現與復原機制](#8-錯誤處理權限呈現與復原機制)
- [9. 第三方服務、即時連線或外部跳轉整合](#9-第三方服務即時連線或外部跳轉整合)
- [10. 效能、可及性、響應式與使用體驗考量](#10-效能可及性響應式與使用體驗考量)
- [11. 測試策略與驗收對應（選用）](#11-測試策略與驗收對應選用)
- [12. 實作順序與高風險設計點](#12-實作順序與高風險設計點)
- [13. 版本歷史](#13-版本歷史)

---

## 1. 前端架構概述

### 1.1 功能目標與頁面範圍

本設計將 Pokémon Gym v1 的資料層定案為**「零 DB 靜態同步」架構**，並同步升級道館對戰相剋引擎與畫面標籤顯示：

- **離線同步與靜態圖鑑**：透過 Node.js CLI 腳本（`pnpm sync:pokemon`）與 GitHub Actions 每週排程 PR，合併 `pvpoke/pvpoke`（MIT 授權）與 PokéAPI GraphQL v1beta2（`language_id = 4` 繁體中文）產出確定性排序的精簡 JSON 靜態檔，完全取代 `src/app/_mock/mock-roster.ts`。
- **首頁 `/` 即時分析**：前端執行期（runtime）零外部圖鑑 API 請求，直接由靜態圖鑑載入 900+ 筆（**[🆕 v1.3]** 擴充型態後 1,100+ 筆）Pokémon GO 已實裝寶可夢，支援繁中名、地區／特殊型態名稱、英文名與屬性關鍵字搜尋。
- **Pokémon GO 相剋引擎升級**：將 `type-chart.ts` 與 `matchup-engine.ts` 由原作主系列倍率（`2x`/`4x`/`0x`）全面改為 Pokémon GO 倍率（`1.6` / `2.56` / `1.0` / `0.625` / `0.390625` / `0.244140625`），且畫面上所有相剋標籤一律顯示 5 級中文文字。
- **[🆕 v1.3] GO Hub 權威榜單離線同步與圖鑑型態擴充**：於離線同步階段自動推導 `canDefendGym`（排除傳說／幻獸／究極異獸，白名單保留 `meltan`、`melmetal`；Mega／Primal／Shadow 與特殊強化型態一律為 `false`）與 `isFinalEvolution`（依 PokéAPI `evolves_from_species_id` 推導，並處理固定 5 種一般型態分支進化特例），同時從權威來源 Pokémon GO Hub Database（`db.pokemongohub.net`）自動抓取最新**前 50 名合法道館守衛**與**前 100 名進攻打手**產出靜態 `src/data/gym-meta.json`（含既有快照降級保護）；並將 `pokemon-roster.json` 收錄範圍正式擴充至 **Mega（超級進化）**、**Primal（原始回歸）**、**榜上特殊強力型態**（如闇黑／焰白酋雷姆、合體奈克洛茲瑪、劍／盾之王蒼響／藏瑪然特、靈獸／起源／覺悟型態等）與**進入 GO Hub 前 100 名的精選暗影（Shadow）打手**，取代人工寫死名單。
- **[🆕 v1.3] 選角體驗與推薦打手戰力排序升級**：`src/lib/gym-meta.ts` 改由 `src/data/gym-meta.json` 匯入榜單並支援暗影 `1.2x` 攻擊／`5/6` 防禦倍率補正；守衛選角視窗提供 `常見優先`（前 50 名置頂＋`Bulk` 降冪）⇄ `圖鑑編號` 排序與 `僅最終進化` 開關（含搜尋例外與同頁記憶）；推薦打手演算法升級為 `coveredCount` → `score` → **GO Hub 前 100 名來源順位（`0..99`）** → `powerScore`（含暗影補正）→ `maxCp`，並於前 100 名熱門打手節點顯示星號徽章。
- **[🆕 v1.4] 推薦打手數量可設定與多欄交錯畫布**：「畫布顯示設定」新增「打手數量」下拉（`6`／`12`／`18`／`24`，預設 `12`），偏好存入既有 `useCanvasPreferences`（`localStorage`）並經 `useGymWorkspace` 傳入 `computeGymMatchups` 取代固定 `maxAttackers = 4`；`computeGraphViewModel` 改以「由右至左、欄容量 `6→5→6→5…`、相鄰欄交錯」的欄式座標排列打手，畫布高度固定由 6 隻決定、寬度隨欄數動態增加；`GraphEngineSvg` 依欄數計算初始視角偏移，使初始畫面僅呈現「第 1 欄打手＋守衛」340px 區塊並置中，其餘欄在左側畫面外、往左拖移可見；數量變更、新增／移除守衛、恢復預設值、重置視角皆回到初始視角並取消聚焦。排序規則、守衛上限（6）、網址格式與推薦資格皆不變。

### 1.2 重要設計決策與限制

1. **零執行期後端／DB**：不新增 `src/app/api/` Route Handlers，不啟用 `src/legacy-backup/firebaseConfig.jsx`，不安裝 `axios`、`@tanstack/react-query`、`zod` 等外部資料層套件（依循 `docs/development-guidelines.md` 與 `spec.md`）。**[🆕 v1.3]** 所有 `db.pokemongohub.net` 資料僅於離線 `pnpm sync:pokemon` 階段抓取並落地為靜態 JSON，執行期零外部排行榜請求。**[🆕 v1.4]** 本次變更不新增任何 API、不新增任何第三方套件。
2. **Client Bundle 單次載入靜態圖鑑**：靜態圖鑑 JSON 由 `use-gym-workspace.ts` 透過 `@/lib/pokemon-roster` 匯入，**不由 Server Component `page.tsx` 作為 props 傳入**，避免 Next.js RSC Flight Payload 在初始 HTML 中重複序列化千筆以上資料。
3. **零依賴固定行高 Grid 虛擬視窗 + 已選圖片快速移除列**：抽出 co-located hook `src/app/_hooks/use-virtual-grid.ts`，利用固定卡片高度（`132px` + `10px` gap = `142px`/列）搭配 `ResizeObserver` 依容器寬度（`width >= 440 ? 3 : 2`）由 `style.gridTemplateColumns` 單一真相驅動，並設足夠 `overscan` 讓可視與緩衝 DOM 保持輕量穩定；虛擬卡片內強制傳入 `<PokemonSprite priority />` 防止 iOS Safari 慣性滑動白圖；搜尋框下方提供單列水平捲動已選縮圖列（`44×44px` 按鈕 + 右上角視覺 `×` badge），解決長清單捲動後跨距離取消勾選的 UX 盲點。
4. **檔案格式相容與原子寫入**：靜態資料以標準格式化 JSON（2 空格縮排 + 結尾換行）儲存於 `src/data/pokemon-roster.json` **[🆕 v1.3]** 與 `src/data/gym-meta.json`，與 `tsconfig.json` 已啟用的 `resolveJsonModule: true` 相容，並將兩者同時加入 `.prettierignore` 避免 `JSON.stringify(..., null, 2)` 與 Prettier 陣列單行排版衝突造成 `pnpm format:check` 失敗；同步腳本採用「先驗證、寫入 `.tmp` 暫存檔、再原子置換（失敗時清理 `.tmp`）」策略，遇上游錯誤時絕不覆寫既有可用檔案。
5. **[🆕 v1.3] 守衛選角狀態上提與複合 `resetKey`**：因 `DefenderPickerBody` 在彈窗關閉（`open === false`）時會卸載以釋放虛擬視窗 DOM 與草稿狀態，故將 `sortMode`（預設 `"meta"`）與 `onlyFinalEvolution`（預設 `true`）上提至 `useGymWorkspace` 記憶體狀態持有，達成「同頁關閉重開彈窗保留篩選排序、僅清空 `searchQuery`、重新整理頁面才重設預設值」；同時將 `useVirtualGrid` 的 `resetKey` 組合為 `` `${searchQuery}|${sortMode}|${onlyFinalEvolution}` ``，切換排序或開關時無需改動 `useVirtualGrid` 核心實作即可自動回頂。
6. **[🆕 v1.3] 守衛池與打手池分流**：`src/lib/pokemon-roster.ts` 維持匯出全圖鑑 `POKEMON_ROSTER` 供推薦打手計算（確保傳說／幻獸／究極異獸與 Mega／Primal／特殊／上榜精選 Shadow 可作為進攻打手），另匯出預先過濾 `canDefendGym === true` 的 `GYM_DEFENDABLE_ROSTER` 與 `GYM_DEFENDABLE_ID_SET`，專供守衛選角彈窗與 URL `?d=`／`toggleDefender` 驗證使用。
7. **[🆕 v1.3] GO Hub 雙榜與 5 種一般型態分支覆寫定案**：
   - GO Hub 同步採「先解析 Top 100 進攻榜（取得上榜 Shadow 名單）→ 產出完整圖鑑 → 依圖鑑與 `canDefendGym` 對齊產出 `src/data/gym-meta.json`」兩階段流程；若 GO Hub 暫時無法連線、逾時或解析名次低於安全門檻，自動印出警告並保留 repo 既有 `src/data/gym-meta.json` 快照（不以空值覆蓋），且若同步前已有 `gym-meta.json` 則延用其既有 `_shadow` ID 確保離線執行時已收錄的暗影打手不致意外消失。
   - `常見優先` 置頂群組（來自 `gym-meta.json` `commonDefenderIds` 前 50 名合法守衛）內部依**GO Hub 來源名次順位**固定置頂，其餘可守衛角色依 `Bulk = baseDefense × baseStamina` 由高到低排序。
   - PokéAPI 物種層級 `evolves_from_species_id` 針對「僅限地區型態有後續進化、一般型態不再進化」之物種，固定為 **`farfetchd`、`mr_mime`、`corsola`、`linoone`、`qwilfish` 共 5 種**（**不含 `yamask`**，因合眾與伽勒爾哭哭面具皆會再進化），僅對 `form === "normal"` 覆寫 `isFinalEvolution: true`，其地區型態保持 `false`。
   - 推薦打手排行採 GO Hub 前 100 名名次 `POPULAR_ATTACKER_RANK_MAP`（index `0..99` 升冪，前 100 名一律優於 100 名外）置於 `score` 與 `powerScore` 之間決勝，且 `getAttackerPowerScore` 對 `form === "shadow"` 套用 `baseAttack * 1.2` 與 `baseDefense * (5 / 6)` 官方倍率補正。
8. **[🆕 v1.4] 打手數量常數單一來源**：新增 `src/app/_lib/attacker-count.ts`，匯出 `ATTACKER_COUNT_OPTIONS = [6, 12, 18, 24] as const`、`type AttackerCount`、`DEFAULT_ATTACKER_COUNT = 12` 與型別守衛 `isAttackerCount`；偏好解析、`computeGymMatchups` 預設值、設定彈窗選項皆由此單一來源衍生（僅 `src/app/` 使用，依 Route Co-location 放於 `_lib/`）。依據：SA 2.5／7.1（選項與預設）、AGENTS.md Route Co-location。
9. **[🆕 v1.4] 偏好欄位與 localStorage 版本策略（不升版）**：`CanvasPreferences` 新增 `attackerCount: AttackerCount`；**`PREFERENCES_STORAGE_KEY` 維持 `pokemon-gym:canvas-preferences:v2` 不升版**。依據：既有 `parseStoredPreferences` 為「逐欄驗證、缺欄或非法值各自退回該欄預設」，舊資料缺 `attackerCount` 時自然得到 `12`，其餘偏好不受影響；升版為 `v3` 會讓所有既有使用者的其他 5 項偏好遺失（SA 風險已點名），且 spec 只要求「缺欄位退回預設」，故不升版。JSON 整份損毀沿用既有行為（整份退回預設，含 `12`）。
10. **[🆕 v1.4] 視角自動回復採「remount `GraphEngineSvg`」機制（沿用既有 `resetVersion` + `key`）**：經讀碼確認，既有 `resetView()` 僅 `setLockedNodeIds([])` 並遞增 `resetVersion`，`CounterGraphStage` 以 `key={resetVersion}` 重新掛載 `GraphEngineSvg`，使 `useGraphViewport` 內 `viewport`、`overrides`（拖移後的節點座標）與手勢 refs 全部重新初始化（`GraphEngineSvg` 的 `resetVersion` prop 本身未被使用）。因此：(a) 「重置視角」**同時重置縮放（zoom 回 1）與已拖移的節點位置**（回應 SA Q5）；(b) 本次不新增另一套 viewport 重置 API，改為在「數量變更、守衛增刪、恢復預設值」時一併呼叫 `resetView()`，並把初始視角偏移改為 `useGraphViewport` 的初始值（見 3.3）。
11. **[🆕 v1.4] 本地儲存寫入失敗沿用既有行為（回應 SA Q4）**：`writeStorage` 吞掉錯誤且不更新 `useSyncExternalStore` 快照，故下拉顯示值與推薦數量皆維持原值、不顯示錯誤，與其他 5 項偏好一致；不為此新增 in-memory fallback（若需改善另案處理）。此時 `resetView()` 仍會被觸發但畫面內容未變，無副作用。

---

## 2. Route、Page 與 Layout 設計

本變更不新增或刪除路由，僅影響首頁 `/` 的資料來源、搜尋與計算邏輯。**[🆕 v1.4]** 本次同樣不新增 route、page、layout、loading、error 檔案；僅調整首頁舞台的資料與版面。

### 2.1 `/` - 道館對戰分析工作區

**用途：** 讓玩家選取 1～6 隻道館守衛並即時檢視 Pokémon GO 屬性相剋推薦打手、5 級中文效果標籤與反打風險。

**設計參考：** 沿用既有 `docs/style-guide.md` Liquid Glass 設計規範與現有元件結構（本次無新頁面或跨頁佈局變更；**[🆕 v1.3]** `DefenderPickerDialog` 已具備排序／進化開關控制列與卡片 `常見` 標籤，以及 `GraphHaloNode` 攻擊方節點左上角 `.glass-tinted` 星號徽章）。**[🆕 v1.4]** 本次無設計稿；「打手數量」下拉的視覺細節由 implementer 依 `docs/style-guide.md` 與既有 `OptionRow` 風格決定（見 12.2 風險與 sd-output 提醒）。

**檔案位置：**

- `src/app/page.tsx`（Server Component，維持不變）
- `src/app/layout.tsx`（Server Component，維持不變）
- `src/app/_components/gym-workspace.tsx`（Client Component 邊界，傳遞 `sortMode`、`onSortModeChange`、`onlyFinalEvolution`、`onOnlyFinalEvolutionChange` 至 `DefenderPickerDialog`；**[🆕 v1.4]** 既有 `preferences`／`updatePreference`／`resetPreferences`／`resetView` 傳遞契約不變，無需修改）

**頁面責任：**

- `GymPage`（`src/app/page.tsx`）維持為輕量 Server Component，透過 `<Suspense fallback={<GymWorkspaceSkeleton />}>` 包裹 `<GymWorkspace />` 以支援 `useSearchParams()`。
- `GymWorkspace` 透過 `useGymWorkspace()` 讀取靜態圖鑑與 URL `?d=` 狀態，將資料與動作分派給 `DefenderSlotBar`、`CanvasControls`、`CounterGraphStage`、`DefenderPickerDialog` 與 `CanvasOptionsDialog`。
- 其他路由（`/pokedex`、`/about`、`/ui-preview`）本次不修改。

**互動入口：**

| 操作 | 觸發來源 | 前端處理 | 後續結果 |
| ---- | -------- | -------- | -------- |
| 直接進入 `/` 或 `/?d=...` | 瀏覽器導覽／分享連結 | **[🆕 v1.3]** `useGymWorkspace` 以 `GYM_DEFENDABLE_ID_SET` 驗證 `?d=` ID（自動過濾不可守衛神獸／幻獸／究極異獸／Mega／Primal／Shadow），並以完整 `POKEMON_ROSTER` 執行 GO 相剋計算；**[🆕 v1.4]** 取前 N 名，N 為本地偏好 `attackerCount`（缺值為 12） | 立即顯示空狀態引導或還原對應合法守衛的連線舞台，**[🆕 v1.4]** 視角為初始視角（第 1 欄＋守衛置中） |
| 開啟並搜尋守衛 | `DefenderSlotBar` 空槽位／`GraphStageEmpty` 新增鈕 | **[🆕 v1.3]** 開啟 `DefenderPickerDialog`，沿用同頁停留期間之 `sortMode` 與 `onlyFinalEvolution`，以 `filterPokemonRoster` 對 `GYM_DEFENDABLE_ROSTER` 執行篩選與排序 | 預設排除不可守衛角色且前 50 名常見守衛置頂；輸入搜尋詞時暫不限制進化階級（可搜尋皮卡丘、鯉魚王） |
| **[🆕 v1.3]** 切換排序模式或進化開關 | `DefenderPickerDialog` 控制列 | 更新 `useGymWorkspace` 的 `sortMode`（`"meta"` ⇄ `"dex"`）或 `onlyFinalEvolution`（`true` ⇄ `false`），並透過複合 `resetKey` 重置虛擬捲動至頂部 | 即時重新排序／過濾可守衛清單，並於同頁關閉重開彈窗期間持續保留設定 |
| 確認守衛選擇 | `DefenderPickerDialog` 完成鈕 | 更新 URL `?d=` 參數、清除節點鎖定、清空 `searchQuery`（**[🆕 v1.3]** 保留 `sortMode` 與 `onlyFinalEvolution`）並重算相剋結果；**[🆕 v1.4]** 若守衛清單內容有變動則同時 `resetView()`（回初始視角、取消聚焦、清除拖移座標） | 關閉彈窗，即時更新槽位列與相剋舞台 |
| 點擊舞台節點 | `GraphHaloNode` | 鎖定／高亮關聯連線與節點 | 依設定顯示 `edge-pill` 或 `node-badge` 之 5 級中文效果標籤，**[🆕 v1.3]** 前 100 名熱門打手節點顯示左上角 `.glass-tinted` 星號徽章 |
| **[🆕 v1.4]** 選擇打手數量 | `CanvasOptionsDialog`「打手數量」下拉 | `updatePreference("attackerCount", value)` 寫入偏好並於同次更新呼叫 `resetView()` | 同一次 render 內以新 N 重算推薦、重排欄位、回初始視角並取消聚焦 |
| **[🆕 v1.4]** 往左拖移畫布 | 舞台空白處（既有 pan 手勢） | 沿用 `useGraphViewport` pan 邏輯，不新增手勢 | 可見左側其餘欄 |
| **[🆕 v1.4]** 重置視角／恢復預設值 | `CanvasControls` 重置視角鈕／`CanvasOptionsDialog` 恢復預設值鈕 | `resetView()`；恢復預設值包裝後同時呼叫 `resetPreferences()` 與 `resetView()` | 回初始視角（含 zoom 回 1）；恢復預設值並將打手數量回 12 |

---

## 3. Component 與 Server/Client 邊界設計

### 3.1 檔案清單總覽

```text
pokemon-Gym/
├── .github/
│   └── workflows/
│       └── sync-pokemon.yml                # [🆕 v1.3 修改] diff 檢查與 git add 同時納入 pokemon-roster.json 與 gym-meta.json
├── scripts/
│   └── sync-pokemon.mjs                    # [🆕 v1.3 修改] 抓取 GO Hub Top 50/100 產出 gym-meta.json（含降級保留）；擴充 Mega/Primal/特殊/上榜 Shadow 解析與命名／Sprite 對齊；維持 5 種分支覆寫
├── docs/
│   └── data-layer-guide.md                 # [🆕 v1.3 修改] 補充新型態分類、GO Hub 同步流程、gym-meta.json 契約、POPULAR_ATTACKER_RANK_MAP 與暗影戰力補正
├── e2e/
│   ├── attacker-count.spec.ts              # [🆕 v1.4 新增] E2E-05：打手數量下拉（選項、預設 12、重新整理保留）
│   └── support/
│       └── e2e-targets.ts                  # [🆕 v1.4 修改] labels 新增 attackerCountSelect（僅作定位，不做文字斷言）
├── .prettierignore                         # [🆕 v1.3 修改] 同步忽略自動產出的 src/data/gym-meta.json（連同 pokemon-roster.json）
├── package.json                            # [維持] "sync:pokemon": "node scripts/sync-pokemon.mjs"
└── src/
    ├── data/
    │   ├── pokemon-roster.json             # [🆕 v1.3 重新同步] 納入 Mega、Primal、特殊強力型態、上榜精選 Shadow 與 5 種覆寫修正
    │   └── gym-meta.json                   # [🆕 v1.3 新增] 離線同步自 GO Hub 的前 50 名常見守衛與前 100 名強勢打手靜態快照
    ├── types/
    │   └── pokemon.ts                      # [🆕 v1.3 修改] 擴充 PokemonForm 涵蓋 mega/primal/shadow/special；新增 GymMetaData 與 POKEMON_FORM_ORDER
    ├── lib/
    │   ├── pokemon-roster.ts               # [維持 / 既有 v1.3 基礎] 匯出 POKEMON_ROSTER、GYM_DEFENDABLE_ROSTER、GYM_DEFENDABLE_ID_SET 等索引
    │   └── gym-meta.ts                     # [🆕 v1.3 修改] 改由 @/data/gym-meta.json 匯入名單、匯出 POPULAR_ATTACKER_RANK_MAP，並於 getAttackerPowerScore 套用暗影 1.2x 攻 / 5/6 防倍率
    └── app/
        ├── _types/
        │   └── gym.ts                      # [🆕 v1.4 修改] CanvasPreferences 新增 attackerCount: AttackerCount（RecommendedAttacker.isPopular 與 GraphNodeViewModel.isPopularAttacker 維持）
        ├── _lib/
        │   ├── attacker-count.ts           # [🆕 v1.4 新增] ATTACKER_COUNT_OPTIONS、AttackerCount、DEFAULT_ATTACKER_COUNT、isAttackerCount（單一來源）
        │   ├── type-chart.ts               # [維持] Pokémon GO 屬性倍率（1.6 / 0.625 / 0.390625）
        │   ├── matchup-engine.ts           # [🆕 v1.4 修改] computeGymMatchups 第三參數 maxAttackers 預設值改為 DEFAULT_ATTACKER_COUNT（排序規則不變）
        │   ├── graph-geometry.ts           # [🆕 v1.4 修改] 新增欄式交錯座標函式（splitAttackerColumns／computeAttackerColumnPositions）；computeColumnPositions 維持供守衛欄使用
        │   ├── graph-layout.ts             # [🆕 v1.4 修改] 固定高度（6 隻）、動態寬度、欄位 x 座標；匯出 GRAPH_BASE_WIDTH 與 computeGraphWidth
        │   └── graph-viewport.ts           # [🆕 v1.4 修改] 新增 computeInitialViewport(graphWidth, baseWidth)；INITIAL_VIEWPORT 保留為單欄預設
        ├── _hooks/
        │   ├── use-canvas-preferences.ts   # [🆕 v1.4 修改] DEFAULT 新增 attackerCount: 12；parseStoredPreferences 新增逐欄驗證；storage key 不變（v2）
        │   ├── use-gym-workspace.ts        # [🆕 v1.4 修改] computeGymMatchups 傳入 preferences.attackerCount；包裝 updatePreference／resetPreferences；replaceDefenders／clearDefenders 呼叫 resetView
        │   ├── use-graph-viewport.ts       # [🆕 v1.4 修改] 新增 initialViewport 選項取代寫死的 INITIAL_VIEWPORT 初值
        │   └── use-virtual-grid.ts         # [維持] 零套件固定行高 2/3 欄 Grid 虛擬視窗 hook
        ├── _components/
        │   ├── gym-workspace.tsx           # [維持 / 既有 v1.3 基礎] 串接 sortMode 與 onlyFinalEvolution props 至 DefenderPickerDialog；v1.4 無需修改
        │   ├── canvas-options-dialog.tsx   # [🆕 v1.4 修改] 新增「打手數量」下拉列（label 關聯 select，既有 5 列 label 不變）
        │   ├── counter-graph-stage.tsx     # [🆕 v1.4 修改] GraphEngineSvg 的 key 由 resetVersion 擴充為複合 key
        │   ├── graph-engine-svg.tsx        # [🆕 v1.4 修改] 計算 graphWidth／initialViewport 傳入 useGraphViewport；內容容器在寬於舞台時仍須置中
        │   ├── defender-picker-dialog.tsx  # [維持 / 既有 v1.3 基礎] 排序切換器、僅最終進化 Switch、卡片「常見」標籤與複合 resetKey
        │   ├── graph-halo-node.tsx         # [維持 / 既有 v1.3 基礎] 攻擊方前 100 名熱門打手節點左上角 .glass-tinted 星號徽章
        │   ├── graph-svg-defs.tsx          # [維持] counter-effective / counter-double 漸層與 marker
        │   └── graph-svg-layer.tsx         # [修改] 邊線不透明度新增 isFar 規則（閒置遠欄連線 0.45）；其餘 SVG 容器已以 viewModel.width/height 繪製，動態寬度自動相容
        └── _mock/                          # [已於 v1.0 移除]
```

> **Co-location 檢核：**
>
> - `src/types/pokemon.ts`、`src/lib/pokemon-roster.ts`、**[🆕 v1.3]** `src/lib/gym-meta.ts`、`src/data/pokemon-roster.json` 與 **[🆕 v1.3]** `src/data/gym-meta.json` 屬於全站資料層與領域策展契約（供 `/` 立即使用，並預留給未來 `/pokedex` 路由共用），依 `docs/development-guidelines.md` 放置於 `src/types/`、`src/lib/` 與 `src/data/`。
> - `gym.ts`、`type-chart.ts`、`matchup-engine.ts`、`graph-layout.ts`、`use-gym-workspace.ts`、`use-virtual-grid.ts` 與 `_components/` 皆僅供首頁 `/` 使用，維持於 `src/app/` 最深層 route co-location。**[🆕 v1.4]** 新增的 `attacker-count.ts` 僅供首頁使用，放於 `src/app/_lib/`，不提升至 `src/lib/`。
> - 嚴禁建立任何 `index.ts` / `index.tsx` barrel file。

### 3.2 元件與模組復用策略

- **複用既有共用元件與原語**：`PokemonSprite`（已具備 `loading="lazy"`、`decoding="async"` 與 `onError` 佔位降級）、`TypePill`、`GlassPanel`、`Button`、`Dialog`、`Switch`（`@/components/ui/switch`）均直接沿用，不需修改基礎元件實作。
- **既有共用元件擴充評估**：`PokemonSprite` 已滿足 `spec.md` 與 `sa.md` 的前端壞圖降級需求，無需改動；`DefenderPickerDialog` 的 `僅最終進化` 開關直接複用 `Switch` 與 `Button`（依 `docs/code-style-guide.md` 嚴守單一職責，未滿 3 次重複不抽取額外通用元件）。
- **首頁專屬模組重構**：`type-chart.ts`、`graph-svg-defs.tsx`、`graph-svg-layer.tsx`、`graph-layout.ts`、`gym.ts`、`use-gym-workspace.ts`、`gym-workspace.tsx`、`defender-picker-dialog.tsx` 與 `graph-halo-node.tsx` 維持現有契約不破壞；本次核心修改聚焦於 `scripts/sync-pokemon.mjs`、`src/types/pokemon.ts`、`src/data/gym-meta.json`、`src/lib/gym-meta.ts` 與 `src/app/_lib/matchup-engine.ts`。
- **[🆕 v1.4] 下拉元件選型：使用原生 `<select>`（搭配 `<label htmlFor>`）**，不新增 `src/components/ui/select.tsx`。依據：`src/components/ui/` 目前僅有 `button`、`dialog`、`switch`，無 Select 原語；原生 `<select>` 在手機（iOS Safari／Android Chrome）自動使用系統選單、鍵盤與螢幕閱讀器原生可近用、位於 Radix `Dialog` 內不需處理 Portal／焦點陷阱疊層問題，且 e2e 可用 `selectOption`。外觀（高度、邊框、與 `OptionRow` 對齊）由 implementer 依 `docs/style-guide.md` 實作，且手機字級須為 16px 以防 iOS 自動縮放（與搜尋框規範一致，見第 7 章）。若人工要求自訂樣式下拉，改採 `radix-ui`（既有依賴）之 Select 為替代方案，屬另案。
- **[🆕 v1.4] 不為欄式座標新增通用元件**：座標演算法為純函式，放在既有 `graph-geometry.ts`；不新增 React 元件。

### 3.3 元件與模組責任明細

#### `src/lib/pokemon-roster.ts`

**類型：** lib（全站共用資料層存取模組）

**元件復用與建立策略：** 維持於 `src/lib/` 並對接新版 `pokemon-roster.json`。

**渲染邊界：** 純資料與常數模組（無 React 依賴、無 `"use client"`，可安全於 Client 或 Server 端匯入）。

**責任：**

- 匯入並以型別斷言匯出 `POKEMON_ROSTER: readonly PokemonCandidate[]`（來源為 `src/data/pokemon-roster.json`，**[🆕 v1.3]** 包含基礎型態、四大地區型態、Mega、Primal、特殊強力型態與 GO Hub 前 100 名精選暗影打手）。
- 預先建立 `POKEMON_ROSTER_ID_SET: ReadonlySet<string>` 供全圖鑑存在性檢查。
- 預先建立 `POKEMON_ROSTER_BY_ID: ReadonlyMap<string, PokemonCandidate>`，讓 `DefenderPickerBody` 的已選縮圖列即使在搜尋過濾中也能以 O(1) 取得完整 `PokemonCandidate`（名稱與 `spriteUrl`），不因搜尋結果不包含該寶可夢而消失。
- 預先衍生並匯出 `GYM_DEFENDABLE_ROSTER: readonly PokemonCandidate[]`（僅包含 `pokemon.canDefendGym === true` 的寶可夢，自動排除 Mega／Primal／Shadow／傳說／幻獸／究極異獸／特殊戰鬥型態）與 `GYM_DEFENDABLE_ID_SET: ReadonlySet<string>`，專供守衛選角清單、URL `?d=` 解析與 `toggleDefender` O(1) 合法守衛驗證使用。
- 匯出 `DEFAULT_SAMPLE_DEFENDER_IDS: readonly string[]`（`["blissey", "dragonite", "metagross", "tyranitar"]`，皆具備 `canDefendGym === true`），確保範例載入功能與正式圖鑑 `id` 一致。
- 不負責執行期過濾、排序或相剋計算。

**輸入與輸出：**

| 項目 | 類型 | 說明 |
| ---- | ---- | ---- |
| 匯入資料 | JSON array | 由 `scripts/sync-pokemon.mjs` 產出之 `src/data/pokemon-roster.json` |
| `POKEMON_ROSTER` | `readonly PokemonCandidate[]` | 完整 Pokémon GO 圖鑑陣列（含傳說／Mega／Primal／特殊／精選 Shadow，供打手推薦池使用） |
| `POKEMON_ROSTER_ID_SET` | `ReadonlySet<string>` | 所有圖鑑寶可夢 `id` 集合 |
| `POKEMON_ROSTER_BY_ID` | `ReadonlyMap<string, PokemonCandidate>` | 依 `id` 快速查詢寶可夢物件（供已選縮圖列等使用） |
| `GYM_DEFENDABLE_ROSTER` | `readonly PokemonCandidate[]` | 所有合法可守衛道館寶可夢陣列（`canDefendGym === true`） |
| `GYM_DEFENDABLE_ID_SET` | `ReadonlySet<string>` | 所有合法可守衛寶可夢 `id` 集合（供 `?d=` 與 `toggleDefender` 驗證） |
| `DEFAULT_SAMPLE_DEFENDER_IDS` | `readonly string[]` | 預設範例守衛 ID 清單 |

#### **[🆕 v1.3]** `src/lib/gym-meta.ts`

**類型：** lib（全站共用靜態道館 Meta 榜單與戰力計算模組）

**元件復用與建立策略：** 重構既有 `src/lib/gym-meta.ts`，移除人工寫死清單陣列，改由 `@/data/gym-meta.json` 靜態匯入並擴充名次映射與暗影戰力補正。

**渲染邊界：** 純資料與純函式模組（無 React 依賴、無 `"use client"`，可安全於 Client／Server／CLI 測試端匯入）。

**責任：**

- 匯入 `src/data/gym-meta.json`（型別約束為 `GymMetaData`），衍生並匯出：
  - `COMMON_GYM_DEFENDER_IDS: readonly string[]`（來自 `commonDefenderIds`，依 GO Hub `/best/gym-defenders` 名次收錄前 50 名合法守衛）。
  - `COMMON_DEFENDER_ID_SET: ReadonlySet<string>` 與 `COMMON_DEFENDER_RANK_MAP: ReadonlyMap<string, number>`（映射 ID 至 `0..49` 置頂順位）。
  - `POPULAR_GYM_ATTACKER_IDS: readonly string[]`（來自 `popularAttackerIds`，依 GO Hub `/best/raid-attackers` 名次收錄前 100 名強勢打手）。
  - `POPULAR_ATTACKER_ID_SET: ReadonlySet<string>` 與 **`POPULAR_ATTACKER_RANK_MAP: ReadonlyMap<string, number>`**（映射 ID 至 `0..99` 來源排名順位，供 `computeGymMatchups` 直接進行排名比較）。
- 維持實戰陷阱打手黑名單 `ATTACKER_BLACKLIST_IDS`（`["slaking", "shedinja"]`）與 `ATTACKER_BLACKLIST_SET: ReadonlySet<string>`，防止無普攻傷害或特殊機制陷阱角進入推薦打手名單。
- 提供純輔助函式 `isCommonGymDefender(id)`、`isPopularGymAttacker(id)`、`isBlacklistedAttacker(id)`、`getDefenderBulk(pokemon)`（`baseDefense * baseStamina`）。
- 升級 `getAttackerPowerScore(pokemon)`：當 `pokemon.form === "shadow"` 時，依 Pokémon GO 官方暗影補正套用 **`baseAttack * 1.2`** 與 **`baseDefense * (5 / 6)`**（約 `0.8333`）再代入 `effectiveAttack * Math.pow(effectiveDefense * pokemon.baseStamina, 0.25)`；非暗影型態維持 `1.0` 原值計算。
- 不負責陣列篩選流程、URL 解析或元件狀態管理。

**輸入與輸出：**

| 項目 | 類型 | 說明 |
| ---- | ---- | ---- |
| 匯入資料 | `GymMetaData` (`@/data/gym-meta.json`) | 由 `scripts/sync-pokemon.mjs` 自動同步之 GO Hub 前 50 名守衛與前 100 名打手 |
| `DefenderSortMode` | `"meta" \| "dex"` | 守衛選角排序模式列舉型別 |
| `COMMON_GYM_DEFENDER_IDS` | `readonly string[]` | 前 50 名常見守衛 ID 排序清單 |
| `COMMON_DEFENDER_RANK_MAP` | `ReadonlyMap<string, number>` | 常見守衛 ID 對應來源順位（`0` 為最高優先） |
| `POPULAR_GYM_ATTACKER_IDS` | `readonly string[]` | 前 100 名熱門打手 ID 排序清單 |
| `POPULAR_ATTACKER_RANK_MAP` | `ReadonlyMap<string, number>` | 熱門打手 ID 對應 GO Hub 來源順位（`0..99`，不在榜內者為 `undefined`） |
| `ATTACKER_BLACKLIST_IDS` | `readonly string[]` | 進攻打手陷阱黑名單 ID 清單（`slaking`、`shedinja`） |
| `getDefenderBulk` | `(pokemon: Pick<PokemonCandidate, "baseDefense" \| "baseStamina">) => number` | 計算道館守衛坦度指標 `baseDefense * baseStamina` |
| `getAttackerPowerScore` | `(pokemon: Pick<PokemonCandidate, "form" \| "baseAttack" \| "baseDefense" \| "baseStamina">) => number` | 計算打手攻防綜合戰力指標（`form === "shadow"` 時自動套用 `1.2x` 攻／`5/6` 防倍率） |

#### **[🆕 v1.4]** `src/app/_lib/attacker-count.ts`

**類型：** lib（route co-located 純常數與型別守衛）

**渲染邊界：** 純模組（無 React 依賴、無 `"use client"`）。

**責任：** 作為「打手數量」選項與預設值的**單一來源**，供 `use-canvas-preferences.ts`（解析驗證、預設）、`matchup-engine.ts`（`maxAttackers` 預設值）、`canvas-options-dialog.tsx`（下拉選項）與 `gym.ts`（型別）共用；不含任何版面或欄位邏輯。

**契約：**

```typescript
export const ATTACKER_COUNT_OPTIONS = [6, 12, 18, 24] as const;
export type AttackerCount = (typeof ATTACKER_COUNT_OPTIONS)[number];
export const DEFAULT_ATTACKER_COUNT: AttackerCount = 12;
export function isAttackerCount(value: unknown): value is AttackerCount;
```

依據：SA 2.5／7.1／7.2（僅 6／12／18／24、預設 12、非法值退回 12）。

#### `useGymWorkspace`（`src/app/_hooks/use-gym-workspace.ts`）

**類型：** hook（route co-located Single State Owner）

**渲染邊界：** Client Component Hook（`"use client"`，使用 `useState`、`useRouter`、`usePathname`、`useSearchParams`）。

**責任：**

- 由 `@/lib/pokemon-roster` 取得 `POKEMON_ROSTER`、`GYM_DEFENDABLE_ROSTER`、`GYM_DEFENDABLE_ID_SET` 與 `DEFAULT_SAMPLE_DEFENDER_IDS`。
- 維持 URL `?d=` 作為已確認守衛清單的 Single Source of Truth，以 `GYM_DEFENDABLE_ID_SET` 傳入 `parseDefenderIdsParam` 並在 `toggleDefender` 中驗證合法守衛資格（自動過濾如 `mewtwo`、`rayquaza_mega`、`mewtwo_shadow` 等不可放道館角色，同時保留合法未進化角如 `pikachu`）。
- 持有並匯出彈窗跨開關記憶狀態 `sortMode`（`DefenderSortMode`，預設 `"meta"`）與 `onlyFinalEvolution`（`boolean`，預設 `true`），解決 `DefenderPickerBody` 卸載導致設定遺失的問題。
- 每次渲染時：
  - 以完整 `POKEMON_ROSTER` 呼叫 `computeGymMatchups(POKEMON_ROSTER, defenderIds, preferences.attackerCount)` 計算相剋推薦（涵蓋傳說／Mega／Primal／特殊／上榜精選 Shadow 打手）。**[🆕 v1.4]** 原呼叫為 `computeGymMatchups(POKEMON_ROSTER, defenderIds)`（使用引擎預設 4），改為明確傳入偏好值。
  - 以 `GYM_DEFENDABLE_ROSTER` 呼叫 `filterPokemonRoster(GYM_DEFENDABLE_ROSTER, searchQuery, { sortMode, onlyFinalEvolution })` 衍生彈窗候選清單 `filteredRoster`。

**事件與副作用：**

- 使用者增刪或清空守衛時，更新 URL search params 並清除 `lockedNodeIds`。**[🆕 v1.4]** 改為呼叫 `resetView()`（內含清除 `lockedNodeIds` 與遞增 `resetVersion`）以同時重置視角：
  - `replaceDefenders(nextIds)`：僅當 `nextIds` 與目前 `defenderIds` 內容（含順序）不同時呼叫 `resetView()`（避免「完成」未改動仍跳視角，對應 SA「守衛清單有變動時」）；URL 更新維持原行為。
  - `clearDefenders()`：呼叫 `resetView()`（取代單純 `setLockedNodeIds([])`）。
  - `retry()` 不重置視角（僅清除開發態旗標）。
- 關閉守衛選擇彈窗（`onOpenChange(false)` 或確認送出）時，自動將 `searchQuery` 重置為 `""`，刻意保留 `sortMode` 與 `onlyFinalEvolution` 狀態（僅於整頁重新整理時恢復預設值）。
- 維持 `?state=loading` / `?state=error` 開發階段狀態覆寫與 `retry` 復原動作。
- **[🆕 v1.4]** 包裝並匯出 `updatePreference`：行為為「呼叫 `useCanvasPreferences().updatePreference(key, value)`；若 `key === "attackerCount"` 則同時呼叫 `resetView()`」，型別簽名維持與原 `updatePreference` 相同的泛型（`CanvasOptionsDialogProps.onUpdatePreference` 不需改型別）。
- **[🆕 v1.4]** 包裝並匯出 `resetPreferences`：呼叫原 `resetPreferences()` 後同時呼叫 `resetView()`（SA 3.2「恢復預設值」須回初始視角；無論數量是否實際改變皆重置，行為單純可預期）。
- `resetView()`、`selectNode`、`lockedNodeIds`／`effectiveLockedNodeIds` 邏輯維持；`resetVersion` 仍為遞增整數，作為 `GraphEngineSvg` remount 的來源之一。

#### **[🆕 v1.4]** `useCanvasPreferences`（`src/app/_hooks/use-canvas-preferences.ts`）

**類型：** hook（既有，`useSyncExternalStore` 讀寫 `localStorage`）

**責任（變更點）：**

- `DEFAULT_CANVAS_PREFERENCES` 新增 `attackerCount: DEFAULT_ATTACKER_COUNT`（`12`）；`DEFAULT_PREFS_JSON` 隨之含此欄（server snapshot 與無儲存值皆為 12）。
- `parseStoredPreferences` 新增逐欄驗證：`isAttackerCount(parsed.attackerCount) ? parsed.attackerCount : DEFAULT_CANVAS_PREFERENCES.attackerCount`；缺欄位、型別錯誤（如字串 `"12"`）或不在選項內（如 `10`、`0`）皆退回 `12`，不影響其他 5 欄。
- `PREFERENCES_STORAGE_KEY` **維持 `pokemon-gym:canvas-preferences:v2`**（決策見 1.2 第 9 點）；`updatePreference`、`resetPreferences`、`writeStorage` 邏輯不變。
- 注意：`updatePreference` 以 `{ ...preferences, [key]: value }` 整份寫回，舊使用者第一次更新任一偏好時會一併寫入 `attackerCount: 12`，屬預期。

#### **[🆕 v1.4]** `CanvasOptionsDialog`（`src/app/_components/canvas-options-dialog.tsx`）

**類型：** feature component（既有）

**渲染邊界：** Client Component（`"use client"`）。

**責任（變更點）：**

- 於既有 5 列 `OptionRow` 之後（或依實作視覺判斷置於列表末）新增一列「打手數量」：由 `<label htmlFor="opt-attacker-count">` 與原生 `<select id="opt-attacker-count">` 組成；選項由 `ATTACKER_COUNT_OPTIONS` 產生，`value` 為數字轉字串，顯示文字為數字本身（**僅顯示數量，不新增任何倍率或標籤字樣**）；`value={String(preferences.attackerCount)}`，`onChange` 以 `Number(event.target.value)` 經 `isAttackerCount` 驗證後呼叫 `onUpdatePreference("attackerCount", value)`（驗證失敗則忽略）。
- 該列文案「打手數量」為 e2e 定位名稱與可近用名稱（見第 11 章）；既有 5 個 `OptionRow` 標題與 `aria-label="恢復預設值"`、`DialogTitle` 「畫布顯示設定」不變（e2e 依賴）。
- 此列不需另行呼叫 `resetView`（由 `useGymWorkspace` 包裝後的 `updatePreference` 處理），元件維持純展示。
- 具體 Tailwind class 與版面不在 SD 指定，由 implementer 依 `docs/style-guide.md` 與同檔既有列視覺一致實作。

#### `DefenderPickerDialog`（`src/app/_components/defender-picker-dialog.tsx`）

**類型：** feature component

**元件復用與建立策略：** 複用既有共用元件 `Dialog`、`Button`、`PokemonSprite`、`TypePill`、`Switch`，並搭配 co-located hook `src/app/_hooks/use-virtual-grid.ts` 實作零套件固定行高 Grid 虛擬視窗。

**渲染邊界：** Client Component（`"use client"`，管理草稿勾選 `draftSelectedIds` 與虛擬視窗捲動容器 ref；排序與進化開關狀態由父層 `useGymWorkspace` 透過 props 受控傳入）。

**責任：**

- 接收已過濾與排序之 `roster`（來自 `GYM_DEFENDABLE_ROSTER`），透過 `useVirtualGrid` 僅掛載可視區 + 上下各緩衝列（DOM 數量恆定穩定），無論捲動至第 1 筆或最後一筆皆不累積 DOM。
- 傳入 `useVirtualGrid` 的 `resetKey` 採複合識別字串 `` `${searchQuery}|${sortMode}|${onlyFinalEvolution}` ``，確保輸入搜尋詞、切換排序或切換進化開關時皆自動將捲動容器重置回 `scrollTop = 0`。
- 捲動層維持分層結構：外層為垂直捲動容器 → 固定 `totalHeight` 撐高容器 → `transform: translate3d(0, offsetY, 0)` 與動態 `columns` 驅動的多欄 Grid 切片容器。
- 卡片維持固定高度 `132px`（不可因 `常見` 標籤而撐高，以維持虛擬視窗單列固定間距假設），虛擬卡片內維持傳入 `<PokemonSprite priority />` 防 iOS Safari 慣性滑動白圖。
- 於搜尋輸入框下方、已選縮圖列上方配置精簡控制列：
  - 左側配置「排序模式切換器」（`常見優先` ⇄ `圖鑑編號`）：以具 `role="group"` 與 `aria-label="排序方式"` 包裹兩顆按鈕（透過 `aria-pressed` 表達目前作用模式，切換時呼叫 `onSortModeChange`）。
  - 右側配置「`僅最終進化`」開關控制項：複用 `@/components/ui/switch` 之 `<Switch>` 搭配 `<label>`，受控於 `onlyFinalEvolution` 與 `onOnlyFinalEvolutionChange`。
  - 當 `searchQuery.trim().length > 0 && onlyFinalEvolution` 時，自動放寬進化階級過濾，UI 上維持開關原本勾選外觀、不額外顯示提示小字。
- 候選卡片左上角配置 `常見` 視覺小標籤：當 `isCommonGymDefender(candidate.id)` 為 `true` 時（**[🆕 v1.3]** 自動對齊 GO Hub 前 50 名常見守衛），於卡片左上角安全區顯示精簡「常見」標籤（不與右上角已選勾選圓標及底部名稱／屬性重疊，亦不改變卡片固定高度 `132px`）。
- `draftSelectedIds` 存於 `DefenderPickerBody` state，並以 `new Set(draftSelectedIds)` 做 O(1) 勾選判斷，卡片因捲動卸載再捲回時狀態完全保留、不會被取消。
- 搜尋框下方維持「已選守衛圖片快速移除列」（`draftSelectedIds.length > 0` 時顯示），以 `POKEMON_ROSTER_BY_ID` 解析縮圖與名稱，支援於搜尋或深捲動時一鍵移除。

**輸入與輸出：**

| 項目 | 類型 | 說明 |
| ---- | ---- | ---- |
| `roster` | `readonly PokemonCandidate[]` | 已依 `canDefendGym`、進化開關、搜尋詞與排序模式處理後的候選清單 |
| `selectedIds` | `readonly string[]` | 目前已確認的守衛 ID 清單 |
| `searchQuery` | `string` | 搜尋關鍵字（受控） |
| `onSearchQueryChange` | `(value: string) => void` | 更新搜尋關鍵字 |
| `sortMode` | `DefenderSortMode` | 目前排序模式（`"meta"` \| `"dex"`） |
| `onSortModeChange` | `(mode: DefenderSortMode) => void` | 切換排序模式回呼 |
| `onlyFinalEvolution` | `boolean` | 是否僅顯示最終進化與前 50 名常見守衛白名單 |
| `onOnlyFinalEvolutionChange` | `(checked: boolean) => void` | 切換進化篩選開關回呼 |
| `onConfirmSelection` | `(ids: readonly string[]) => void` | 按下「完成」後回傳草稿清單 |

#### `useVirtualGrid`（`src/app/_hooks/use-virtual-grid.ts`）

**類型：** hook（route co-located 虛擬視窗計算 hook）

**渲染邊界：** Client Component Hook（`"use client"`，使用 `useState`、`useRef`、`useEffect` 與 `ResizeObserver`；遵守 `reactCompiler: true` 規範，不手寫 `useMemo` 與 `useCallback`）。

**責任：**

- 依捲動容器 `clientWidth` 與 `ResizeObserver` 動態決定欄數（預設 `width >= 440 ? 3 : 2`；因 `DialogContent` 寬度限制使容器 `clientWidth <= 508px`，不可使用 `640px`），或透過 `getColumns(width)` 注入。`ResizeObserver` 只寫入 `{ width, height }` state（`height` 初始 fallback 設為 `600` 防止開窗首幀閃白），render 時才呼叫 `getColumns(width)`，避免 inline callback 造成 observer 重建。
- `containerRef` 採 **callback ref** `(node: HTMLDivElement | null) => void`（內部以 `useState<HTMLDivElement | null>` 存元素供 `useEffect` 掛載／清除 `ResizeObserver`），徹底免疫搜尋 0 筆條件卸載後重建 DOM 導致斷線的問題。
- 依固定列高 `rowPitch = itemHeight + gap`（如 `132 + 10 = 142px`）、容器 `clientHeight`、`scrollTop` 與 `overscan`（現實作為預設 `8` 列，充分緩衝快速慣性捲動防止白屏殘影）計算可視切片區間 `[startIndex, endIndex)`、總捲動高度 `totalHeight` 與位移 `offsetY`。
- 遵守 React 19 / `eslint-config-next@16` 的 `react-hooks/set-state-in-effect` 規範：state 改存 `{ key: resetKey, top: 0 }`，render 時推導並 clamp `effectiveScrollTop`（`Math.min(Math.max(0, rawTop), maxScrollTop)`），`useEffect([resetKey, containerEl])` 僅執行純 DOM `containerNodeRef.current.scrollTop = 0`（不在 effect 內呼叫 `setState`）。
- 由呼叫端 `DefenderPickerBody` 傳入複合 `resetKey`（`` `${searchQuery}|${sortMode}|${onlyFinalEvolution}` ``）觸發切換排序／開關時之安全回頂，本次不需修改 `useVirtualGrid` 實作本體。

**輸入與輸出契約：**

```typescript
export interface UseVirtualGridOptions {
  /** 總資料筆數 */
  itemCount: number;
  /** 單張卡片固定高度（px） */
  itemHeight: number;
  /** 列與欄間距（px） */
  gap: number;
  /** 上下緩衝列數（預設 8） */
  overscan?: number;
  /** 依容器寬度計算欄數（預設 width >= 440 ? 3 : 2） */
  getColumns?: (width: number) => number;
  /** 變動時自動重置 scrollTop 為 0（如複合字串 `${searchQuery}|${sortMode}|${onlyFinalEvolution}`） */
  resetKey?: string | number;
}

export interface UseVirtualGridResult {
  /** 綁定於 overflow-y-auto 捲動容器的 callback ref */
  containerRef: (node: HTMLDivElement | null) => void;
  /** 綁定於捲動容器的 onScroll 處理函式 */
  onScroll: React.UIEventHandler<HTMLDivElement>;
  /** 目前容器欄數（2 或 3） */
  columns: number;
  /** 虛擬畫布總高度（px） */
  totalHeight: number;
  /** 切片起始索引（含） */
  startIndex: number;
  /** 切片結束索引（不含） */
  endIndex: number;
  /** 可視切片頂部 translate3d 位移量（px） */
  offsetY: number;
  /** 手動重置捲動位置至頂部 */
  resetScroll: () => void;
}
```

#### `type-chart.ts` 與 `matchup-engine.ts`（`src/app/_lib/`）

**類型：** lib（純函式商業邏輯，無 React 依賴）

**渲染邊界：** 純函式模組。

**責任：**

- `TYPE_ATTACK_CHART`：定義 18×18 Pokémon GO 屬性相剋倍率（單剋 `1.6`、普通 `1.0`、單抗 `0.625`、原作免疫轉雙抗 `0.390625`）。
- `getTypeMultiplier(attackType, defenderTypes)`：相乘計算單／雙屬性防守方總倍率，涵蓋 `2.56`（雙剋）、`1.6`（單剋）、`1.0`（普通）、`0.625`（單抗）、`0.390625`（雙抗／免疫）、`0.244140625`（三抗）。
- `formatMultiplier(multiplier)`（轉呼 `getEffectivenessLabel(multiplier)`）：依倍率轉換為 5 級中文文字：`雙重絕佳`、`效果絕佳`、`效果普通`、`效果不太好`、`效果極差`。
- **[🆕 v1.3]** `filterPokemonRoster(roster, query, options?)`：
  - 接收 `options?: { sortMode?: DefenderSortMode; onlyFinalEvolution?: boolean }`（預設 `sortMode = "meta"`、`onlyFinalEvolution = false` 以維持純函式預設向下相容，由 `useGymWorkspace` 明確傳入 `{ sortMode, onlyFinalEvolution }`）。
  - **搜尋例外規則**：若 `q = query.trim().toLowerCase()` 非空，先依 `zhName`、`enName`、`id`、`types` 比對過濾，**不套用 `onlyFinalEvolution` 限制**（搜尋「皮卡丘」或「鯉魚王」皆可出現）；若 `q` 為空且 `onlyFinalEvolution === true`，僅保留 `pokemon.isFinalEvolution || isCommonGymDefender(pokemon.id)`（保留來自 `gym-meta.json` 的前 50 名常見守衛白名單，如 `chansey`）。
  - **排序規則**：
    - `sortMode === "dex"`：依 `a.dexId - b.dexId || POKEMON_FORM_ORDER[a.form] - POKEMON_FORM_ORDER[b.form] || a.id.localeCompare(b.id, "en")` 升冪排列，確保相同 `dexId` 亦具備明確穩定次序。
    - `sortMode === "meta"`：若雙方皆在 `COMMON_DEFENDER_RANK_MAP` 中，依來源順位升冪排列（`rankA - rankB`，前 50 名置頂）；僅一方在常見守衛清單者置頂；雙方皆非常見守衛者，依 `getDefenderBulk(b) - getDefenderBulk(a)` 降冪排列，同分再依 `b.maxCp - a.maxCp || a.dexId - b.dexId` 決勝。
- **[🆕 v1.3]** `computeGymMatchups(roster, defenderIds, maxAttackers = DEFAULT_ATTACKER_COUNT)`（GO Hub Top 100 名次順位＋暗影戰力補正升級；**[🆕 v1.4]** 第三參數預設值由寫死 `4` 改為 `DEFAULT_ATTACKER_COUNT`（`12`），型別為 `number`，呼叫端 `useGymWorkspace` 明確傳入 `preferences.attackerCount`）：
  - 候選打手過濾條件（同時滿足）：
    1. `!defenderIdSet.has(candidate.id)`（排除已在場的守衛）
    2. `candidate.isFinalEvolution === true`（排除腕力等未最終進化角色；Mega／Primal／Shadow／特殊強力型態皆為 `true`）
    3. `!isBlacklistedAttacker(candidate.id)`（排除 `slaking`、`shedinja` 等實戰陷阱黑名單）
    4. `coveredDefenderIds.length > 0`（至少對 1 隻守衛達 `1.6x` 以上）
  - 覆蓋與反打門檻維持 `>= 1.5`；`score` 計分維持雙剋（`>= 2.5`）`+3`、單剋（`>= 1.5`）`+1.5`、反打風險（`incomingMultiplier >= 1.5`）`-0.5`。
  - **排序優先序（5 層決勝，[🆕 v1.4] 完全不變）**：
    1. 覆蓋守衛數 `coveredDefenderIds.length`（高→低）
    2. 綜合相剋分數 `score`（高→低）
    3. **`popularAttackerRank`（GO Hub 前 100 名來源順位升冪）**：查表 `POPULAR_ATTACKER_RANK_MAP.get(attacker.id) ?? Number.POSITIVE_INFINITY`；前 100 名內依 `0..99` 升冪優先（例：rank 0 優於 rank 10），且前 100 名一律優於 100 名外（`Infinity`）；比較時以 `if (rankA !== rankB) return rankA - rankB` 明確處理（避免 `Infinity - Infinity === NaN`）。
    4. 綜合戰力指標 `getAttackerPowerScore(pokemon)`（高→低；暗影打手自動套用 `1.2x` 攻擊／`5/6` 防禦倍率）
    5. `maxCp`（高→低）
  - 產出 `RecommendedAttacker` 時一併帶出 `isPopular: Number.isFinite(popularAttackerRank)`（即屬於 GO Hub 前 100 名熱門打手）。
  - **[🆕 v1.4]** 取前 N 名發生於排序之後（`.slice(0, maxAttackers)`，現況行為不變）；`counterEdges`、`riskEdges` 與 `uncoveredDefenders` 皆由已截取的 `rankedAttackers` 推導，故「未覆蓋守衛」涵蓋範圍為全部顯示的打手（含遠欄），與 SA 2.5 一致。符合條件者少於 N 時 `slice` 自然回傳實際數量，不補空節點。
  - **[🆕 v1.4]** 第 1 欄＝排序結果前 `min(6, n)` 名；排名順序即 `attackers` 陣列順序，座標演算法依此順序分欄（見下節）。

#### **[🆕 v1.4]** 欄式交錯座標：`graph-geometry.ts` 與 `graph-layout.ts`（`src/app/_lib/`）

**類型：** lib（純函式，無 React 依賴）

**渲染邊界：** 純函式模組。

**責任與演算法（以下數值皆為 SD 提案，依據為現況常數與 SA 規則；Q3 標示待確認）：**

1. **欄容量與分欄**：`getColumnCapacity(colIndex) = colIndex % 2 === 0 ? 6 : 5`（col 0 為離守衛最近的第 1 欄）。`splitAttackerColumns(count): number[]` 依序以容量切分並回傳各欄實際人數，例：`6→[6]`、`12→[6,5,1]`、`18→[6,5,6,1]`、`24→[6,5,6,5,2]`、`5→[5]`、`9→[6,3]`。最大欄數 5（N = 24）。
2. **固定高度**：`GRAPH_HEIGHT = MAX_DEFENDERS * 82 + 44 = 536`（沿用現況公式 `maxRows * 82 + 44`，將 `maxRows` 固定為 6；`MAX_DEFENDERS` 由 `@/app/_lib/defender-query` 匯入，取代原 `max(360, max(攻,守) * 82 + 44)`）。僅由 6 隻決定，不隨打手或守衛數量變動（SA 7.1）。注意：舞台最小高度因此恆為 536，小陣容下比舊版（最低 360）高，屬 spec 指定行為。
3. **欄內 y 座標**：以 6 格網格為基準，`slotStep = (GRAPH_HEIGHT - 114) / 5 = 84.4`，6 格座標 `y_i = 58 + i * slotStep (i = 0..5)`（與現況 `computeColumnPositions` 於 6 隻時完全一致）。容量 5 的欄使用「兩格中點」座標 `y_i = 58 + (i + 0.5) * slotStep (i = 0..4)`，與相鄰 6 格欄**必然交錯不並排**。
4. **欄內人數不足整欄（最後一欄）的格位規則（回應 SA Q2，[待澄清 Q2] 需人工確認）**：設欄容量 `c`、實際人數 `m < c`，則該欄使用連續 `m` 格，起始格索引 `floor((c - m) / 2)`（置中，餘數往上取整，即偏上）。範例：`12 → 6,5,1`：第 3 欄 `c=6, m=1` → 使用第 index 2 格（`y = 58 + 2*84.4 = 226.8`），位於畫布垂直中心 `268` 偏上，且與第 2 欄（`c=5`，中點座標 `100.2…437.8`，其中心格 `269`）不並排，符合 SA 7.1「靠中間偏上之交錯格位」與 spec 範例。`5 → 單欄` 走第 5 點。
5. **只有 1 欄時整欄垂直置中**：`columns.length === 1` 時，不使用上述起始格規則，而以 `y_i = GRAPH_HEIGHT/2 + (i - (m - 1) / 2) * slotStep` 整欄置中（`m = 1` 時為正中央 `268`，與既有 `computeColumnPositions` 的 `count === 1` 行為一致；`m = 5` 或 `6` 同樣置中）。
6. **欄內順序**：同一欄由上而下依排名（`attackers` 陣列順序）排列；欄與欄依序由右至左填入（第 1 欄排名最前）。
7. **x 座標與動態寬度**：保留現況定義 `GRAPH_BASE_WIDTH = 340`（原 `GRAPH_WIDTH`）、守衛欄右邊界 `56`、第 1 欄與守衛欄距離 `228`（現況 `DEFENDER_X(284) - ATTACKER_X(56)`）；新增 `COLUMN_PITCH_X = 120`（提案，值需容納 48px 節點、`showName` 名稱膠囊與 `oppositeBadges`，implementer 須以 24 隻最壞情境目視驗證，必要時調整）。令 `columnCount = columns.length`：
   - `graphWidth = GRAPH_BASE_WIDTH + (columnCount - 1) * COLUMN_PITCH_X`（無打手時 `columnCount` 視為 1，寬度 340）。
   - `DEFENDER_X = graphWidth - 56`；第 `k` 欄（0 起算）`x = DEFENDER_X - 228 - k * COLUMN_PITCH_X`。`k = 0` 時為 `graphWidth - 284`；最遠欄 `x = 56`（左緣邊界與現況 `ATTACKER_X` 相同）。`columnCount = 1` 時 `x = 56`、`DEFENDER_X = 284`，與現況完全一致。
   - 匯出 `computeGraphWidth(attackerCount: number): number` 供 `GraphEngineSvg` 在 `computeGraphViewModel` 之前（hook 呼叫時）取得寬度。
8. **守衛欄**：維持右側單欄，沿用 `computeColumnPositions(defenders.length, DEFENDER_X, GRAPH_HEIGHT)`；因高度固定為 536，守衛少於 6 隻時的間距會比舊版（高度隨人數）寬，屬 spec 指定。
9. **`positionOverrides`、`posMap`、`applyEdgeAnchorFanOut`、`buildBezierPath`、`buildEdgeModel`**：邏輯與簽名不變。`posMap` 仍以 `atk:<id>` / `def:<id>` 為鍵，overrides 優先；`buildBezierPath` 以 `targetX >= sourceX` 判斷方向，攻擊方所有欄皆在守衛左側，行為不變；遠欄連線自然變長（控制點 `dx = 0.45 * 水平距離`）。`computeGraphViewModel` 回傳之 `width` 改為 `graphWidth`、`height` 改為 `GRAPH_HEIGHT`；`makeNode` 內 fallback 位置 `{ x: ATTACKER_X, y: height / 2 }` 以第 1 欄 x 取代寫死 `ATTACKER_X`（僅作防呆）。
10. **✅ 遠欄連線淡化（回應 SA Q1，人工已決議：要加）**：`GraphEdgeViewModel` 新增 `isFar: boolean`，由 `graph-layout.ts` 依來源打手所在欄 index ≥ 2（第 3 欄起）計算。`graph-svg-layer.tsx` 邊線不透明度規則：`isDimmed` → `0.09`（聚焦淡化，優先）；否則 `isFar && !isHighlighted` → `0.45`（閒置遠欄連線）；其餘 `1`。被聚焦或相鄰高亮（`isHighlighted`）的遠欄連線恢復 `1`，不影響聚焦後的辨識。`0.45` 為初始值，實測可微調（視覺微調，不屬需求變更）。邊線仍位於節點 `z-20` 之下。

**輸入與輸出：**

| 項目 | 類型 | 說明 |
| ---- | ---- | ---- |
| `getColumnCapacity` | `(colIndex: number) => 6 \| 5` | 欄容量 6→5→6→5… |
| `splitAttackerColumns` | `(count: number) => number[]` | 回傳各欄人數（右→左） |
| `computeAttackerColumnPositions` | `(count: number, graphWidth: number, height: number) => NodePosition[]` | 依 `attackers` 順序回傳每隻打手的 `{x, y}`；`count <= 0` 回傳 `[]` |
| `computeGraphWidth` | `(attackerCount: number) => number` | `340 + (欄數 - 1) * 120`，欄數至少 1 |
| `GRAPH_BASE_WIDTH` | `340` | 初始視角區塊寬度（SA：340px） |

#### **[🆕 v1.4]** 初始視角：`graph-viewport.ts`、`use-graph-viewport.ts`、`graph-engine-svg.tsx`、`counter-graph-stage.tsx`

**類型：** lib（純函式）／hook／feature component

**渲染邊界：** `graph-viewport.ts` 為純函式；其餘為 Client Component／Hook。

**責任與設計：**

1. **現況（讀碼確認）**：`INITIAL_VIEWPORT = { x: 0, y: 0, zoom: 1 }`；`useGraphViewport` 以其為 `useState` 與 `viewportRef` 初值；內容容器 `className="relative mx-auto origin-center"`，`transform: translate(x,y) scale(zoom)`，寬高為 `viewModel.width/height`；`zoomAroundPoint` 以 `contentEl.offsetLeft + offsetWidth/2` 為縮放中心。
2. **初始偏移計算**：新增 `computeInitialViewport(graphWidth: number, baseWidth: number): ViewportState`，回傳 `{ x: (baseWidth - graphWidth) / 2, y: 0, zoom: 1 }`。推導：內容容器水平置中於舞台時，其中心對齊舞台中心；「第 1 欄＋守衛」區塊位於內容右端 `baseWidth` 寬範圍，其中心距內容中心 `graphWidth/2 - baseWidth/2`，故需向左平移 `(graphWidth - baseWidth)/2`，即 `x = (baseWidth - graphWidth)/2`（負值）。單欄時為 `0`，與現況 `INITIAL_VIEWPORT` 完全一致。此計算與舞台寬度無關，故手機／平板（548px）／桌機（932px）初始視角一致，不隨舞台變寬多顯示欄（SA 7.1）。`INITIAL_VIEWPORT` 常數保留作為單欄預設與型別範例。
3. **`useGraphViewport` 新增選項** `initialViewport: ViewportState`，用於 `useState` 與 `viewportRef` 初值（取代寫死的 `INITIAL_VIEWPORT`）。其餘手勢／縮放邏輯不變。
4. **`GraphEngineSvg`**：於呼叫 `useGraphViewport` 前以 `computeGraphWidth(matchup.attackers.length)` 取得寬度，再以 `computeInitialViewport(width, GRAPH_BASE_WIDTH)` 產生 `initialViewport`；`computeGraphViewModel` 之 `width` 與此一致。
5. **⚠️ 內容容器置中（高風險，見 12.2）**：現況內容容器靠 `mx-auto` 置中。當 `graphWidth`（最大 820）大於舞台寬度時，區塊層級的 `margin: auto` 會退化為 `0`，內容改為靠左對齊並向右溢出，導致 `computeInitialViewport` 之推導失效（初始視角偏移到錯誤位置）。實作須保證「內容容器之水平中心恆等於舞台中心，不論內容是否寬於舞台」（例如將舞台設為 flex 置中且內容容器不收縮，或改以 `left: 50%` 搭配負向 `margin-left` 定位；具體 class 由 implementer 決定並以 375px 寬行動視窗與 24 隻實測）。同時須維持 `style={{ minHeight: viewModel.height }}` 的舞台高度（內容若改為絕對定位則更須保留）。
6. **remount 觸發（自動回復）**：`CounterGraphStage` 的 `GraphEngineSvg` `key` 由 `{resetVersion}` 擴充為複合字串 `` `${resetVersion}|${preferences.attackerCount}|${stage.matchup.defenders.map((d) => d.id).join(",")}` ``。理由：`useGymWorkspace` 之 `resetView()` 已涵蓋點擊重置視角、數量變更、增刪守衛、恢復預設值；複合 key 額外涵蓋「瀏覽器上一頁／下一頁改變 `?d=`」與「另一分頁透過 `storage` 事件改變偏好」等不經 workspace handler 的路徑，確保 `initialViewport` 與 `attackers.length` 變動時 `useState` 初值一定重新套用。remount 同時清空 `overrides`（拖移座標）與縮放（zoom 回 1，回應 SA Q5）。`lockedNodeIds` 由 workspace 清除（保證遠欄聚焦節點在數量下降後不殘留於 state，數量再增加時不會被意外復原）；`computeGraphViewModel` 既有 `lockedNodeIds.filter((id) => posMap.has(id))` 仍作為防呆。
7. **不處理項目**：不做點到畫面外節點自動捲動、小地圖、欄位導覽（SA 不包含範圍）；拖移範圍不限制（維持現況 pan 無邊界，守衛可被拖出畫面，玩家以重置視角復原，SA 已接受）。

#### `graph-layout.ts`、`graph-svg-defs.tsx`、`graph-svg-layer.tsx` 與 `graph-halo-node.tsx`

**類型：** lib / feature component

**渲染邊界：** `graph-layout.ts` 為純函式；`graph-svg-defs.tsx`、`graph-svg-layer.tsx` 與 `graph-halo-node.tsx` 為 Client Component（`"use client"`）。

**責任：**

- 將 `GraphEdgeViewModel.kind` 維持為 `"counter-effective" | "counter-double" | "risk"`。
- `graph-layout.ts` 改以 `item.multiplier >= 2.5` 判定 `"counter-double"`，其餘優勢連線判定為 `"counter-effective"`，並確保 `label` 僅包含屬性中文名稱與 5 級中文標籤（以及反打 `反打 <5級中文標籤>`）。
- `computeGraphViewModel`（`graph-layout.ts`）於建立攻擊方 `GraphNodeViewModel` 時，將 `RecommendedAttacker.isPopular` 映射為 `isPopularAttacker: side === "attacker" && isPopular`（防守方固定為 `false`）。**[🆕 v1.4]** 座標、寬度與高度改依上節欄式演算法計算；標籤字串規則（5 級中文）不變，不新增任何數字倍率顯示。
- `GraphHaloNode`（`graph-halo-node.tsx`）空間配置設計：
  - 既有 `48×48px` 圓形節點已佔用區域：右上角為 `{coverageCount}/{totalDefenders}` 膠囊、正下方為屬性圓點膠囊、更下方為 `showName` 名稱膠囊、側邊（打手右側／守衛左側）為 `oppositeBadges`。
  - 當 `node.side === "attacker" && node.isPopularAttacker` 為 `true`（**[🆕 v1.3]** 即該打手屬於 GO Hub 前 100 名榜單）時，於節點**左上角外緣**（唯一未佔用象限）繪製精簡 `.glass-tinted` 非模糊星號徽章並設為 `pointer-events-none`，不遮擋中央寶可夢頭像，亦不與右上角 `x/N` 覆蓋數膠囊碰撞；同時於圓形節點按鈕 `aria-label` 中納入「熱門打手」語意供螢幕閱讀器播報。
  - **[🆕 v1.4]** 本次不修改 `GraphHaloNode`；多欄後「打手右側 `oppositeBadges`」可能向鄰欄方向延伸，欄距 `COLUMN_PITCH_X` 即為此預留（見 12.2 風險）。
- `graph-svg-defs.tsx` 與 `graph-svg-layer.tsx` 維持 `counter-double` 與 `counter-effective` 漸層與線條規則不變。**[🆕 v1.4]** `GraphSvgLayer` 已以 `viewModel.width/height` 繪製 `<svg>` 與 `viewBox` 且 `overflow-visible`，動態寬度無需修改。

### 3.4 Server/Client 邊界總結

- `src/app/page.tsx` 與 `src/app/layout.tsx` 維持 Server Component，不引入任何 `"use client"`。
- `GymWorkspace` 及其子元件為 Client Component 邊界，靜態圖鑑 JSON 與 **[🆕 v1.3]** 靜態 GO Hub Meta JSON（`src/data/gym-meta.json`）分別由 Client 端模組 `@/lib/pokemon-roster` 與 `@/lib/gym-meta` 匯入，不透過 Server Component props 雙重序列化，兼顧初始 HTML 體積與瀏覽器 JS chunk 快取。
- **[🆕 v1.4]** 新增之 `attacker-count.ts`、`graph-geometry.ts` 擴充、`graph-viewport.ts` 擴充皆為無 `"use client"` 的純模組，由 Client 元件／Hook 匯入。

---

## 4. 資料流與 API 串接設計

本專案執行期採**零 API 請求**設計，資料流分為「離線同步階段（Build / CI）」與「前端執行期（Runtime）」兩段。**[🆕 v1.4]** 本次不新增、不修改任何 API 串接，亦不改動離線同步流程（4.1 全文不變）。

### 4.1 離線資料同步流程（`scripts/sync-pokemon.mjs`）

**契約來源：**

1. `pvpoke/pvpoke` Gamemaster JSON（MIT 授權）：
   - 端點：`https://raw.githubusercontent.com/pvpoke/pvpoke/master/src/data/gamemaster/pokemon.json`
   - 讀取欄位：`speciesId`、`speciesName`、`dex`、`baseStats`（`atk`、`def`、`hp`）、`types`、`released`、`tags`（含 `"legendary"`、`"mythical"`、`"ultrabeast"`、**[🆕 v1.3]** `"mega"`、`"primal"`、`"shadow"`、`"duplicate"`）
2. PokéAPI GraphQL v1beta2（公開免金鑰）：
   - 端點：`https://graphql.pokeapi.co/v1beta2`（`POST`，`Content-Type: application/json`）
   - 查詢條件：`language_id = 4`（`zh-Hant` 繁體中文）
   - 讀取資料：
     - `pokemon_v2_pokemonspecies`：`id`（對應 `dexId`）、`name`（原種英文 slug）、`is_legendary`、`is_mythical`、`evolves_from_species_id`、`pokemon_v2_pokemonspeciesnames(where: { language_id: { _eq: 4 } }) { name }`
     - `pokemon_v2_pokemon`：`name`（對應形態 slug，**[🆕 v1.3]** 查詢範圍擴充納入 `%-mega%`、`%-primal%`、`%-origin%`、`%-therian%` 與明確特殊型態 slug 如 `kyurem-black`、`kyurem-white`、`necrozma-dawn`、`necrozma-dusk`、`zacian-crowned`、`zamazenta-crowned`、`keldeo-resolute`、`hoopa-unbound`、`shaymin-sky`）、`pokemon_v2_pokemonsprites { sprites }`
3. **[🆕 v1.3]** Pokémon GO Hub Database（離線抓取公開網頁排行）：
   - 守衛端點：`https://db.pokemongohub.net/best/gym-defenders`（環境變數覆寫 `GO_HUB_DEFENDERS_URL`）
   - 打手端點：`https://db.pokemongohub.net/best/raid-attackers`（環境變數覆寫 `GO_HUB_ATTACKERS_URL`）
   - 解析規則：從 HTML 中依文件出現順序擷取不重複之 `/pokemon/<slug>` 連結（如 `242`、`713-Hisuian`、`681-Shield_Form`、`150-Mega_X`、`384-Mega`、`150-Shadow`、`383-Primal`、`646-Black`、`800-Dawn_Wings`、`888-Crowned_Sword`、`645-Incarnate_Shadow`、`555-Standard_Shadow` 等）。

**觸發時機：**

- 手動執行：`pnpm sync:pokemon`
- 自動執行：`.github/workflows/sync-pokemon.yml` 每週排程（`schedule`）或手動觸發（`workflow_dispatch`）

**同步資料轉換與過濾步驟：**

```text
1. 平行請求上游資料（設定請求逾時 30s）：
   ├─> 關鍵資料源（必成功）：pvpoke pokemon.json 與 PokéAPI GraphQL v1beta2
   │   └─> 若任一逾時、HTTP 非 2xx、JSON 解析失敗或 GraphQL errors 存在：
   │       印出錯誤訊息並以 exit code 1 結束（不觸碰既有 pokemon-roster.json 與 gym-meta.json）
   └─> [🆕 v1.3] GO Hub 排行榜源（容錯降級）：/best/gym-defenders 與 /best/raid-attackers HTML
       └─> 若請求逾時、HTTP 非 2xx 或網路中斷：
           印出警告並標記 goHubFetchFailed = true（後續保留既有 src/data/gym-meta.json 快照）

2. 建立 PokéAPI 物種索引與 pvpoke 已釋出索引
   ├─> 遍歷 PokéAPI species，記錄 is_legendary、is_mythical、繁中名稱與 preEvolutionSpeciesIds
   └─> 依 pvpoke released === true 建立「物種基本資料索引」與「(dexId, 形態後綴) -> entry」索引供 GO Hub slug 映射

3. [🆕 v1.3] 解析 GO Hub 榜單並確定本輪精選 Shadow 收錄名單
   ├─> 若 GO Hub 取得成功：
   │   ├─> 擷取不重複 /pokemon/<slug> 依序轉換為 pvpoke speciesId（支援基礎、地區、Mega/Mega X/Y、Primal、特殊型態與 Shadow）
   │   └─> 從前 100 名打手轉換結果抽出所有 *_shadow ID 作為 goHubTopShadowIds (Set<string>)
   └─> 若 GO Hub 取得失敗或未達門檻：
       └─> 若 repo 既有 src/data/gym-meta.json 存在，讀取其 popularAttackerIds 中 *_shadow ID 作為後備 goHubTopShadowIds

4. 過濾 pvpoke 清單並分類為 9 大 PokemonForm
   ├─> 僅保留 entry.released === true
   ├─> 排除 duplicate、_xs/_xl/_apex/_armored 與裝扮／活動限定型態（_(costume|holiday|...)）
   ├─> [🆕 v1.3] 依順序分類型態：
   │   ├─> shadow（tags 含 "shadow" 或 /_shadow$/）：僅保留 speciesId ∈ goHubTopShadowIds -> form = "shadow"
   │   ├─> mega（tags 含 "mega" 或 /_mega(?:_[xy])?$/）：全部保留 -> form = "mega"
   │   ├─> primal（tags 含 "primal" 或 /_primal$/）：全部保留 -> form = "primal"
   │   ├─> special（SPECIAL_FORM_META 納入之榜上／戰鬥強化特殊型態）：保留為獨立記錄 -> form = "special"
   │   └─> 其餘（normal / alolan / galarian / hisuian / paldean）：依既有分組與 selectCanonicalEntryForGroup 選取標準代表
   │       （aegislash_shield 維持 canonical normal，tauros_paldean_* 維持亞型獨立保留）

5. [🆕 v1.3] 型態 Slug、繁中名稱與 Sprite 映射（含 3 層降級）
   ├─> normal / 地區型態：沿用既有地區前綴（阿羅拉／伽勒爾／洗翠／帕底亞）與帕底亞肯泰羅亞型對照
   ├─> mega：zhName = 超級{原種繁中名}[X|Y]；PokéAPI slug = {base}-mega[-x|-y]
   ├─> primal：zhName = 原始{原種繁中名}；PokéAPI slug = {base}-primal
   ├─> special：查詢 SPECIAL_FORM_META[id] 取得專屬繁中名與 PokéAPI slug（如 necrozma_dawn_wings -> necrozma-dawn / 奈克洛茲瑪（拂曉之翼））
   ├─> shadow：複用對應非暗影型態（移除 _shadow）之 PokéAPI Pokemon 物件與繁中名，加上「暗影」前綴（如「暗影超夢」、「暗影達摩狒狒」）
   └─> Sprite 3 層降級：official-artwork -> home（warning）-> 原種 dexId official-artwork（warning）

6. 計算 Lv50 maxCp、型別正規化與守衛／進化布林推導
   ├─> maxCp = max(10, floor(((atk + 15) * sqrt(def + 15) * sqrt(hp + 15) * CPM_50^2) / 10))
   ├─> [🆕 v1.3] deriveCanDefendGym(id, form, tags, speciesInfo)：
   │   ├─> 若 form 為 mega | primal | shadow | special -> false
   │   ├─> 若 id ∈ GYM_DEFENDER_WHITELIST (meltan, melmetal) -> true
   │   ├─> 若 speciesInfo.isLegendary || speciesInfo.isMythical || tags 含 legendary/mythical/ultrabeast -> false
   │   └─> 其餘 -> true
   └─> [🆕 v1.3] deriveIsFinalEvolution(id, dexId, form, preEvolutionSpeciesIds)：
       ├─> 若 form 為 mega | primal | shadow | special -> true
       ├─> 若 form === "normal" 且 id ∈ NORMAL_FORM_FINAL_OVERRIDES
       │   (farfetchd, mr_mime, corsola, linoone, qwilfish，共 5 種，不含 yamask) -> true
       └─> 其餘 -> !preEvolutionSpeciesIds.has(dexId)

7. 確定性排序、驗證與原子寫入 pokemon-roster.json
   ├─> 依 dexId 升冪 -> FORM_ORDER（normal..paldean..special..mega..primal..shadow）-> id 升冪
   ├─> validateRecord 驗證全部 13 個欄位
   └─> .tmp -> rename 原子寫入 src/data/pokemon-roster.json

8. [🆕 v1.3] 對齊圖鑑產出 src/data/gym-meta.json（含既有快照降級保護）
   ├─> commonDefenderIds：從 GO Hub 守衛名單依序篩選 rosterById.get(id)?.canDefendGym === true，取前 50 名
   ├─> popularAttackerIds：從 GO Hub 打手名單依序篩選 rosterById.has(id)，取前 100 名
   ├─> 檢查最低名次門檻（commonDefenderIds.length >= 30 && popularAttackerIds.length >= 60）
   │   ├─> 通過：.tmp -> rename 原子寫入 src/data/gym-meta.json
   │   └─> 未通過或步驟 1 請求失敗：
   │       ├─> 若既有 src/data/gym-meta.json 存在且格式合法：印出降級警告並完整保留既有快照，繼續結束（exit 0）
   │       └─> 若既有檔案完全不存在：拋出錯誤並以 exit code 1 中止
```

### 4.2 前端執行期資料流

**契約來源：** SA 第 6.2 節、`src/types/pokemon.ts` 與 **[🆕 v1.3]** `src/lib/gym-meta.ts`

**前端觸發時機：**

- 進入首頁 `/` 或 `/?d=...` 時由 `useGymWorkspace` 同步讀取 `POKEMON_ROSTER` 與 `GYM_DEFENDABLE_ID_SET`，過濾出合法可守衛陣容後以完整 `POKEMON_ROSTER` 執行 `computeGymMatchups`（**[🆕 v1.4]** 並以 `preferences.attackerCount` 取前 N 名）
- 使用者開啟選角彈窗、輸入搜尋關鍵字、切換 `sortMode` 或切換 `onlyFinalEvolution` 時，同步對 `GYM_DEFENDABLE_ROSTER` 執行 `filterPokemonRoster`
- 使用者確認守衛清單或移除守衛時，更新 URL `?d=` 並同步重算 `computeGymMatchups`
- **[🆕 v1.4]** 使用者變更「打手數量」時，`localStorage` 寫入觸發 `PREFS_EVENT`，`useSyncExternalStore` 於同一輪更新內回傳新偏好，`useGymWorkspace` 於同一次 render 重算 `matchup` 並由 `resetView()` 觸發 `GraphEngineSvg` remount（無 loading、無非同步等待）。

**[🆕 v1.4] 打手數量資料流（單向）：**

```text
CanvasOptionsDialog <select>
  └─> onUpdatePreference("attackerCount", n)            // 已以 isAttackerCount 驗證
        └─> useGymWorkspace.updatePreference 包裝
              ├─> useCanvasPreferences.updatePreference  -> localStorage (key v2) -> PREFS_EVENT
              └─> resetView()  -> lockedNodeIds=[]、resetVersion+1
useCanvasPreferences (useSyncExternalStore) -> preferences.attackerCount
  └─> computeGymMatchups(POKEMON_ROSTER, defenderIds, attackerCount) -> matchup.attackers (≤ N)
        └─> CounterGraphStage -> GraphEngineSvg (key 含 resetVersion/attackerCount/defenderIds)
              ├─> computeGraphWidth / computeInitialViewport -> useGraphViewport(initialViewport)
              └─> computeGraphViewModel -> 欄式座標 -> GraphSvgLayer
```

**型別分類：**

| 類型 | 名稱 | 來源 | 用途 |
| ---- | ---- | ---- | ---- |
| 靜態資料領域型別 | `PokemonCandidate`、`PokemonForm`、**[🆕 v1.3]** `GymMetaData` | `src/types/pokemon.ts` | 描述靜態圖鑑與 GO Hub Meta 快照契約 |
| Meta 排序型別 | `DefenderSortMode` | `src/lib/gym-meta.ts` | 描述守衛選角排序模式（`"meta"` \| `"dex"`） |
| 計算結果模型 | `GymMatchupResult`、`RecommendedAttacker`、`CounterEdge`、`RiskEdge` | `src/app/_types/gym.ts` | 描述推薦打手（含 `isPopular`）、未覆蓋守衛與雙向相剋邊線 |
| 畫布畫面模型 | `GraphViewModel`、`GraphNodeViewModel`、`GraphEdgeViewModel` | `src/app/_types/gym.ts` | 描述 SVG 節點座標、光環顏色、`isPopularAttacker` 與 5 級中文標籤 |
| **[🆕 v1.4]** 畫布偏好型別 | `CanvasPreferences`（新增 `attackerCount`）、`AttackerCount` | `src/app/_types/gym.ts`、`src/app/_lib/attacker-count.ts` | 描述本地偏好與打手數量合法值 |
| 元件 Props | `DefenderPickerDialogProps` 等 | 各元件 `.tsx` | 元件介面輸入與事件回呼 |

---

## 5. TypeScript 型別與資料模型

### 5.1 全站領域型別（`src/types/pokemon.ts`）

```typescript
import type { PokemonTypeId } from "@/lib/pokemon-types";

/** [🆕 v1.3] 寶可夢型態分類（含基礎、四大地區、Mega、Primal、精選暗影與特殊強化型態） */
export type PokemonForm =
  | "normal"
  | "alolan"
  | "galarian"
  | "hisuian"
  | "paldean"
  | "mega"
  | "primal"
  | "shadow"
  | "special";

/** [🆕 v1.3] 同圖鑑編號下之型態確定性排序權重 */
export const POKEMON_FORM_ORDER: Record<PokemonForm, number> = {
  normal: 0,
  alolan: 1,
  galarian: 2,
  hisuian: 3,
  paldean: 4,
  special: 5,
  mega: 6,
  primal: 7,
  shadow: 8,
};

/** 靜態圖鑑寶可夢資料契約 */
export interface PokemonCandidate {
  /** 唯一識別碼（對應 pvpoke speciesId，如 "blissey"、"muk_alolan"、"rayquaza_mega"、"mewtwo_shadow"） */
  id: string;
  /** 全國圖鑑編號 */
  dexId: number;
  /** 繁體中文名稱（地區、Mega、Primal、暗影與特殊型態皆具明確中文標示） */
  zhName: string;
  /** 英文名稱（用於搜尋比對） */
  enName: string;
  /** 型態識別 */
  form: PokemonForm;
  /** 屬性陣列（1 至 2 個 Pokémon GO 屬性） */
  types: readonly [PokemonTypeId] | readonly [PokemonTypeId, PokemonTypeId];
  /** 圖資 URL（同步期已完成 3 層降級） */
  spriteUrl: string;
  /** Pokémon GO 基礎攻擊力 */
  baseAttack: number;
  /** Pokémon GO 基礎防禦力 */
  baseDefense: number;
  /** Pokémon GO 基礎耐力 */
  baseStamina: number;
  /** Pokémon GO Lv50（IV 15/15/15）最大 CP（推薦排序末階輔鍵） */
  maxCp: number;
  /** 是否可合法指派為道館守衛（排除傳說／幻獸／究極異獸／Mega／Primal／Shadow／特殊型態，白名單保留 meltan、melmetal） */
  canDefendGym: boolean;
  /** 是否為最終進化型態（無進化鏈單階角與 Mega／Primal／Shadow／特殊型態皆為 true；依 5 種地區分支進化特例修正一般型態） */
  isFinalEvolution: boolean;
}

/** [🆕 v1.3] 離線同步自 Pokémon GO Hub 的靜態道館 Meta 榜單契約（src/data/gym-meta.json） */
export interface GymMetaData {
  /** 來自 /best/gym-defenders 之前 50 名合法道館守衛 speciesId（依來源名次排列） */
  commonDefenderIds: readonly string[];
  /** 來自 /best/raid-attackers 之前 100 名強勢進攻打手 speciesId（依來源名次排列） */
  popularAttackerIds: readonly string[];
}
```

### 5.2 相剋效果與畫布邊線／節點型別（`src/app/_types/gym.ts` & `matchup-engine.ts`）

```typescript
/** Pokémon GO 5 級中文相剋效果標籤 */
export type EffectivenessLabel =
  | "雙重絕佳"
  | "效果絕佳"
  | "效果普通"
  | "效果不太好"
  | "效果極差";

export interface RecommendedAttacker {
  /** 推薦進攻打手資料 */
  pokemon: PokemonCandidate;
  /** 覆蓋到的敵方守衛 ID 清單 */
  coveredDefenderIds: readonly string[];
  /** 相剋綜合評分 */
  score: number;
  /** 是否屬於 GO Hub 前 100 名熱門打手清單（供舞台節點顯示星號徽章） */
  isPopular: boolean;
}
```

`GraphNodeViewModel` 與 `GraphEdgeViewModel.kind` 維持既有定義：

```typescript
export interface GraphNodeViewModel {
  nodeId: string;
  pokemon: PokemonCandidate;
  side: "attacker" | "defender";
  x: number;
  y: number;
  primaryColor: string;
  coverageCount: number;
  totalDefenders: number;
  isUncovered: boolean;
  /** 攻擊方節點是否為 GO Hub 前 100 名熱門打手（防守方固定為 false） */
  isPopularAttacker: boolean;
  isFocused: boolean;
  isNeighbor: boolean;
  isDimmed: boolean;
  showName: boolean;
  oppositeBadges: readonly GraphOppositeBadge[];
}

export interface GraphEdgeViewModel {
  edgeId: string;
  /** 邊線語意：counter-double (>= 2.56)、counter-effective (>= 1.6)、risk (反打 >= 1.6) */
  kind: "counter-effective" | "counter-double" | "risk";
  // ...其餘欄位維持既有定義
}
```

**[🆕 v1.4] 畫布偏好型別（`src/app/_types/gym.ts` 與 `src/app/_lib/attacker-count.ts`）：**

```typescript
// src/app/_lib/attacker-count.ts
export const ATTACKER_COUNT_OPTIONS = [6, 12, 18, 24] as const;
export type AttackerCount = (typeof ATTACKER_COUNT_OPTIONS)[number];
export const DEFAULT_ATTACKER_COUNT: AttackerCount = 12;

// src/app/_types/gym.ts
export interface CanvasPreferences {
  alwaysShowNames: boolean;
  edgeDetailMode: EdgeDetailMode;
  showRisk: boolean;
  allowNodeDrag: boolean;
  allowMultiSelect: boolean;
  /** [🆕 v1.4] 推薦打手數量（僅 6／12／18／24，預設 12） */
  attackerCount: AttackerCount;
}
```

`GraphViewModel.width` 語意由固定 `340` 改為動態寬度（`340 + (欄數 - 1) * 120`），`height` 恆為 `536`；欄位名稱與型別不變，故 `GraphSvgLayer` 等消費端無需改型別。

### 5.3 道館 Meta 與篩選參數型別（`src/lib/gym-meta.ts` & `matchup-engine.ts`）

```typescript
/** 守衛選角排序模式（meta = 前 50 名置頂＋Bulk 降冪；dex = 圖鑑編號升冪） */
export type DefenderSortMode = "meta" | "dex";

/** 守衛圖鑑過濾與排序選項（src/app/_lib/matchup-engine.ts） */
export interface RosterFilterOptions {
  /** 排序模式（預設 "meta"） */
  sortMode?: DefenderSortMode;
  /** 無搜尋詞時是否僅保留最終進化與常見守衛白名單（預設 false；工作區傳入 state 值） */
  onlyFinalEvolution?: boolean;
}
```

---

## 6. 狀態管理與畫面狀態設計

### 6.1 狀態歸屬（Single State Owner）

| 狀態類型 | 狀態內容 | 擁有者 | 持久化／同步方式 |
| -------- | -------- | ------ | ---------------- |
| URL State | 已確認的守衛 `id` 清單（`?d=`，經 `GYM_DEFENDABLE_ID_SET` 驗證）與開發預覽旗標（`?state=`） | `useGymWorkspace`（透過 Next.js `useSearchParams` / `router`） | 同步於瀏覽器網址列，支援重新整理與分享 |
| Local State | 彈窗開關（`drawerOpen`、`optionsOpen`）、搜尋字串（`searchQuery`）、選角排序模式（`sortMode`，預設 `"meta"`）與進化篩選開關（`onlyFinalEvolution`，預設 `true`）、節點鎖定（`lockedNodeIds`）、重置版本（`resetVersion`） | `useGymWorkspace` | 僅存於頁面記憶體（關閉彈窗僅清空 `searchQuery`，保留 `sortMode` 與 `onlyFinalEvolution`；重新整理恢復預設）。**[🆕 v1.4]** `resetVersion` 遞增來源擴充：重置視角、打手數量變更、守衛清單變動、清空守衛、恢復預設值 |
| Local State（彈窗草稿） | 彈窗內暫存勾選清單（`draftSelectedIds`）與虛擬視窗捲動狀態（由 `useVirtualGrid` 管理 `scrollState`、`viewportSize`、`containerEl`） | `DefenderPickerBody` | 彈窗關閉即卸載重置，按「完成」才寫回 URL State |
| **[🆕 v1.4]** Local State（舞台視角） | `viewport`（x、y、zoom）、`overrides`（拖移節點座標）與手勢 refs | `useGraphViewport`（由 `GraphEngineSvg` 持有） | 僅存於元件記憶體；`GraphEngineSvg` 因 `key` 變動 remount 時全部重置回 `initialViewport` |
| Local Storage State | 畫布顯示偏好（`alwaysShowNames`、`edgeDetailMode`、`showRisk`、`allowNodeDrag`、`allowMultiSelect`、**[🆕 v1.4]** `attackerCount`） | `useCanvasPreferences` | `localStorage`（key `pokemon-gym:canvas-preferences:v2`，不升版；缺欄位／非法值逐欄退回預設） |
| Derived State（Render 計算） | `matchup`、`filteredRoster`、`ambientColors`、`stage`、**[🆕 v1.4]** `graphWidth`、`initialViewport`、`viewModel`（欄式座標） | `useGymWorkspace`／`GraphEngineSvg` | 直接於 render 由純函式推導，不使用 `useEffect` |

### 6.2 畫面狀態處理

| 畫面狀態 | 觸發條件 | 負責元件 | 呈現與行為 |
| -------- | -------- | -------- | ---------- |
| `empty`（舞台） | 無 `?d=` 或所有 ID 皆無效／不可守衛（`canDefendGym === false`） | `CounterGraphStage` → `GraphStageEmpty` | 顯示「選擇 1～6 隻防守寶可夢」與「新增」按鈕；`CanvasControls` 停用 |
| `loading`（舞台） | `<Suspense>` 解析中或 `?state=loading`（僅開發環境） | `GymWorkspaceSkeleton` / `GraphStageLoading` | 顯示「正在取得推薦...」與佔位骨架；`CanvasControls` 停用 |
| `error`（舞台） | `?state=error`（僅開發環境）或資料異常 | `CounterGraphStage` → `GraphStageError` | 顯示錯誤訊息與「重試」按鈕；點擊重試清除異常狀態 |
| `ready`（舞台） | 至少 1 隻有效可守衛寶可夢 | `CounterGraphStage` → `GraphEngineSvg` | **[🆕 v1.4]** 顯示推薦打手（最多 N 隻，N 為偏好 6／12／18／24，預設 12，原「最多 4 隻」取消；不足 N 時顯示實際數量，不補空節點；多欄交錯排列，初始視角僅第 1 欄＋守衛）、**[🆕 v1.3]** 含 Mega／Primal／特殊／上榜精選 Shadow，依 `popularAttackerRank` 與暗影戰力補正排序，前 100 名節點左上角顯示 `.glass-tinted` 星號徽章、守衛節點與 5 級中文標籤；未覆蓋守衛以節點虛線外框標示 |
| **[🆕 v1.4]** `ready`（打手少於所選數量） | `matchup.attackers.length < attackerCount` | `GraphEngineSvg` | 僅顯示實際數量；欄數依實際數量計算（如 5 隻為單欄 5 隻垂直置中）；無錯誤、無空節點（正常成功結果） |
| **[🆕 v1.4]** `ready`（已拖離初始視角） | 玩家 pan／zoom 使 `viewport` 偏離 `initialViewport` | `GraphEngineSvg` | 顯示其他欄；守衛可能部分或全部移出畫面（已接受）；以重置視角、數量變更、守衛增刪或恢復預設值（remount）回復；SD 不新增「已偏離」指示 UI |
| 搜尋無結果（彈窗） | `filteredRoster.length === 0`（含搜尋神獸／Mega／Shadow 名稱） | `DefenderPickerDialog` | 顯示「找不到符合『關鍵字』的寶可夢」（僅在 `filteredRoster.length === 0` 時，由 `DefenderPickerBody` 以 `filterPokemonRoster(GYM_NON_DEFENDABLE_ROSTER, query)` 比對；若命中則於同一空狀態內顯示標題「符合『關鍵字』的寶可夢都不能當道館守衛」與一行規則說明，不另設提示列），保留排序切換器、`僅最終進化` 開關、`draftSelectedIds` 與「清除搜尋」鈕 |
| 圖片降級（局部） | `spriteUrl` 載入失敗 | `PokemonSprite` | 顯示 `ImageOff` 佔位圖示與屬性漸層底色，不阻斷選取與計算，不影響 `常見`／星號徽章呈現 |

---

## 7. 表單、驗證與使用者輸入處理

本功能不涉及複雜表單提交，僅包含「守衛搜尋輸入框」、「守衛多選草稿」與「排序切換器／進化階級開關」。**[🆕 v1.4]** 另新增設定彈窗內的「打手數量」單選下拉（非表單送出，變更即時生效）。

- **搜尋關鍵字正規化**：`filterPokemonRoster` 對輸入字串執行 `.trim().toLowerCase()`，支援比對：
  - `pokemon.zhName.toLowerCase().includes(q)`（含地區型態前綴，如「阿羅拉」、「伽勒爾」、「洗翠」、「帕底亞」）
  - `pokemon.enName.toLowerCase().includes(q)`（如 `"Dragonite"`、`"alola"`）
  - `pokemon.id.includes(q)`
  - `pokemon.types` 之英文 ID 與 `POKEMON_TYPE_META[typeId].zhName`（如 `"dragon"` 或 `"龍"`）
- **搜尋放寬與進化開關互動規則**：
  - 輸入來源已預先限制為 `GYM_DEFENDABLE_ROSTER`（`canDefendGym === true`），故任何搜尋詞皆不會帶出不可守衛神獸、Mega、Primal 或 Shadow。
  - 當 `q.length > 0` 時忽略 `onlyFinalEvolution` 限制，讓玩家即使在開關開啟狀態下也能搜出「皮卡丘」、「鯉魚王」並勾選（開關視覺保持不變）；清空搜尋框後立即恢復開關過濾。
- **行動端輸入保護**：搜尋框字級依 `docs/style-guide.md` 與 `docs/code-style-guide.md` 規範，手機版行動端維持 `16px`（`sm` 以上縮小）防止 iOS Safari 自動縮放頁面。**[🆕 v1.4]** 「打手數量」原生 `<select>` 同樣適用此規範（行動端字級 16px）。
- **守衛數量、資格與去重驗證**：
  - `parseDefenderIdsParam` 依 `GYM_DEFENDABLE_ID_SET` 過濾無效或不可守衛 ID（如 `/?d=mewtwo,blissey` 或夾帶 Mega／Shadow ID 僅還原 `blissey`，`/?d=pikachu,blissey` 兩者皆還原）、去除重複項並限制最多 `MAX_DEFENDERS = 6` 隻。
  - `toggleDefender` 同步以 `GYM_DEFENDABLE_ID_SET.has(id)` 把關。
  - `DefenderPickerDialog` 達 6 隻上限時停用未選卡片（搭配 `not-disabled:hover` 避免停用狀態出現 hover 視覺）。
- **[🆕 v1.4] 打手數量輸入驗證**：
  - 下拉僅提供 `ATTACKER_COUNT_OPTIONS` 四個選項，無自由輸入；`onChange` 以 `Number(value)` 轉換後經 `isAttackerCount` 驗證，失敗則忽略（防禦性，正常不會發生）。
  - 讀取端（`parseStoredPreferences`）再次以 `isAttackerCount` 驗證儲存值，缺欄位、字串型別（`"12"`）、非選項數值（`0`、`10`、`30`）、`null` 皆退回 `12`。
  - 打手數量不寫入 URL `?d=`，`buildGymUrl`／`parseDefenderIdsParam` 不修改（SA 不包含範圍）。
  - **a11y**：`<select>` 以 `<label htmlFor>` 提供可及名稱「打手數量」，鍵盤與螢幕閱讀器使用原生行為；所在 Radix `Dialog` 之焦點管理與 `Escape` 關閉維持（e2e `E2E-04` 依賴 `Escape` 關閉）。

---

## 8. 錯誤處理、權限呈現與復原機制

### 8.1 前端執行期錯誤處理

- **無效、過時或不可守衛 `?d=` 參數**：靜默過濾不合法、已移除或 `canDefendGym === false`（含神獸、Mega、Primal、Shadow）之 ID，僅還原合法守衛；若過濾後為空則優雅降級至 `empty` 狀態。
- **圖片 CDN 載入失敗**：由 `PokemonSprite` 透過 `failedSrc` state 隔離單張錯誤，顯示佔位圖示與屬性漸層背景。
- **非預期例外**：交由 Next.js App Router 既有機制與 `GraphStageError`「重試」按鈕復原。
- **[🆕 v1.4] 偏好相關**：
  - 儲存值缺打手數量或非法：退回 `12`，不報錯、不清除其他偏好。
  - 儲存 JSON 損毀：沿用既有行為，整份退回預設（含 `12`）。
  - `localStorage` 寫入失敗（隱私模式／額度）：沿用既有行為（吞錯、不更新快照），下拉維持原值、不顯示錯誤（SA Q4 決議：沿用現況）。
  - 數量切換使已聚焦節點移出名單：`resetView()` 清空 `lockedNodeIds`（取消聚焦）。
  - 遠欄連線穿過近欄節點、拖到最左守衛離開畫面：已接受限制，復原方式為「重置視角」。

### 8.2 離線同步腳本錯誤保護

- **核心資料源（`pvpoke`／PokéAPI）不可用或 Schema 異常**：包含網路逾時、HTTP 非 2xx、JSON/GraphQL 格式錯誤、缺少必要欄位（含 `canDefendGym`、`isFinalEvolution` 非 boolean）或過濾後筆數為 `0`，腳本立即清理 `.tmp` 並以非零結束碼（`exit 1`）中止，**不寫入、不覆寫既有的 `src/data/pokemon-roster.json`**。
- **[🆕 v1.3] GO Hub 排行榜源不可用或解析不足降級保護**：
  - 若 `db.pokemongohub.net` 請求失敗、逾時、HTML 改版導致擷取之有效守衛少於 `30` 隻或有效打手少於 `60` 隻，腳本自動輸出 `console.warn` 進入降級保護模式：**完整保留 repo 既有 `src/data/gym-meta.json` 快照而不以空值覆蓋**，確保離線同步、圖鑑更新與 CI 建置不中斷。
  - 若初次同步時 `src/data/gym-meta.json` 尚不存在且 GO Hub 取得失敗，則無法降級，腳本以 `exit 1` 中止並提示須有網路存取 GO Hub 或預先提供快照。
- **部分型態缺圖**：不中斷同步，依序降級至 `home.front_default` 或原種 `dexId` `official-artwork`（Shadow 則優先對齊對應非暗影型態圖資），並輸出 `console.warn` 供維運者於 log 追蹤。

### 8.3 權限呈現

本工具免登入、無角色權限區分；GitHub Actions 僅具 `contents: write` 與 `pull-requests: write` 最小權限，嚴格禁止直接 push `main`。

---

## 9. 第三方服務、即時連線或外部跳轉整合

- **執行期**：無第三方即時連線、無 WebSocket、無外部 API 呼叫（僅瀏覽器依 `spriteUrl` 載入 PokéAPI GitHub Raw CDN 靜態圖片）；Meta 榜單完全靜態化於 `src/data/gym-meta.json` 並由 `src/lib/gym-meta.ts` 讀取，執行期絕不請求 `db.pokemongohub.net`。**[🆕 v1.4]** 本次無任何新增第三方服務。
- **離線同步階段**：
  - `pvpoke/pvpoke`（MIT 授權）：透過 GitHub Raw URL 取得靜態 JSON（含 `tags`、`released`、`baseStats`、`types`）。
  - PokéAPI GraphQL v1beta2：透過公開免金鑰 GraphQL 端點批次查詢 `language_id = 4` 繁中名稱、圖片路徑（含 Mega／Primal／特殊型態）、`is_legendary`、`is_mythical` 與 `evolves_from_species_id`。
  - **[🆕 v1.3]** Pokémon GO Hub Database（`https://db.pokemongohub.net/best/gym-defenders`、`https://db.pokemongohub.net/best/raid-attackers`）：僅於離線 `pnpm sync:pokemon` 階段抓取最新前 50 名守衛與前 100 名打手，寫入 `src/data/gym-meta.json` 並驅動精選 Shadow 收錄。
  - **[🆕 v1.3]** GitHub Actions：`.github/workflows/sync-pokemon.yml` 每週自動執行 `pnpm sync:pokemon`，檢查 `src/data/pokemon-roster.json` **與 `src/data/gym-meta.json`** 是否有差異，僅於有差異且通過 `format:check`、`tsc --noEmit`、`lint`、`build` 後，自動 `git add` 兩份靜態檔並開立 PR（嚴格遵守禁止直接 push `main` 規範）。

---

## 10. 效能、可及性、響應式與使用體驗考量

1. **靜態資料壓縮體積與合理 bundle 規模**：
   - `src/data/pokemon-roster.json` 僅保留前端必要之 13 個欄位，不收錄招式表、敘述文字或完整進化樹結構；**[🆕 v1.3]** 納入 Mega、Primal、特殊型態與 GO Hub 前 100 名精選 Shadow（僅 ~110 筆增幅，避免收錄全部 1,000+ 未上榜暗影複本），預估 gzip 體積約 `45–50 KB`（`gym-meta.json` 約 `< 1 KB` gzip），整體維持極輕量靜態 bundle 規模。
   - 同步腳本完成後計算並印出 `pokemon-roster.json` 與 `gym-meta.json` 的 raw size 與 `zlib.gzipSync` 壓縮後大小。
2. **千筆彈窗清單渲染效能**：
   - `DefenderPickerDialog` 採零套件固定行高 Grid 虛擬視窗（`use-virtual-grid.ts`，每列固定 `132px` 卡片 + `10px` gap、`overscan = 8` 列、`ResizeObserver` 動態對齊 2/3 欄），使 DOM 數量恆定穩定，捲動至清單深處無累計 lag；搭配複合 `resetKey`（`` `${searchQuery}|${sortMode}|${onlyFinalEvolution}` ``）自動回頂與 `Set` / `Map` O(1) 榜單／勾選查詢，切換排序與開關即時反應無掉幀，同時於搜尋框下方提供已選縮圖 `×` 快速移除列。
3. **React Compiler 相容**：
   - 嚴守 `next.config.ts` `reactCompiler: true` 規範，不手寫 `useMemo`、`useCallback` 與 `React.memo`。
4. **JavaScript 浮點數精度保護**：
   - `1.6 * 1.6` 在 IEEE-754 浮點數中為 `2.5600000000000005`，`0.625 * 0.625` 為 `0.390625`。所有相剋門檻判斷採區間比較（`>= 2.5`、`>= 1.5`、`>= 0.9`、`>= 0.55`），禁止直接以 `=== 2.56` 比對。
5. **可及性與 Liquid Glass 規範**：
   - 維持 `DefenderPickerDialog` `aria-live="polite"` 筆數播報、搜尋框行動端防放大字級、按鈕觸控面積與 4 層 `backdrop-filter` 預算不變；`常見` 標籤與節點星號徽章僅使用 `.glass-tinted` 非模糊材質（不增加 `backdrop-filter` 層數），排序切換鈕使用 `aria-pressed`、進化篩選開關使用 `Switch` 原語並關聯 `<label>`，卡片與節點皆不因 Mega／Primal／暗影較長名稱產生遮擋或佈局溢出（卡片名稱截斷維持固定 `132px` 高度）。
6. **[🆕 v1.4] 多欄畫布渲染效能**：
   - 最壞情況 24 隻打手 × 6 守衛 = 最多 144 條剋制線，加上反打風險虛線最多再 144 條（共約 288 個 `<path>`）以 SVG 直接渲染，**不做虛擬化**（SA 9）。座標與路徑皆為單次 render 內純計算（`computeGraphViewModel` O(邊數)），拖移節點時僅重算受影響的 `positionOverrides` 並重 render，維持現況模式。
   - 驗證方式：Chrome DevTools Performance 於 24 隻＋6 守衛＋顯示風險線情境下拖移畫布與縮放，不得出現明顯掉幀；若實測卡頓，優先評估降低閒置連線不透明度之 CSS 成本，而非引入虛擬化（需另案確認）。
   - pan／zoom 僅更新容器 `transform`，不重算座標；`GraphEngineSvg` remount 發生在低頻操作（數量變更、守衛增刪、重置視角）。
   - 舞台 `minHeight` 恆為 536；行動端（375px 寬）以 `overflow-hidden` 內部平移，不產生頁面橫向捲軸（須驗證）。
7. **[🆕 v1.4] 響應式與初始視角一致性**：初始視角偏移僅取決於欄數（`graphWidth`），與舞台寬度無關，手機、平板（548px）、桌機（932px）皆只呈現「第 1 欄＋守衛」340px 區塊且置中；窗口縮放時不需重算。

---

## 11. 測試策略與驗收對應（選用）

### 11.1 靜態與建置檢查（必跑）

依專案規範，實作完成後必須以退出碼 `0` 通過：

1. `pnpm sync:pokemon`（含確認 `pokemon-roster.json` 與 `gym-meta.json` 產出與 body 統計；**[🆕 v1.4]** 本次未改動同步腳本，可略過重新同步，但若執行不得造成 diff 噪音）
2. `pnpm format:check`
3. `pnpm exec tsc --noEmit`
4. `pnpm lint`
5. `pnpm build`
6. **[🆕 v1.4]** e2e：`pnpm test:e2e`（`package.json` 之 `playwright test`；既有 `E2E-01`～`E2E-04` 須全數通過，新增 `E2E-05` 通過）。e2e 不納入任何標籤文字對齊（置中、換行、遮擋）驗證。

### 11.2 業務規則與驗收對應

| 驗收標準 | 驗證方式 |
| -------- | -------- |
| **[🆕 v1.3]** GO Hub 權威榜單自動同步與快照降級 | 執行 `pnpm sync:pokemon`，檢查 `src/data/gym-meta.json` 具備 `commonDefenderIds`（50 筆且全數 `canDefendGym === true`）與 `popularAttackerIds`（最多 100 筆且全數存在於 `pokemon-roster.json`）；以無效 `GO_HUB_DEFENDERS_URL` 測試驗證腳本印出警告並保留既有 `gym-meta.json` 不歸零、不覆寫 |
| **[🆕 v1.3]** 型態擴充（Mega / Primal / 特殊型態 / 精選 Shadow） | 檢查 `pokemon-roster.json` 收錄 `rayquaza_mega`、`mewtwo_mega_x`、`mewtwo_mega_y`、`groudon_primal`、`kyogre_primal`、`kyurem_black`、`kyurem_white`、`necrozma_dawn_wings`、`necrozma_dusk_mane`、`zacian_crowned_sword`、`zamazenta_crowned_shield`、`landorus_therian` 及上榜 `*_shadow`（如 `mewtwo_shadow`），皆具正確屬性、繁中名、Sprite 與 `isFinalEvolution: true`、`canDefendGym: false`；未上榜之一般暗影（如 `rattata_shadow`）仍未收錄 |
| **[🆕 v1.3]** `canDefendGym` 與 5 種一般型態分支進化覆寫 | 檢查同步產物：`mewtwo`、`rayquaza_mega`、`mewtwo_shadow`、`kyurem_black` 之 `canDefendGym === false`；`meltan`、`melmetal`、`blissey`、`pikachu` 之 `canDefendGym === true`；`farfetchd`、`mr_mime`、`corsola`、`linoone`、`qwilfish` 一般型態之 `isFinalEvolution === true`；`yamask`（一般與伽勒爾皆為 `false`）、`farfetchd_galarian`、`linoone_galarian`、`chansey` 之 `isFinalEvolution === false` |
| 守衛選角神獸過濾、前 50 名置頂、排序切換、進化開關與搜尋例外 | 於 `/` 開窗確認搜尋「超夢」、「超級烈空坐」、「暗影」皆查無結果，搜尋「美錄坦」可找到；預設 `常見優先` 前排見來自 `gym-meta.json` 的前 50 名常見守衛（附 `常見` 標籤）且維持 `132px` 卡片與流暢虛擬滾動；切換 `圖鑑編號` 依 `dexId`＋型態順序升冪；開啟 `僅最終進化` 下輸入「皮卡丘」或「鯉魚王」仍可找到並勾選；關閉開關顯示全部可守衛角色 |
| 彈窗狀態記憶與 URL `?d=` 邊界處理 | 於 `/` 將排序切為 `圖鑑編號` 或關閉 `僅最終進化`，輸入搜尋詞後關閉彈窗再重開，確認搜尋詞清空但排序與開關狀態保留；造訪 `/?d=mewtwo,blissey` 或夾帶 Mega／Shadow ID 僅還原 `blissey`，造訪 `/?d=pikachu,blissey` 同時還原兩者 |
| **[🆕 v1.3]** 推薦打手順位（GO Hub Top 100＋暗影戰力補正）與星號徽章 | 測試輸入 `blissey` 或弱超能力／弱龍守衛，確認排除 `slaking`、`machop`；同覆蓋數與分數下，`popularAttackerRank` 排前者勝出（Top 100 內依 `0..99` 順位且一律優於 100 名外）；暗影打手於 `getAttackerPowerScore` 套用 `1.2x` 攻／`5/6` 防計算；屬於前 100 名之推薦打手節點左上角顯示 `.glass-tinted` 星號徽章 |
| Pokémon GO 倍率、5 級中文標籤與反打風險 | 驗證快龍（龍／飛行）被冰系標示「雙重絕佳」、幸福蛋（一般）被格鬥標示「效果絕佳」且幽靈系不會出現 `0x`；畫面無任何 `2x`/`4x`/`1.6x` 字樣；反打達 `1.6` 以上顯示虛線與「反打 效果絕佳／雙重絕佳」 |
| **[🆕 v1.4]** 打手數量下拉：選項、預設與持久化 | e2e `E2E-05`：開啟「畫布顯示設定」，`getByRole("combobox")`（以 `e2eTargets.labels.attackerCountSelect` 定位）選項值為 `6`、`12`、`18`、`24`；預設值為 `12`；`selectOption("6")` 後重新整理 (`page.reload()`) 再開啟，值仍為 `6`（僅斷言數值，不對標籤文字做斷言） |
| **[🆕 v1.4]** 數量改變節點數（資料驅動） | e2e `E2E-05` 延伸（建議）：以預載 `charizard` 守衛，選 `6` 時舞台 `button` 數量 ≤ 7（6 打手＋1 守衛），選 `24` 時大於選 `6` 時之數量；若測試不穩定（取決於圖鑑資料）可降級為僅驗證選項與持久化 |
| **[🆕 v1.4]** 既有 e2e 相容 | `E2E-01`～`E2E-04`（含 `E2E-03` 推薦打手節點、`E2E-04` `nodeButtons.last()` 點擊守衛節點出現 pill）全數通過；`last()` 為守衛節點（`atk:` 節點先於 `def:` 節點輸出），位於初始視角內，不受多欄影響 |
| **[🆕 v1.4]** 欄式排列與視角（手動／目視驗收） | 開發環境選 `blissey` 等守衛，逐一切換 6／12／18／24：確認欄人數 `6`／`6,5,1`／`6,5,6,1`／`6,5,6,5,2`；單欄時整欄垂直置中；12 隻時第 3 欄 1 隻位於中心偏上且不與第 2 欄並排；初始畫面僅見第 1 欄＋守衛且置中（於 375px 手機、548px 平板、932px 桌機寬度皆一致）；往左拖移可見其餘欄；點「重置視角」回初始（含縮放與拖移節點歸位）；新增／移除守衛、改數量、恢復預設值皆回初始並取消聚焦；打手少於 N 時（如單一守衛選 24）僅顯示實際數量；24 隻＋風險線開啟拖移縮放順暢 |
| **[🆕 v1.4]** 舊偏好相容 | 於 DevTools 手動寫入 `pokemon-gym:canvas-preferences:v2` 為舊格式（無 `attackerCount`）與非法值（`"attackerCount":10`、`"12"`），重新整理後下拉顯示 `12` 且其他 5 項偏好保留 |

> **單元測試說明（[🆕 v1.4]）**：專案目前無單元測試框架（僅 Playwright e2e），SA 明訂「不於 e2e 以外引入新測試框架」，故欄式座標與 `splitAttackerColumns` 等純函式不新增單元測試檔；以 `pnpm exec tsc --noEmit` 型別保證加上上列目視驗收與 e2e 覆蓋。若 implementer 需暫時驗算，可於本機以一次性腳本驗證，不納入 repo。

---

## 12. 實作順序與高風險設計點

### 12.1 建議實作順序

1. **擴充全站型別與格式化例外**：
   - 更新 `src/types/pokemon.ts`：擴充 `PokemonForm`（納入 `"mega" | "primal" | "shadow" | "special"`）、新增 `POKEMON_FORM_ORDER` 與 `GymMetaData`。
   - 更新 `.prettierignore`：加入 `src/data/gym-meta.json`。
2. **升級離線同步腳本並產出靜態圖鑑與 GO Hub 榜單**：
   - 更新 `scripts/sync-pokemon.mjs`：
     - 實作 `db.pokemongohub.net/best/gym-defenders` 與 `/best/raid-attackers` 抓取、slug 到 PvPoke `speciesId` 映射與最小名次降級保護。
     - 擴充 `POKEAPI_QUERY`、新型態分類（Mega、Primal、特殊型態、`goHubTopShadowIds` 精選 Shadow）、繁中名稱對照表、Sprite 對應（含 Shadow 複用原非暗影圖資）與 `deriveCanDefendGym` / `deriveIsFinalEvolution`（確認 `NORMAL_FORM_FINAL_OVERRIDES` 僅為 5 種）。
     - 原子寫入 `src/data/pokemon-roster.json` 與 `src/data/gym-meta.json`。
   - 執行 `pnpm sync:pokemon` 並檢查產出筆數、warning 數量、GO Hub 映射覆蓋率與 gzip 體積。
3. **升級靜態 Meta 模組與推薦引擎**：
   - 更新 `src/lib/gym-meta.ts`：改為讀取 `@/data/gym-meta.json`，匯出 `POPULAR_ATTACKER_RANK_MAP`，並升級 `getAttackerPowerScore` 套用 `form === "shadow"` 的 `1.2x` 攻擊／`5/6` 防禦倍率。
   - 更新 `src/app/_lib/matchup-engine.ts`：於 `computeGymMatchups` 導入 `popularAttackerRank` 比較（修正 `Infinity` 安全比對）；於 `filterPokemonRoster` `sortMode === "dex"` 補齊 `POKEMON_FORM_ORDER` 確定性次序。
4. **更新自動化排程與資料層文件**：
   - 更新 `.github/workflows/sync-pokemon.yml`：diff 檢查與 `git add` 同時涵蓋 `src/data/pokemon-roster.json` 與 `src/data/gym-meta.json`。
   - 更新 `docs/data-layer-guide.md`：記錄新型態分類、GO Hub 同步流程、`gym-meta.json` 與暗影倍率規則。
5. **執行全量驗證與首頁實測**：
   - 依序執行 `pnpm sync:pokemon`、`pnpm format:check`、`pnpm exec tsc --noEmit`、`pnpm lint`、`pnpm build`，並啟動 `pnpm dev` 驗證首頁 `/` 選角彈窗（前 50 名置頂、`常見` 標籤、虛擬滾動）、URL `?d=` 邊界過濾與推薦打手 Top 100 順位／星號徽章。
6. **[🆕 v1.4] 打手數量與多欄畫布（本次 change，建議順序，上列 1～5 為先前版本已完成之基礎）**：
   1. 新增 `src/app/_lib/attacker-count.ts`（常數、型別、型別守衛）。
   2. 更新 `src/app/_types/gym.ts`（`CanvasPreferences.attackerCount`）與 `use-canvas-preferences.ts`（預設值、逐欄驗證；key 不升版）。此時 `tsc` 會在所有建構 `CanvasPreferences` 之處報錯，一併修正。
   3. 更新 `matchup-engine.ts`（`maxAttackers` 預設值）與 `use-gym-workspace.ts`（傳入 `preferences.attackerCount`；包裝 `updatePreference`／`resetPreferences`；`replaceDefenders`／`clearDefenders` 呼叫 `resetView`）。先不動版面即可驗證「數量變更→節點數量變更」。
   4. 實作 `graph-geometry.ts` 欄式座標函式與 `graph-layout.ts`（固定高度、動態寬度、x 座標、`computeGraphWidth`、`GRAPH_BASE_WIDTH`）。
   5. 實作 `graph-viewport.ts` `computeInitialViewport`、`use-graph-viewport.ts` `initialViewport` 選項、`graph-engine-svg.tsx` 傳參與置中修正、`counter-graph-stage.tsx` 複合 key。
   6. 更新 `canvas-options-dialog.tsx`（下拉）。
   7. 新增 `E2E-05`（`e2e/attacker-count.spec.ts`）與 `e2e-targets.ts` 定位名稱。
   8. 跑全量驗證（11.1）與手動驗收（11.2），重點驗證 375px 寬、24 隻、風險線開啟與瀏覽器上一頁。

### 12.2 高風險設計點

1. **⚠️ `pvpoke` 非地區型態與特殊型態過濾邊界**：`pvpoke` `pokemon.json` 除了 `shadow`、`mega`、`primal` 外，還包含裝扮寶可夢（costume）、`duplicate`、`armored` 與多型態戰鬥型態。同步腳本必須以明確分類規則納入 `mega`、`primal`、`SPECIAL_FORM_META` 指定之強力特殊型態與 `goHubTopShadowIds` 上榜暗影，同時嚴格排除未上榜之 1,000+ 暗影複本與裝扮型態。
2. **⚠️ **[🆕 v1.3]** GO Hub Slug 與 `pvpoke` / PokéAPI 命名落差與尚未釋出條目**：
   - GO Hub URL slug（如 `646-Black`、`800-Dawn_Wings`、`888-Crowned_Sword`、`645-Incarnate_Shadow`、`555-Standard_Shadow`、`150-Mega_X`、`681-Shield_Form`）與 PvPoke `speciesId` 及 PokéAPI `pokemon.name`（如 `necrozma-dawn`、`zacian-crowned`）三者命名不同，須建立明確映射與規範化函式。
   - GO Hub 榜單偶有個別尚未於 `pvpoke` 實裝的條目（例如 `642-Therian_Shadow` 在 `pvpoke` 目前僅有 `thundurus_incarnate_shadow` 與 `thundurus_therian` 而無 `thundurus_therian_shadow`）：映射時若不存在於 `pvpoke` `released === true` 索引須安全略過並印出 `console.warn`，確保整體同步與排名門檻檢核不被單一條目卡死。
3. **⚠️ **[🆕 v1.3]** GO Hub 網站連線或改版降級保護**：外部網站可能遭遇短暫 429/5xx、逾時或 HTML 改版，因此最小名次門檻檢核（如 `commonDefenderIds.length >= 30 && popularAttackerIds.length >= 60`）與「失敗時完整保留既有 `src/data/gym-meta.json` 快照、不寫空陣列」為關鍵防護；同時在 GO Hub 失敗時從既有 `gym-meta.json` 擷取 `_shadow` ID 作為 `goHubTopShadowIds` 後備，避免離線跑 `sync:pokemon` 誤刪既有上榜暗影打手。
4. **⚠️ IEEE-754 浮點數誤差與 `Infinity` 排名比較**：
   - 相剋門檻必須維持區間判斷（`>= 2.5`、`>= 1.5`）。
   - **[🆕 v1.3]** `computeGymMatchups` 比較 `popularAttackerRank` 時，未進前 100 名者預設為 `Infinity`，不可直接寫 `a.rank - b.rank` 依靠 `NaN` falsy 降級，應顯式判斷 `if (rankA !== rankB) return rankA - rankB`（同為 `Infinity` 時回傳 `0` 交由 `powerScore` 決勝）。
5. **⚠️ `GraphEdgeViewModel.kind` 跨檔同步重構**：`counter-effective` 與 `counter-double` 跨 `gym.ts`、`graph-layout.ts`、`graph-svg-defs.tsx` 與 `graph-svg-layer.tsx` 維持一致。
6. **⚠️ `DefenderPickerDialog` 千筆手機端效能與虛擬視窗狀態**：維持 `width >= 440 ? 3 : 2`、`style.gridTemplateColumns` 單一控制、callback ref 重綁 `ResizeObserver`、禁 `set-state-in-effect`、固定 `132px` 卡片 + `<PokemonSprite priority />` 與 `reactCompiler: true`（禁止手寫 `useMemo` / `useCallback`）；`sortMode` 與 `onlyFinalEvolution` 必須留在 `useGymWorkspace` 並透過複合 `resetKey` 觸發回頂。
7. **⚠️ PokéAPI `evolves_from_species_id` 地區分支進化與 5 種一般型態覆寫**：
   - `NORMAL_FORM_FINAL_OVERRIDES` 固定為 **`farfetchd`、`mr_mime`、`corsola`、`linoone`、`qwilfish` 共 5 種**（排除 `yamask`），且僅對 `form === "normal"` 覆寫為 `true`。
   - `GYM_DEFENDER_WHITELIST`（`meltan`、`melmetal`）僅適用於其基礎型態，不放行 `mega` / `primal` / `shadow` / `special` 進入道館守衛池。
8. **⚠️ **[🆕 v1.3]** 暗影打手 Sprite 複用與重複警示控制**：PokéAPI 沒有獨立的 `-shadow` 圖資端點；`scripts/sync-pokemon.mjs` 解析 `form === "shadow"` 時必須直接複用對應非暗影型態（移除 `_shadow`）的 PokéAPI Pokemon 物件與繁中名稱，否則會造成大量無意義的降級警告或原種圖錯誤套用在地區暗影型態上。
9. **⚠️ `GraphHaloNode` `48×48px` 節點標籤與 `DefenderPickerDialog` 長名稱相容性**：納入 Mega（如「超級超級巨金怪／超級噴火龍X」）、Primal 與「奈克洛茲瑪（拂曉之翼）」等較長名稱後，`DefenderPickerDialog` 卡片標題依賴截斷維持 `132px` 高度，舞台節點名稱膠囊維持置中不折行，左上角 `.glass-tinted` 星號徽章維持 `pointer-events-none` 不與 `x/N` 膠囊重疊。
10. **⚠️ [🆕 v1.4] 內容容器在「寬於舞台」時的置中失效**：現況 `mx-auto` 在內容寬度超過舞台時會退化為靠左對齊，使 `computeInitialViewport` 公式推導失效，初始畫面會偏右或偏左。必須改為保證內容中心恆等於舞台中心的置中方式，並以 375px、548px、932px 三種舞台寬度與 N = 6／12／24 交叉實測初始畫面是否僅顯示「第 1 欄＋守衛」且置中。縮放中心 `zoomAroundPoint` 以 `contentEl.offsetLeft + offsetWidth/2` 為準，置中方式變動後須再驗證滾輪／雙指縮放行為未跳動。
11. **⚠️ [🆕 v1.4] 自動重置依賴 remount，須避免漏觸發或過度觸發**：
    - 漏觸發：任何未走 `replaceDefenders`／`clearDefenders`／`updatePreference`／`resetPreferences`／`resetView` 的守衛或數量變更路徑（如瀏覽器上一頁、跨分頁 `storage` 事件），由 `GraphEngineSvg` 複合 `key` 兜底；`lockedNodeIds` 則依賴 `computeGraphViewModel` 既有過濾防呆，須在上一頁情境手測。
    - 過度觸發：`replaceDefenders` 僅在內容真正變動時呼叫 `resetView()`；`retry()`、開關彈窗、切換節點聚焦不得重置視角。
    - 注意 `resetView()` 一併清除 `overrides`（拖移節點座標）與 zoom（回應 SA Q5：重置視角會重置縮放）。
12. **⚠️ [🆕 v1.4] 偏好欄位新增與 `localStorage` 相容**：`key` 不升版（見 1.2 第 9 點）；若 implementer 誤升版為 `v3` 會造成既有使用者其他偏好遺失，禁止。`parseStoredPreferences` 必須逐欄驗證 `attackerCount`，不可因該欄非法而整份退回預設。寫入失敗不報錯（沿用既有行為）。
13. **⚠️ [🆕 v1.4] 欄距、名稱膠囊與 `oppositeBadges` 重疊（SD 提案值 `COLUMN_PITCH_X = 120`）**：聚焦時鄰居節點右側會出現 `oppositeBadges`，`showName` 名稱膠囊（含長名稱如 Mega／Primal）亦可能橫向超出 48px；遠欄交錯後相鄰欄 y 距離僅約 42px。須以 24 隻、`alwaysShowNames` 開啟與 `edgeDetailMode = node-badge` 實測是否嚴重遮擋；若不足由 implementer 調整欄距（需同步更新 12.2 此項與 `computeGraphWidth` 常數，初始視角公式不變）。**⚠️ 給 Implementer：本次涉及畫布版面，無設計稿；請嚴格依 SA／本 SD 規則（欄容量、交錯、固定高度、340px 初始區塊）實作，欄距與樣式細節以實測與 `docs/style-guide.md` 為準，絕對禁止腦補額外視覺元素（如欄位標題、頁碼、小地圖）。**
14. **⚠️ [🆕 v1.4] 舞台高度固定為 536 的版面影響**：舊版高度為 `max(360, max(攻,守)*82+44)`；新版恆為 536，小陣容舞台變高、守衛欄間距拉開。須確認 `CounterGraphStage` 外層容器、`flex-1`／`minHeight` 與頁面其他區塊於手機視窗不產生非預期捲動或截斷。
15. **⚠️ [🆕 v1.4] 144（最壞約 288）條 SVG 路徑效能**：不做虛擬化；須實測 24 隻＋6 守衛＋風險線。pan／zoom 僅改 `transform`；節點拖移（`allowNodeDrag`）每次 pointer move 重算 `computeGraphViewModel`，若在 24 隻情境卡頓，可先與人工確認是否接受，再另案優化（不得擅自引入虛擬化或新套件）。
16. **✅ [🆕 v1.4] 最後一欄格位規則（Q2，人工已確認維持現行規則，不加特例）**：起始格 `floor((c - m)/2)` 於 `c = 5` 且 `m = 1`（如 N = 7、13 之類使最後一欄落在容量 5 的欄）時會落在該欄正中心；SA 規則「最後一欄不足整欄時不置於正中央」在此邊界與規則本身互相牴觸（但仍與相鄰欄交錯不並排）。SD 保留此一致規則；若人工要求此邊界也須偏上，需追加特例。**注意：N 僅可為 6／12／18／24，實際最後一欄 `m` 多數由「符合條件打手不足」產生（如 9 隻 → `6,3`，7 隻 → `6,1`），該邊界仍可能出現。**
17. **⚠️ [🆕 v1.4] 原生 `<select>` 視覺與主題**：原生控制項在各瀏覽器外觀不同，且專案無 Select 樣式先例；無設計稿。須確認於 Liquid Glass 暗色背景下選項清單可讀（iOS／Android 使用系統選單，桌機選單依瀏覽器）。如人工要求自訂樣式，改以 `radix-ui` Select 另案。

### 12.3 待澄清項目

**[🆕 v1.4]** 共 **3 項**（皆非阻擋，不影響開工；SD 已給出預設設計，實作後視覺確認即可）：

| 編號 | 優先級 | 內容 | SD 預設處理 | 需要誰確認 |
| ---- | ------ | ---- | ----------- | ---------- |
| Q1 | P1 | 遠欄連線穿過近欄節點的淡化細節 | ✅ 已決議（2026-11-30 人工）：加淡化。來源欄 index ≥ 2 的閒置連線不透明度 0.45，聚焦／高亮恢復 1，`isDimmed` 仍為 0.09（3.3 第 10 點） | 人工（視覺） |
| Q2 | P1 | 最後一欄不足整欄之精確格位 | 連續 `m` 格、起始 `floor((c-m)/2)`、單欄整欄置中（3.3 第 4、5 點）；`c=5, m=1` 邊界為正中心（12.2 第 16 點） | ✅ 已決議（2026-11-30 人工）：維持現行規則（選項 A），不加特例；`c=5, m=1` 落正中心視為可接受 |
| Q3 | P2 | 欄寬／欄距／總寬度數值 | `COLUMN_PITCH_X = 120`、`graphWidth = 340 + (欄數-1)*120`（3.3 第 7 點） | ✅ 已決議（2026-11-30 人工）：先用 120，之後視實測再調 |

**[🆕 v1.4] 已於 SD 決議（非待澄清）：** Q4 儲存失敗沿用現況（1.2 第 11 點）；Q5「重置視角」同時重置縮放與拖移節點位置（1.2 第 10 點，依 `key` remount 現況行為）；Q6 新增 `E2E-05`（11.2），範圍為選項／預設／持久化，節點數量斷言為可選。

**既有（v1.3 及以前）：** 無（所有產品行為、GO Hub 來源規則、型態擴充、5 種一般型態覆寫、暗影倍率補正與排行順位皆已於 `spec.md` 與 `sa.md` 釐清）。

---

## 13. 版本歷史

**文件版本歷史：**

| 版本 | 日期 | Change ID | 說明 |
| ---- | ---- | --------- | ---- |
| v1.0 | 2026-11-28 | `2026-11-28-pokemon-go-static-data-layer` | 初版發布（new 模式）。定義零 DB 靜態同步架構、離線同步腳本流程、GitHub Actions 每週 PR workflow、`PokemonCandidate` 領域型別、Pokémon GO 相剋引擎與 5 級中文標籤設計。 |
| v1.1 | 2026-11-28 | `2026-11-28-pokemon-go-static-data-layer` | 將 `DefenderPickerDialog` 清單效能方案升級為零套件固定行高 Grid 虛擬視窗（`use-virtual-grid.ts`），並新增搜尋框下方已選圖片 `×` 快速移除列與 `POKEMON_ROSTER_BY_ID` 索引。 |
| v1.2 | 2026-11-28 | `2026-11-28-pokemon-go-static-data-layer` | 依深度工程稽核與決議更新：修正虛擬視窗斷點（`width >= 440 ? 3 : 2`、`style.gridTemplateColumns` 單一控制）、callback ref 重綁、禁 `set-state-in-effect`、`h-[132px]` + `<PokemonSprite priority />`、單列水平捲動已選縮圖鈕、`.prettierignore` 排除靜態圖鑑 JSON，並明定保留反打 `-0.5` 扣分與關窗清空 `searchQuery`。 |
| v1.3 | 2026-11-29 | `2026-11-28-gym-meta-ranking-and-filtering` | 依最新 `spec.md`、`sa.md` 與既有實作完成升級（upgrade 模式）：1. 擴充 `src/types/pokemon.ts`（`PokemonForm` 納入 `mega`/`primal`/`shadow`/`special`、新增 `POKEMON_FORM_ORDER` 與 `GymMetaData`）。2. `scripts/sync-pokemon.mjs` 新增 GO Hub（`/best/gym-defenders` Top 50 與 `/best/raid-attackers` Top 100）抓取與 `src/data/gym-meta.json` 產出（含最小名次門檻與保留既有快照降級保護），擴充 Mega／Primal／特殊型態／上榜精選 Shadow 解析與繁中命名／Sprite 對齊，並維持 `NORMAL_FORM_FINAL_OVERRIDES` 固定 5 種（排除 `yamask`）。3. `src/lib/gym-meta.ts` 移除硬編碼清單改讀 `src/data/gym-meta.json`、匯出 `POPULAR_ATTACKER_RANK_MAP` 並為 `getAttackerPowerScore` 套用暗影 `1.2x` 攻／`5/6` 防倍率。4. `matchup-engine.ts` 升級打手排序為 `coveredCount` → `score` → `popularAttackerRank`（GO Hub 前 100 名 `0..99`）→ `powerScore` → `maxCp`，並為 `sortMode === "dex"` 補齊同 `dexId` 型態順序。5. 納入 `.prettierignore`、`.github/workflows/sync-pokemon.yml` 與 `docs/data-layer-guide.md` 同步更新，對接既有已完成之 `use-gym-workspace.ts`、`defender-picker-dialog.tsx` 與 `graph-halo-node.tsx` UI 契約。 |
| v1.4 | 2026-11-30 | `2026-11-30-configurable-attacker-count-layout` | 升級（upgrade 模式，依 `sa.md` v1.2）：推薦打手數量由固定 4 隻改為偏好可設（6／12／18／24，預設 12）。1. 新增 `src/app/_lib/attacker-count.ts`（選項／預設／型別守衛單一來源）。2. `CanvasPreferences` 新增 `attackerCount`；`use-canvas-preferences.ts` 新增逐欄驗證與預設，storage key 維持 `v2` 不升版（舊偏好相容）。3. `matchup-engine.ts` `computeGymMatchups` `maxAttackers` 預設改 `DEFAULT_ATTACKER_COUNT`，`use-gym-workspace.ts` 明確傳入偏好值，包裝 `updatePreference`／`resetPreferences` 並於守衛清單變動、清空、數量變更、恢復預設值時呼叫 `resetView()`。4. `graph-geometry.ts`／`graph-layout.ts` 新增欄式交錯座標（欄容量 `6→5→6→5…`、最後一欄格位規則、單欄置中）、固定高度 536、動態寬度 `340 + (欄數-1)*120`。5. `graph-viewport.ts`、`use-graph-viewport.ts`、`graph-engine-svg.tsx`、`counter-graph-stage.tsx` 新增 `computeInitialViewport`、`initialViewport` 選項與複合 remount key，並明定內容容器須在寬於舞台時仍置中。6. `canvas-options-dialog.tsx` 新增原生 `<select>`「打手數量」。7. 新增 `E2E-05`（`e2e/attacker-count.spec.ts`）與 `e2e-targets.ts` 定位名稱。8. 回應 SA Q1～Q6（3 項待人工確認、3 項已於 SD 決議）。既有第 1～13 章節內容全數保留。 |
