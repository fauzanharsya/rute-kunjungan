export type CollisionMenuPlacement = "below" | "above";

export interface CollisionMenuPlacementInput {
  triggerTop: number;
  triggerBottom: number;
  menuHeight: number;
  upperBound: number;
  lowerLimit: number;
  gap: number;
}

export function chooseCollisionMenuPlacement({
  triggerTop,
  triggerBottom,
  menuHeight,
  upperBound,
  lowerLimit,
  gap,
}: CollisionMenuPlacementInput): CollisionMenuPlacement {
  const spaceBelow = lowerLimit - (triggerBottom + gap);
  const spaceAbove = triggerTop - gap - upperBound;
  if (spaceBelow >= menuHeight) return "below";
  if (spaceAbove >= menuHeight) return "above";
  return spaceAbove >= spaceBelow ? "above" : "below";
}
