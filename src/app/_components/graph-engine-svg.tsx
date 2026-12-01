"use client";

import { useGraphViewport } from "@/app/_hooks/use-graph-viewport";
import {
  buildBezierPath,
  computeGraphWidth,
  GRAPH_BASE_WIDTH,
} from "@/app/_lib/graph-geometry";
import { computeGraphViewModel } from "@/app/_lib/graph-layout";
import { computeInitialViewport } from "@/app/_lib/graph-viewport";
import type { CanvasPreferences, GymMatchupResult } from "@/app/_types/gym";
import { GraphSvgLayer } from "./graph-svg-layer";

export interface GraphEngineProps {
  matchup: GymMatchupResult;
  lockedNodeIds: readonly string[];
  preferences: CanvasPreferences;
  resetVersion: number;
  onSelectNode: (nodeId: string | null) => void;
}

export function GraphEngineSvg({
  matchup,
  lockedNodeIds,
  preferences,
  onSelectNode,
}: GraphEngineProps) {
  const {
    stageRef,
    contentRef,
    viewport,
    overrides,
    handleStagePointerDown,
    handleNodePointerDown,
    handlePointerMove,
    handlePointerUp,
    handleSelect,
  } = useGraphViewport({
    allowNodeDrag: preferences.allowNodeDrag,
    onSelectNode,
    initialViewport: computeInitialViewport(
      computeGraphWidth(matchup.attackers.length),
      GRAPH_BASE_WIDTH,
    ),
  });

  const viewModel = computeGraphViewModel(
    matchup,
    lockedNodeIds,
    preferences,
    overrides,
  );

  return (
    <div
      ref={stageRef}
      onPointerDown={handleStagePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onClick={() => handleSelect(null)}
      className="relative flex w-full flex-1 cursor-grab touch-none justify-center overflow-hidden active:cursor-grabbing"
      style={{ minHeight: viewModel.height }}
    >
      <div
        ref={contentRef}
        className="relative shrink-0 origin-center"
        style={{
          width: viewModel.width,
          height: viewModel.height,
          transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
        }}
      >
        <GraphSvgLayer
          prefix="svg"
          viewModel={viewModel}
          pathFn={buildBezierPath}
          allowNodeDrag={preferences.allowNodeDrag}
          onNodePointerDown={handleNodePointerDown}
          onSelectNode={handleSelect}
        />
      </div>
    </div>
  );
}
