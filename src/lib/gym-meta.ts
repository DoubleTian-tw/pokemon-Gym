import rawGymMeta from "@/data/gym-meta.json";
import type { GymMetaData, PokemonCandidate } from "@/types/pokemon";

/** 守衛選角排序模式（meta = 常見優先＋Bulk 降冪；dex = 圖鑑編號升冪） */
export type DefenderSortMode = "meta" | "dex";

const GYM_META = rawGymMeta as unknown as GymMetaData;

/** 離線同步自 GO Hub 的前 50 名常見道館守衛 ID 清單（依來源名次排列，必含 chansey 等高坦度守衛） */
export const COMMON_GYM_DEFENDER_IDS: readonly string[] =
  GYM_META.commonDefenderIds;

export const COMMON_DEFENDER_ID_SET: ReadonlySet<string> = new Set(
  COMMON_GYM_DEFENDER_IDS,
);

export const COMMON_DEFENDER_RANK_MAP: ReadonlyMap<string, number> = new Map(
  COMMON_GYM_DEFENDER_IDS.map((id, index) => [id, index]),
);

/** 離線同步自 GO Hub 的前 100 名強勢進攻打手 ID 清單（依來源名次排列，含 Mega／Primal／特殊／精選暗影） */
export const POPULAR_GYM_ATTACKER_IDS: readonly string[] =
  GYM_META.popularAttackerIds;

export const POPULAR_ATTACKER_ID_SET: ReadonlySet<string> = new Set(
  POPULAR_GYM_ATTACKER_IDS,
);

export const POPULAR_ATTACKER_RANK_MAP: ReadonlyMap<string, number> = new Map(
  POPULAR_GYM_ATTACKER_IDS.map((id, index) => [id, index]),
);

/** 進攻打手實戰陷阱黑名單（如無普攻傷害的請假王或 1 HP 特殊機制脫殼忍者） */
export const ATTACKER_BLACKLIST_IDS: readonly string[] = [
  "slaking",
  "shedinja",
];

export const ATTACKER_BLACKLIST_SET: ReadonlySet<string> = new Set(
  ATTACKER_BLACKLIST_IDS,
);

export function isCommonGymDefender(id: string): boolean {
  return COMMON_DEFENDER_ID_SET.has(id);
}

export function isPopularGymAttacker(id: string): boolean {
  return POPULAR_ATTACKER_ID_SET.has(id);
}

export function isBlacklistedAttacker(id: string): boolean {
  return ATTACKER_BLACKLIST_SET.has(id);
}

export function getDefenderBulk(
  pokemon: Pick<PokemonCandidate, "baseDefense" | "baseStamina">,
): number {
  return pokemon.baseDefense * pokemon.baseStamina;
}

export function getAttackerPowerScore(
  pokemon: Pick<
    PokemonCandidate,
    "form" | "baseAttack" | "baseDefense" | "baseStamina"
  >,
): number {
  const isShadow = pokemon.form === "shadow";
  // Pokémon GO 暗影型態固定套用 1.2x 攻擊與 5/6 防禦倍率
  const effectiveAttack = isShadow
    ? pokemon.baseAttack * 1.2
    : pokemon.baseAttack;
  const effectiveDefense = isShadow
    ? pokemon.baseDefense * (5 / 6)
    : pokemon.baseDefense;

  return (
    effectiveAttack * Math.pow(effectiveDefense * pokemon.baseStamina, 0.25)
  );
}
