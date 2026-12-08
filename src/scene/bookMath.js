export const TOTAL_STATES = 9; // 0: cover, 1..7: pop-up spreads, 8: confession
export const LEAF_COUNT = 8; // leaves 0..7

// Angle in radians from lying flat on the front/bottom stack (0) to standing upright on the back stack.
export const OPEN_ANGLE = (102 * Math.PI) / 180;
export const STACKED_BACK_STEP = (1.85 * Math.PI) / 180;

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function clampPageState(state) {
  return clamp(Math.round(state), 0, TOTAL_STATES - 1);
}

/**
 * Computes the target opening angle (radians) for leaf `leafIndex` (0..7)
 * given the discrete or fractional book state `bookState` (0..8).
 */
export function getLeafTargetAngle(leafIndex, bookState) {
  const state = clamp(bookState, 0, TOTAL_STATES - 1);
  const flippedProgress = clamp(state - leafIndex, 0, 1);
  if (flippedProgress <= 0) {
    return 0;
  }

  const depthBehindActive = Math.max(0, state - 1 - leafIndex);
  const restingAngle = OPEN_ANGLE + depthBehindActive * STACKED_BACK_STEP;
  return flippedProgress * restingAngle;
}

/**
 * Computes the normalized pop-up opening factor (0..1) for a spread
 * situated between upperLeaf and lowerLeaf.
 */
export function getSpreadOpenness(upperLeafAngle, lowerLeafAngle) {
  const gap = Math.max(0, upperLeafAngle - lowerLeafAngle);
  const normalized = (gap - 0.08) / (OPEN_ANGLE - 0.14);
  return clamp(normalized, 0, 1);
}

/**
 * Smooth V-fold / box-tab pop-up kinematics:
 * folds cleanly forward (+PI/2) when shut so tall cutouts stay strictly inside [0, BOOK_D].
 */
export function computePopupFold(openness, uprightTilt = -0.06) {
  const t = clamp(openness, 0, 1);
  const eased = 1 - Math.pow(1 - t, 2.4);
  const flatAngle = Math.PI / 2;
  const pitch = flatAngle + (uprightTilt - flatAngle) * eased;
  const liftY = 0.006 + 0.012 * eased;
  const visible = t > 0.02;
  const scaleY = 0.04 + 0.96 * clamp(t * 1.4, 0, 1);

  return { pitch, liftY, visible, scaleY, eased };
}
