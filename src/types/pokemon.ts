import type { PokemonTypeId } from "@/lib/pokemon-types";

/** 寶可夢型態分類（含基礎、四大地區、Mega、Primal、精選暗影與特殊強化型態） */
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

/** 同圖鑑編號下之型態確定性排序權重 */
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

/** 離線同步自 Pokémon GO Hub 的靜態道館 Meta 榜單契約（src/data/gym-meta.json） */
export interface GymMetaData {
  /** 來自 /best/gym-defenders 之前 50 名合法道館守衛 speciesId（依來源名次排列） */
  commonDefenderIds: readonly string[];
  /** 來自 /best/raid-attackers 之前 100 名強勢進攻打手 speciesId（依來源名次排列） */
  popularAttackerIds: readonly string[];
}
