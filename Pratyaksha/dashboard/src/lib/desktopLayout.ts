/** Shared sizes for the new desktop layout. */
export const SIDEBAR_WIDTH_PX = 232
/** Below this window width the sidebar shows icons only, each with a tooltip and an aria-label. */
export const SIDEBAR_COLLAPSE_BELOW_PX = 1100
/** Page content never grows wider than this; wider windows centre it. */
export const CONTENT_MAX_WIDTH_PX = 1200
/** Smallest comfortable mouse target on desktop. */
export const MIN_TARGET_PX = 32

/** The five sections, in order, shared with the phone's tab bar. */
export const SECTIONS = [
  { path: "/today", label: "Today" },
  { path: "/journal", label: "Journal" },
  { path: "/write", label: "Write" },
  { path: "/patterns", label: "Patterns" },
  { path: "/chat", label: "Chat" },
] as const
