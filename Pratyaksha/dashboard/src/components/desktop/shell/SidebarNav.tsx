import type { ComponentType, CSSProperties } from "react"
import { Link, NavLink } from "react-router-dom"
import { BookOpen, LineChart, MessageCircle, PenLine, Sun } from "lucide-react"
import { SECTIONS, SIDEBAR_WIDTH_PX } from "../../../lib/desktopLayout"
import { cn } from "../../../lib/utils"
import { MothLogo } from "../../brand/MothLogo"

type SectionPath = (typeof SECTIONS)[number]["path"]

const ICONS: Record<SectionPath, ComponentType<{ className?: string }>> = {
  "/today": Sun,
  "/journal": BookOpen,
  "/write": PenLine,
  "/patterns": LineChart,
  "/chat": MessageCircle,
}

/**
 * Labels show from 1100px up (SIDEBAR_COLLAPSE_BELOW_PX); below it the tooltip is a pseudo-element
 * filled from data-label, so it stays out of the link's text.
 */
const TOOLTIP =
  "after:pointer-events-none after:absolute after:left-full after:top-1/2 after:z-50 after:ml-2 after:-translate-y-1/2 after:whitespace-nowrap after:rounded-md after:border after:bg-popover after:px-2 after:py-1 after:text-xs after:text-popover-foreground after:opacity-0 after:shadow-sm after:content-[attr(data-label)] hover:after:opacity-100 focus-visible:after:opacity-100 min-[1100px]:after:hidden"

const LINK_BASE =
  `${TOOLTIP} relative flex min-h-10 items-center justify-center gap-3 rounded-md px-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background min-[1100px]:justify-start`

/** The Becoming logo and the five sections. */
export function SidebarNav() {
  return (
    <aside
      className="sticky top-0 flex h-screen w-16 shrink-0 flex-col border-r bg-background min-[1100px]:w-[var(--sidebar-w)]"
      style={{ "--sidebar-w": `${SIDEBAR_WIDTH_PX}px` } as CSSProperties}
    >
      <Link
        to="/today"
        aria-label="Becoming, go to Today"
        className="m-3 flex min-h-10 items-center justify-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring min-[1100px]:justify-start min-[1100px]:px-2"
      >
        <MothLogo size="md" />
        <span className="hidden text-lg font-semibold tracking-tight min-[1100px]:inline">Becoming</span>
      </Link>
      <nav aria-label="Main" className="px-3 pt-2">
        <ul className="flex flex-col gap-1">
          {SECTIONS.map((s) => {
            const Icon = ICONS[s.path]
            const primary = s.path === "/write"
            return (
              <li key={s.path}>
                <NavLink
                  to={s.path}
                  aria-label={s.label}
                  data-label={s.label}
                  className={({ isActive }) =>
                    cn(
                      LINK_BASE,
                      primary
                        ? "bg-primary text-primary-foreground hover:bg-primary/90"
                        : isActive
                          ? "bg-muted font-semibold text-foreground"
                          : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                      primary && isActive && "ring-2 ring-foreground/40",
                    )
                  }
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span className="hidden min-[1100px]:inline">{s.label}</span>
                </NavLink>
              </li>
            )
          })}
        </ul>
      </nav>
    </aside>
  )
}
