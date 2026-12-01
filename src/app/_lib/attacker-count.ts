export const ATTACKER_COUNT_OPTIONS = [6, 12, 18, 24] as const;

export type AttackerCount = (typeof ATTACKER_COUNT_OPTIONS)[number];

export const DEFAULT_ATTACKER_COUNT: AttackerCount = 12;

export function isAttackerCount(value: unknown): value is AttackerCount {
  return (
    typeof value === "number" &&
    (ATTACKER_COUNT_OPTIONS as readonly number[]).includes(value)
  );
}
