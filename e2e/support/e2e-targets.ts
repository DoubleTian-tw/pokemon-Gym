// 僅用於「定位」，任何 spec 不得對這些名稱做文字斷言。
export interface E2eLabels {
  defenderBar: string;
  addDefender: string;
  clearDefenders: string;
  done: string;
  canvasSettings: string;
  edgeDetailSwitch: string;
  stage: string;
  attackerCountSelect: string;
}

export const e2eTargets = {
  targetDefenderId: "charizard",
  searchKeyword: "噴火龍",
  preloadedDefenderIds: ["charizard"],
  queryKey: "d",
  removeButtonPattern: /^移除/,
  pillSelector: "div.glass-tinted.pointer-events-none",
  labels: {
    defenderBar: "敵方道館守衛",
    addDefender: "新增守衛",
    clearDefenders: "清空",
    done: "完成",
    canvasSettings: "畫布顯示設定",
    edgeDetailSwitch: "頭像旁顯示剋制倍率",
    stage: "打手與守衛相剋連線舞台",
    attackerCountSelect: "打手數量",
  } satisfies E2eLabels,
} as const;
