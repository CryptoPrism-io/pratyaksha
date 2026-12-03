import type { ReactNode } from "react"
import { NavLink } from "react-router-dom"
import { CONTENT_MAX_WIDTH_PX, SECTIONS, SIDEBAR_WIDTH_PX } from "../../lib/desktopLayout"

/** Sidebar with the five sections, and the page beside it. */
export function DesktopShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <nav aria-label="Main" className="shrink-0 border-r" style={{ width: SIDEBAR_WIDTH_PX }}>
        <ul className="flex flex-col gap-1 p-4">
          {SECTIONS.map((s) => (
            <li key={s.path}>
              <NavLink to={s.path} className="flex min-h-10 items-center rounded-md px-3 text-sm">
                {s.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <main className="min-w-0 flex-1 px-8 py-8">
        <div className="mx-auto" style={{ maxWidth: CONTENT_MAX_WIDTH_PX }}>
          {children}
        </div>
      </main>
    </div>
  )
}
