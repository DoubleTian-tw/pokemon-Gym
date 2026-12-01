"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCanvasPreferences } from "@/app/_hooks/use-canvas-preferences";
import {
  buildGymUrl,
  DEFENDER_QUERY_KEY,
  deriveAmbientColors,
  DEV_STATE_QUERY_KEY,
  MAX_DEFENDERS,
  parseDefenderIdsParam,
  parseDevStageOverride,
} from "@/app/_lib/defender-query";
import {
  computeGymMatchups,
  filterPokemonRoster,
} from "@/app/_lib/matchup-engine";
import type { GymMatchupResult, GymStageView } from "@/app/_types/gym";
import type { DefenderSortMode } from "@/lib/gym-meta";
import {
  DEFAULT_SAMPLE_DEFENDER_IDS,
  GYM_DEFENDABLE_ID_SET,
  GYM_DEFENDABLE_ROSTER,
  POKEMON_ROSTER,
} from "@/lib/pokemon-roster";

function resolveGymStage(
  devOverride: "loading" | "error" | null,
  matchup: GymMatchupResult,
): GymStageView {
  if (devOverride === "loading") {
    return { status: "loading" };
  }
  if (devOverride === "error") {
    return {
      status: "error",
      message: "暫時無法取得資料，請檢查網路或稍後重試。",
    };
  }
  if (matchup.defenders.length === 0) {
    return { status: "empty" };
  }
  return { status: "ready", matchup };
}

export function useGymWorkspace() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortMode, setSortMode] = useState<DefenderSortMode>("meta");
  const [onlyFinalEvolution, setOnlyFinalEvolution] = useState(true);
  const [resetVersion, setResetVersion] = useState(0);
  const [lockedNodeIds, setLockedNodeIds] = useState<readonly string[]>([]);
  const {
    preferences,
    updatePreference: updateStoredPreference,
    resetPreferences: resetStoredPreferences,
  } = useCanvasPreferences();

  const defenderIds = parseDefenderIdsParam(
    searchParams.get(DEFENDER_QUERY_KEY),
    GYM_DEFENDABLE_ID_SET,
    MAX_DEFENDERS,
  );
  const devOverride = parseDevStageOverride(
    searchParams.get(DEV_STATE_QUERY_KEY),
  );

  const matchup = computeGymMatchups(
    POKEMON_ROSTER,
    defenderIds,
    preferences.attackerCount,
  );
  const filteredRoster = filterPokemonRoster(
    GYM_DEFENDABLE_ROSTER,
    searchQuery,
    { sortMode, onlyFinalEvolution },
  );
  const ambientColors = deriveAmbientColors(matchup.defenders);
  const stage = resolveGymStage(devOverride, matchup);

  const handleDrawerOpenChange = (open: boolean) => {
    setDrawerOpen(open);
    if (!open) {
      setSearchQuery("");
    }
  };

  const replaceDefenders = (nextIds: readonly string[]) => {
    const changed =
      nextIds.length !== defenderIds.length ||
      nextIds.some((id, index) => id !== defenderIds[index]);
    if (changed) resetView();
    const nextUrl = buildGymUrl(pathname, searchParams, nextIds, {
      clearDevState: true,
    });
    router.replace(nextUrl, { scroll: false });
  };

  const toggleDefender = (id: string) => {
    if (!GYM_DEFENDABLE_ID_SET.has(id)) return;
    if (defenderIds.includes(id)) {
      replaceDefenders(defenderIds.filter((item) => item !== id));
      return;
    }
    if (defenderIds.length >= MAX_DEFENDERS) return;
    replaceDefenders([...defenderIds, id]);
  };

  const removeDefender = (id: string) => {
    if (!defenderIds.includes(id)) return;
    replaceDefenders(defenderIds.filter((item) => item !== id));
  };

  const loadSampleDefenders = () => {
    replaceDefenders(DEFAULT_SAMPLE_DEFENDER_IDS);
  };

  const clearDefenders = () => {
    resetView();
    const nextUrl = buildGymUrl(pathname, searchParams, [], {
      clearDevState: true,
    });
    router.push(nextUrl, { scroll: false });
  };

  const retry = () => {
    const nextUrl = buildGymUrl(pathname, searchParams, defenderIds, {
      clearDevState: true,
    });
    router.replace(nextUrl, { scroll: false });
  };

  const selectNode = (nodeId: string | null) => {
    if (!nodeId) {
      setLockedNodeIds([]);
      return;
    }
    setLockedNodeIds((prev) => {
      if (!preferences.allowMultiSelect) {
        return prev.length === 1 && prev[0] === nodeId ? [] : [nodeId];
      }
      const prefix = nodeId.startsWith("atk:") ? "atk:" : "def:";
      const sameSidePrev = prev.filter((id) => id.startsWith(prefix));
      if (sameSidePrev.includes(nodeId)) {
        return sameSidePrev.filter((id) => id !== nodeId);
      }
      return [...sameSidePrev, nodeId];
    });
  };

  const resetView = () => {
    setLockedNodeIds([]);
    setResetVersion((prev) => prev + 1);
  };

  const updatePreference: typeof updateStoredPreference = (key, value) => {
    updateStoredPreference(key, value);
    if (key === "attackerCount") resetView();
  };

  const resetPreferences = () => {
    resetStoredPreferences();
    resetView();
  };

  const effectiveLockedNodeIds = preferences.allowMultiSelect
    ? lockedNodeIds
    : lockedNodeIds.slice(-1);

  return {
    defenderIds,
    defenders: matchup.defenders,
    filteredRoster,
    ambientColors,
    stage,
    drawerOpen,
    setDrawerOpen: handleDrawerOpenChange,
    optionsOpen,
    setOptionsOpen,
    searchQuery,
    setSearchQuery,
    sortMode,
    setSortMode,
    onlyFinalEvolution,
    setOnlyFinalEvolution,
    preferences,
    updatePreference,
    resetPreferences,
    resetVersion,
    resetView,
    lockedNodeIds: effectiveLockedNodeIds,
    selectNode,
    toggleDefender,
    replaceDefenders,
    removeDefender,
    loadSampleDefenders,
    clearDefenders,
    retry,
  };
}
