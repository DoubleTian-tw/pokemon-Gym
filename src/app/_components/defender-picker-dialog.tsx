"use client";

import { useState } from "react";
import { Check, Search, X } from "lucide-react";
import { useVirtualGrid } from "@/app/_hooks/use-virtual-grid";
import { filterPokemonRoster } from "@/app/_lib/matchup-engine";
import type { PokemonCandidate } from "@/app/_types/gym";
import { PokemonSprite } from "@/components/pokemon-sprite";
import { TypePill } from "@/components/type-pill";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { type DefenderSortMode, isCommonGymDefender } from "@/lib/gym-meta";
import {
  GYM_NON_DEFENDABLE_ROSTER,
  POKEMON_ROSTER_BY_ID,
} from "@/lib/pokemon-roster";
import { cn } from "@/lib/utils";

const CARD_HEIGHT_PX = 132;
const GRID_GAP_PX = 10;

export interface DefenderPickerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roster: readonly PokemonCandidate[];
  selectedIds: readonly string[];
  maxSlots?: number;
  searchQuery: string;
  onSearchQueryChange: (value: string) => void;
  sortMode: DefenderSortMode;
  onSortModeChange: (mode: DefenderSortMode) => void;
  onlyFinalEvolution: boolean;
  onOnlyFinalEvolutionChange: (checked: boolean) => void;
  onConfirmSelection: (ids: readonly string[]) => void;
}

interface DefenderPickerBodyProps {
  roster: readonly PokemonCandidate[];
  initialSelectedIds: readonly string[];
  maxSlots: number;
  searchQuery: string;
  onSearchQueryChange: (value: string) => void;
  sortMode: DefenderSortMode;
  onSortModeChange: (mode: DefenderSortMode) => void;
  onlyFinalEvolution: boolean;
  onOnlyFinalEvolutionChange: (checked: boolean) => void;
  onConfirmSelection: (ids: readonly string[]) => void;
}

function DefenderPickerBody({
  roster,
  initialSelectedIds,
  maxSlots,
  searchQuery,
  onSearchQueryChange,
  sortMode,
  onSortModeChange,
  onlyFinalEvolution,
  onOnlyFinalEvolutionChange,
  onConfirmSelection,
}: DefenderPickerBodyProps) {
  const [draftSelectedIds, setDraftSelectedIds] =
    useState<readonly string[]>(initialSelectedIds);
  const draftSelectedSet = new Set(draftSelectedIds);
  const isFull = draftSelectedIds.length >= maxSlots;

  const {
    containerRef,
    onScroll,
    columns,
    totalHeight,
    startIndex,
    endIndex,
    offsetY,
  } = useVirtualGrid({
    itemCount: roster.length,
    itemHeight: CARD_HEIGHT_PX,
    gap: GRID_GAP_PX,
    overscan: 8,
    resetKey: `${searchQuery}|${sortMode}|${onlyFinalEvolution}`,
  });

  const visibleRoster = roster.slice(startIndex, endIndex);

  const trimmedQuery = searchQuery.trim();
  const excludedMatches =
    roster.length === 0 && trimmedQuery
      ? filterPokemonRoster(GYM_NON_DEFENDABLE_ROSTER, trimmedQuery, {
          sortMode: "dex",
        })
      : [];
  const excludedPreviewNames = excludedMatches
    .slice(0, 3)
    .map((pokemon) => pokemon.zhName)
    .join("、");
  const excludedOverflowSuffix =
    excludedMatches.length > 3 ? ` 等 ${excludedMatches.length} 隻` : "";

  const selectedCandidates = draftSelectedIds
    .map((id) => POKEMON_ROSTER_BY_ID.get(id))
    .filter((pokemon): pokemon is PokemonCandidate => Boolean(pokemon));

  const handleToggleDraft = (id: string) => {
    setDraftSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      return prev.length >= maxSlots ? prev : [...prev, id];
    });
  };

  return (
    <>
      <DialogHeader className="mb-2.5 items-center">
        <DialogTitle className="text-sm">
          已選擇 ({draftSelectedIds.length} / {maxSlots})
        </DialogTitle>
        <Button
          type="button"
          variant="glass-primary"
          size="glass-icon-sm"
          onClick={() => onConfirmSelection(draftSelectedIds)}
          aria-label="完成"
          title="完成"
        >
          <Check aria-hidden="true" />
        </Button>
      </DialogHeader>

      <div className="mb-2 flex items-center gap-2 rounded-full border border-[var(--glass-border-interactive)] bg-white/8 px-2.5 py-1.5 focus-within:border-[var(--apple-blue)]">
        <Search
          className="size-3.5 shrink-0 text-[var(--ink-secondary)]"
          aria-hidden="true"
        />
        <label htmlFor="defender-picker-search" className="sr-only">
          搜尋寶可夢繁中、英文名稱或屬性
        </label>
        <input
          id="defender-picker-search"
          type="search"
          enterKeyHint="search"
          value={searchQuery}
          onChange={(event) => onSearchQueryChange(event.target.value)}
          placeholder="搜尋繁中／英文名稱或屬性（例：阿羅拉、Dragonite、冰）..."
          className="w-full bg-transparent text-base text-[var(--ink-primary)] outline-none placeholder:text-[var(--ink-secondary)] sm:text-sm [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
        />
        {searchQuery ? (
          <button
            type="button"
            onClick={() => onSearchQueryChange("")}
            className="rounded-full p-1 text-[var(--ink-muted-glass)] hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-blue-400"
            aria-label="清除搜尋"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label="排序方式"
          className="glass-tinted inline-flex items-center rounded-full border-[var(--glass-border-interactive)] p-0.5"
        >
          <button
            type="button"
            aria-pressed={sortMode === "meta"}
            onClick={() => onSortModeChange("meta")}
            className={cn(
              "glass-motion-safe min-h-8 rounded-full px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400",
              sortMode === "meta"
                ? "bg-gradient-to-b from-[var(--apple-blue-deep)] to-[var(--apple-blue-darker)] text-white shadow-sm"
                : "text-[var(--ink-muted-glass)] hover:text-white",
            )}
          >
            常見優先
          </button>
          <button
            type="button"
            aria-pressed={sortMode === "dex"}
            onClick={() => onSortModeChange("dex")}
            className={cn(
              "glass-motion-safe min-h-8 rounded-full px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400",
              sortMode === "dex"
                ? "bg-gradient-to-b from-[var(--apple-blue-deep)] to-[var(--apple-blue-darker)] text-white shadow-sm"
                : "text-[var(--ink-muted-glass)] hover:text-white",
            )}
          >
            圖鑑編號
          </button>
        </div>

        <label
          htmlFor="defender-only-final-evolution"
          className="glass-tinted inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full border-[var(--glass-border-interactive)] px-3 py-1 text-xs font-semibold text-[var(--ink-primary)]"
        >
          <span>僅最終進化</span>
          <Switch
            id="defender-only-final-evolution"
            checked={onlyFinalEvolution}
            onCheckedChange={onOnlyFinalEvolutionChange}
          />
        </label>
      </div>

      {selectedCandidates.length > 0 ? (
        <div
          role="region"
          aria-label="已選擇的守衛快速移除列"
          className="mb-2 flex shrink-0 flex-nowrap items-center gap-2 overflow-x-auto pt-1.5 pr-1 pb-1"
        >
          {selectedCandidates.map((candidate) => (
            <button
              key={candidate.id}
              type="button"
              onClick={() => handleToggleDraft(candidate.id)}
              aria-label={`移除 ${candidate.zhName}`}
              title={`移除 ${candidate.zhName}`}
              className="group glass-motion-safe relative size-11 shrink-0 rounded-[var(--radius-slot)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
            >
              <span className="relative block size-full overflow-hidden rounded-[var(--radius-slot)] border border-white/22 bg-white/8 transition-colors group-hover:border-[var(--risk-red)]/70">
                <PokemonSprite
                  src={candidate.spriteUrl}
                  name={candidate.zhName}
                  accentType={candidate.types[0]}
                  priority
                />
              </span>
              <span
                aria-hidden="true"
                className="absolute -top-1 -right-1 z-10 inline-flex size-4 items-center justify-center rounded-full border border-white/25 bg-[var(--obsidian-canvas)]/90 text-white shadow-sm transition-colors group-hover:border-[var(--risk-red)]/70 group-hover:bg-[var(--risk-red)]"
              >
                <X className="size-2.5 stroke-[2.5]" />
              </span>
            </button>
          ))}
        </div>
      ) : null}

      <p className="sr-only" aria-live="polite">
        目前顯示 {roster.length} 筆候選寶可夢，已選擇 {draftSelectedIds.length}{" "}
        隻
      </p>

      {roster.length === 0 ? (
        <div
          role="status"
          className="flex min-h-[160px] flex-1 flex-col items-center justify-center gap-1.5 rounded-[var(--radius-slot)] border border-dashed border-white/20 p-6 text-center text-[13px] text-[var(--ink-secondary)]"
        >
          {excludedMatches.length > 0 ? (
            <>
              <p className="font-semibold text-balance text-[var(--ink-primary)]">
                符合「{trimmedQuery}」的寶可夢都不能當道館守衛
              </p>
              <p className="text-xs leading-relaxed text-pretty">
                包含{excludedPreviewNames}
                {excludedOverflowSuffix}
                。傳說、幻獸、究極異獸，以及超級進化、原始回歸、暗影型態，都不能駐守道館。
              </p>
            </>
          ) : (
            <p>
              {trimmedQuery
                ? `找不到符合「${trimmedQuery}」的寶可夢`
                : "目前尚無可挑選的寶可夢資料"}
            </p>
          )}
        </div>
      ) : (
        <div
          ref={containerRef}
          onScroll={onScroll}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-0.5"
        >
          <div className="relative" style={{ height: totalHeight }}>
            <div
              className="grid gap-2.5"
              style={{
                transform: `translate3d(0, ${offsetY}px, 0)`,
                gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
              }}
            >
              {visibleRoster.map((candidate) => {
                const active = draftSelectedSet.has(candidate.id);
                const disabled = !active && isFull;

                return (
                  <button
                    key={candidate.id}
                    type="button"
                    aria-pressed={active}
                    disabled={disabled}
                    onClick={() => handleToggleDraft(candidate.id)}
                    className={cn(
                      "group relative flex h-[132px] flex-col justify-end overflow-hidden rounded-[var(--radius-slot)] border p-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 disabled:cursor-not-allowed disabled:opacity-45",
                      active
                        ? "border-blue-400/85 bg-[var(--apple-blue)]/20"
                        : "border-white/16 bg-white/6 not-disabled:hover:border-white/30",
                    )}
                  >
                    <PokemonSprite
                      src={candidate.spriteUrl}
                      name={candidate.zhName}
                      accentType={candidate.types[0]}
                      priority
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-t from-[var(--obsidian-canvas)]/92 via-[var(--obsidian-canvas)]/45 to-transparent"
                    />
                    {isCommonGymDefender(candidate.id) ? (
                      <span className="glass-tinted pointer-events-none absolute top-2 left-2 z-10 rounded-full px-2 py-0.5 text-[10px] leading-none font-semibold text-[var(--ink-primary)]">
                        常見
                      </span>
                    ) : null}
                    {active ? (
                      <span
                        aria-hidden="true"
                        className="absolute top-2 right-2 z-10 inline-flex size-5 items-center justify-center rounded-full bg-[var(--apple-blue)] text-white shadow-sm"
                      >
                        <Check className="size-3 stroke-[3]" />
                      </span>
                    ) : null}
                    <div className="relative z-10 flex flex-col items-start gap-1">
                      <span className="w-full truncate text-[13px] font-semibold text-[var(--ink-primary)]">
                        {candidate.zhName}
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {candidate.types.map((typeId) => (
                          <TypePill key={typeId} type={typeId} />
                        ))}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function DefenderPickerDialog({
  open,
  onOpenChange,
  roster,
  selectedIds,
  maxSlots = 6,
  searchQuery,
  onSearchQueryChange,
  sortMode,
  onSortModeChange,
  onlyFinalEvolution,
  onOnlyFinalEvolutionChange,
  onConfirmSelection,
}: DefenderPickerDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent variant="sheet">
        {open ? (
          <DefenderPickerBody
            roster={roster}
            initialSelectedIds={selectedIds}
            maxSlots={maxSlots}
            searchQuery={searchQuery}
            onSearchQueryChange={onSearchQueryChange}
            sortMode={sortMode}
            onSortModeChange={onSortModeChange}
            onlyFinalEvolution={onlyFinalEvolution}
            onOnlyFinalEvolutionChange={onOnlyFinalEvolutionChange}
            onConfirmSelection={onConfirmSelection}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
