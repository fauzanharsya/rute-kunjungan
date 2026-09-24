export interface VisibleAreaRectangle {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export function getVisibleAreaCenter(
  mapRect: VisibleAreaRectangle,
  overlayRect: VisibleAreaRectangle | null,
): { x: number; y: number } {
  const mapCenter = {
    x: mapRect.width / 2,
    y: mapRect.height / 2,
  };

  if (!overlayRect || mapRect.width <= 0 || mapRect.height <= 0) {
    return mapCenter;
  }

  const left = Math.max(mapRect.left, overlayRect.left);
  const top = Math.max(mapRect.top, overlayRect.top);
  const right = Math.min(mapRect.right, overlayRect.right);
  const bottom = Math.min(mapRect.bottom, overlayRect.bottom);
  const overlapWidth = Math.max(0, right - left);
  const overlapHeight = Math.max(0, bottom - top);
  const overlapArea = overlapWidth * overlapHeight;
  const mapArea = mapRect.width * mapRect.height;
  const visibleArea = mapArea - overlapArea;

  if (overlapArea === 0 || visibleArea <= 0) {
    return mapCenter;
  }

  const overlapCenterX = left - mapRect.left + overlapWidth / 2;
  const overlapCenterY = top - mapRect.top + overlapHeight / 2;

  return {
    x: (mapArea * mapCenter.x - overlapArea * overlapCenterX) / visibleArea,
    y: (mapArea * mapCenter.y - overlapArea * overlapCenterY) / visibleArea,
  };
}

export function getFocusPanOffset(
  markerPoint: { x: number; y: number },
  visibleCenter: { x: number; y: number },
  adjustment: { x: number; y: number },
): { x: number; y: number } {
  return {
    x: markerPoint.x - visibleCenter.x - adjustment.x,
    y: markerPoint.y - visibleCenter.y - adjustment.y,
  };
}
