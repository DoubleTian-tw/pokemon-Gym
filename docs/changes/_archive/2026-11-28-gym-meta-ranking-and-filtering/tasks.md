# Change Tasks: 2026-11-28-gym-meta-ranking-and-filtering

> 由各 stage 的 subagent 在執行時填寫，或由用戶手動拆解。

## SA 階段
- [x] 核對最新 `spec.md`、既有 `docs/features/data-layer/data-layer-sa.md`（upgrade 模式基底）與現行程式碼實作
- [x] 產出完整升級版 `sa.md`（納入 GO Hub Top 50／Top 100 `gym-meta.json` 離線同步與降級、Mega／Primal／特殊型態／精選 Shadow 收錄、暗影戰力倍率與排行順位規則，並修正 `yamask` 等舊矛盾）
- [x] 產出 `handoff/sa-output.md` 交接給 `sd-writer`（待確認項目 0 項）

## SD 階段
- [x] 依 `docs/features/data-layer/data-layer-sd.md`（605 行）採 upgrade 模式擴充產出完整 `sd.md`（v1.3），納入 GO Hub Top 50／Top 100 同步與 `src/data/gym-meta.json` 快照降級、Mega／Primal／特殊型態／精選 Shadow 收錄與 Sprite／命名對齊、`getAttackerPowerScore` 暗影 `1.2x` 攻／`5/6` 防倍率、`popularAttackerRank` 排序及固定 5 種一般型態分支進化覆寫（排除 `yamask`）
- [x] 產出 `handoff/sd-output.md` 交接給 `implementer`（高風險設計點 9 項，待澄清項目 0 項）

## 實作階段
- [x] 擴充 `src/types/pokemon.ts`（`PokemonForm` 納入 `mega`/`primal`/`shadow`/`special`、匯出 `POKEMON_FORM_ORDER` 與 `GymMetaData`）並更新 `.prettierignore` 納入 `src/data/gym-meta.json`
- [x] 升級 `scripts/sync-pokemon.mjs`：實作 GO Hub（Top 50 守衛／Top 100 打手）同步與 snapshots 降級保護、Mega／Primal／特殊型態／精選 Shadow 解析（複用非暗影 Sprite）、5 種一般型態分支進化覆寫（不含 `yamask`），並執行 `pnpm sync:pokemon` 產出 `src/data/pokemon-roster.json`（1131 筆、gzip 47.25 KB）與 `src/data/gym-meta.json`（Top 50 / Top 99、gzip 0.95 KB）
- [x] 更新 `src/lib/gym-meta.ts`（讀取 `@/data/gym-meta.json`、匯出 `POPULAR_ATTACKER_RANK_MAP`、`getAttackerPowerScore` 套用暗影 `1.2x` 攻／`5/6` 防倍率）與 `src/app/_lib/matchup-engine.ts`（tier 3 改用 `popularAttackerRank` 排序、`dex` 模式補齊 `POKEMON_FORM_ORDER`）
- [x] 更新 `.github/workflows/sync-pokemon.yml` 與 `docs/data-layer-guide.md`，核對既有 UI 元件相容性並通過 `pnpm format:check`、`pnpm exec tsc --noEmit`、`pnpm lint`、`pnpm build`（及 GO Hub 降級模擬驗證）
- [x] 產出 `handoff/impl-output.md` 交接給 `reviewer`

## Review 階段
- [x] 完成第 1 輪審查：比對 `docs/features/data-layer/data-layer-{sa,sd}.md` 與 change 版 `sa.md`/`sd.md`（無異常縮水與無關改動），並檢核 `src/types/pokemon.ts`、`scripts/sync-pokemon.mjs`、`src/data/{pokemon-roster,gym-meta}.json`、`src/lib/gym-meta.ts`、`src/app/_lib/matchup-engine.ts`、`.github/workflows/sync-pokemon.yml`、`docs/data-layer-guide.md` 與 `src/app/` 相容性及程式碼風格規範
- [x] 通過唯讀靜態檢查（`pnpm format:check`、`pnpm exec tsc --noEmit`、`pnpm lint` 皆 exit 0），產出 `handoff/review-output.md`（0 🚨 / 0 ⚠️ / 1 💡，結論：無發現問題，可進入下一階段）

## 測試階段
- [x] 實跑完成閘門：`pnpm format:check`、`pnpm exec tsc --noEmit`、`pnpm lint`、`pnpm build` 全數通過（exit code 0）
- [x] 透過獨立 Node 斷言腳本實測真實模組與靜態資料（13/13 PASS）：涵蓋 `gym-meta.json`／`pokemon-roster.json` 完整性、5 種 `NORMAL_FORM_FINAL_OVERRIDES`（排除 `yamask`）、`getAttackerPowerScore` 暗影倍率、`computeGymMatchups` Top 100 順位／黑名單／無 `NaN` 排序、`filterPokemonRoster` 排序與「皮卡丘」搜尋例外、`GYM_DEFENDABLE_ID_SET` URL 過濾
- [x] 實測 `GO_HUB_DEFENDERS_URL="http://127.0.0.1:9/invalid" pnpm sync:pokemon` 降級保護（保留既有 `src/data/gym-meta.json` SHA-256 一致）與 `next start` `/`、`/?d=...` HTTP 200 回應
- [x] 完成防作弊自檢並產出 `handoff/test-output.md`（標註本機無 headless browser，列明待人工 `pnpm dev`／手機瀏覽器驗收項目）

## Commit 階段
- [ ] 由主 orchestrator 處理
