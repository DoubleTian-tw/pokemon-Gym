# Change Spec: 2026-11-28-gym-meta-ranking-and-filtering

## 目標模組
`data-layer`

## Mode
`upgrade`

## 需求描述
升級 Pokémon Gym 靜態資料層、守衛選角視窗與推薦打手引擎：在離線同步階段自動推導「可守衛道館（`canDefendGym`）」與「最終進化（`isFinalEvolution`）」欄位，搭配版控靜態道館 Meta 策展清單，讓選角視窗排除不可守衛神獸、預設「常見守衛置頂 + 坦度（Bulk）排序」並支援進化階級篩選與視覺標籤；同時升級打手推薦演算法，排除未進化與無普攻傷害陷阱角，採熱門打手加權與攻防平衡綜合戰力公式，提升實戰推薦精準度。

## 動機
UX 改善與領域精準度升級：
1. 目前選角清單依 `#1` 開始排序且混入不可放道館的傳說／幻獸與大量未進化初階角色，玩家在道館前尋找常見守衛耗時。
2. 目前打手推薦同分決勝僅看純 `baseAttack`，易推薦極端脆皮玻璃砲（如代歐奇希斯）或實戰無普攻傷害的陷阱角（如請假王）。

## 驗收標準（Acceptance Criteria）
- [ ] **同步腳本欄位推導**：執行 `pnpm sync:pokemon` 後，每筆 `PokemonCandidate` 皆含 `canDefendGym: boolean`（排除傳說／幻獸／究極異獸，白名單保留 `meltan`、`melmetal`）與 `isFinalEvolution: boolean`（依 PokéAPI `evolves_from_species_id` 推導，無進化單階角如卡比獸、拉普拉斯、吃吼霸皆為 `true`）。
- [ ] **守衛選角神獸過濾**：開啟守衛選擇彈窗時，不可放道館的神獸／幻獸／究極異獸（如超夢、洛奇亞、騎拉帝納）不出現在可選清單中；美錄坦與美錄梅塔正常顯示。
- [ ] **守衛排序切換與策展置頂**：彈窗提供 `常見優先`（預設）⇄ `圖鑑編號` 切換；`常見優先` 模式下，25–35 隻策展常見守衛置頂顯示（含白名單吉利蛋），其餘可守衛角色依 `Bulk = baseDefense × baseStamina` 由高到低排序；`圖鑑編號` 模式依 `dexId` 升冪排序。
- [ ] **未進化角篩選與搜尋例外**：彈窗提供 `僅最終進化` 開關（預設開啟），關閉搜尋詞時僅顯示 `isFinalEvolution === true` 與常見守衛白名單；**當搜尋框輸入關鍵字時不限制進化階級**，搜尋「皮卡丘」或「鯉魚王」仍可找到並勾選；手動關閉開關時則顯示所有可守衛角色。
- [ ] **彈窗狀態記憶**：關閉選角彈窗再重新打開時，保留本次頁面停留期間的「排序模式」與「僅最終進化」開關狀態，僅清空 `searchQuery`。
- [ ] **推薦打手升級（方案 B）**：推薦打手自動排除 `isFinalEvolution === false` 與黑名單陷阱角（如 `slaking`、`shedinja`）；在覆蓋守衛數與相剋分數相同時，優先推薦 40–60 隻策展熱門打手，並以綜合戰力指標 `baseAttack × (baseDefense × baseStamina)^0.25`（輔以 `maxCp`）決勝，實測超夢排於代歐奇希斯之前、不會推薦請假王或腕力。
- [ ] **視覺小標籤**：選角彈窗中的策展常見守衛卡片顯示精簡 `常見` 標籤（不影響固定高 `132px` 虛擬滾動佈局）；推薦打手若屬熱門打手清單則顯示對應視覺小標籤。
- [ ] **URL 邊界處理**：造訪 `/?d=mewtwo,blissey` 時自動過濾不可守衛的 `mewtwo`，僅還原 `blissey`；造訪 `/?d=pikachu,blissey` 時正常還原合法可守衛的 `pikachu` 與 `blissey`。
- [ ] **既有品質與建置驗證**：`pnpm format:check`、`pnpm exec tsc --noEmit`、`pnpm lint`、`pnpm build` 皆通過，且 `pokemon-roster.json` gzip 體積仍維持 `< 60KB`。

## 範圍（Scope）
### 包含
- `scripts/sync-pokemon.mjs`、`src/types/pokemon.ts`、`src/data/pokemon-roster.json`、`src/lib/pokemon-roster.ts`：新增 `canDefendGym`、`isFinalEvolution` 與合法守衛 ID Set。
- 新增靜態 Meta 策展模組（如 `src/lib/gym-meta.ts`）：維護 25–35 隻常見守衛清單、40–60 隻熱門實戰打手清單、打手黑名單與 Bulk／綜合戰力輔助函式。
- `src/app/_components/defender-picker-dialog.tsx`、`src/app/_hooks/use-gym-workspace.ts`：整合神獸過濾、排序切換器、`僅最終進化` 開關（含搜尋例外與同頁狀態記憶）與 `常見` 視覺標籤。
- `src/app/_lib/matchup-engine.ts` 與打手呈現元件：套用方案 B 排序演算法與熱門打手視覺標籤。
- 更新 `docs/data-layer-guide.md` 記錄新欄位與策展清單維護規範。

### 不包含（Out of Scope）
- 導入完整寶可夢招式表（Fast / Charged Move Pool）與招式 DPS 模擬計算
- 超級進化（Mega）、原始回歸（Primal）、暗影（Shadow）形態收錄
- 串接外部攻略網站爬蟲或動態排名 API
- 使用者自訂常用名單、收藏隊伍或跨工作階段（localStorage / 後端）持久化設定
- `/pokedex` 獨立圖鑑頁面實作

## 連動模組
- `data-layer`（主模組）：擴充靜態資料契約、同步腳本與查詢模組。
- 首頁 `/` 道館對戰工作區（`src/app/_components/`、`src/app/_hooks/`、`src/app/_lib/`）：守衛挑選彈窗 UI、URL 守衛驗證、相剋推薦引擎與打手節點標籤。

## 非功能性需求
- **效能**：`src/data/pokemon-roster.json` 經 gzip 壓縮維持 `< 60KB`；選角視窗維持零依賴固定高度（`132px`）虛擬網格渲染，切換排序與開關即時反應無掉幀；排序與過濾不造成額外網路請求。
- **安全**：維持零 DB、零執行期外部 API、零新增 `src/app/api/` Route Handlers；不讀取任何機密檔案。
- **相容性**：相容 iOS Safari、Android Chrome 與桌面瀏覽器；既有合法分享網址 `/?d=...` 向下相容，僅過濾原本即違規的不可守衛神獸 ID。

## 參考資料
- 既有 SA：`docs/features/data-layer/data-layer-sa.md`
- 既有 SD：`docs/features/data-layer/data-layer-sd.md`
- 相關模組：首頁 `/` 道館對戰工作區（`src/app/_components/`、`src/app/_hooks/`、`src/app/_lib/`）
