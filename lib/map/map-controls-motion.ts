export const SNAP_TRANSITION_MS = 280;
export const SNAP_TRANSITION_EASING = "cubic-bezier(0.32, 0.72, 0, 1)";
export const SNAP_TRANSITION = `transform ${SNAP_TRANSITION_MS}ms ${SNAP_TRANSITION_EASING}`;
export const CONTROLS_TRANSITION = `bottom ${SNAP_TRANSITION_MS}ms ${SNAP_TRANSITION_EASING}, opacity ${SNAP_TRANSITION_MS}ms ${SNAP_TRANSITION_EASING}`;
export const FADE_FRACTION = 0.18;
export const SHEET_HEIGHT_VAR = "--sheet-height";
export const CONTROLS_OPACITY_VAR = "--sheet-controls-opacity";
export const CONTROLS_POINTER_VAR = "--sheet-controls-pointer";
export const CONTROLS_TRANSITION_VAR = "--sheet-controls-transition";

export function computeControlsOpacity(
  height: number,
  medium: number,
  expanded: number,
  fadeFraction: number = FADE_FRACTION,
): number {
  const travel = expanded - medium;
  if (travel <= 0 || fadeFraction <= 0 || fadeFraction >= 1) {
    return 1;
  }
  const fadeStart = expanded - fadeFraction * travel;
  if (height <= fadeStart) {
    return 1;
  }
  if (height >= expanded) {
    return 0;
  }
  return (expanded - height) / (expanded - fadeStart);
}
