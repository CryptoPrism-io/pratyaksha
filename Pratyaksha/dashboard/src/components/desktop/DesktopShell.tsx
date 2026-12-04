import type { ReactNode } from "react"
import { CONTENT_MAX_WIDTH_PX } from "../../lib/desktopLayout"
import { SidebarNav } from "./shell/SidebarNav"
import { TopBar } from "./shell/TopBar"
import { SimulatorPanel } from "../unlocks/SimulatorPanel"

/** Sidebar with the five sections, and the page beside it. */
export function DesktopShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <SidebarNav />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main className="min-w-0 flex-1 px-8 py-6">
          <div className="mx-auto" style={{ maxWidth: CONTENT_MAX_WIDTH_PX }}>
            {children}
          </div>
        </main>
      </div>
      <SimulatorPanel placement="desktop" />
    </div>
  )
}
