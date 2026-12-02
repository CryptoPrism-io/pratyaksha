/**
 * Shared measurements for the thumb UI so docked rows from different pages
 * stack on the bottom tab bar without overlapping it.
 */
export const TAB_BAR_HEIGHT_PX = 56
/** Minimum tap target, both axes. */
export const MIN_TAP_PX = 44
/** Tailwind class that pins an element directly above the bottom tab bar. */
export const DOCK_ABOVE_TAB_BAR = "fixed inset-x-0 bottom-[calc(56px+env(safe-area-inset-bottom))]"
