import { Link, useLocation } from "react-router-dom"
import { BookOpen, CalendarDays, MessageSquare, PenLine, Sparkles } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { cn } from "../../lib/utils"
import { TAB_BAR_HEIGHT_PX } from "../../lib/thumbLayout"

interface Tab {
  label: string
  to: string
  icon: LucideIcon
  primary?: boolean
}

const TABS: readonly Tab[] = [
  { label: "Today", to: "/today", icon: CalendarDays },
  { label: "Journal", to: "/journal", icon: BookOpen },
  { label: "Write", to: "/write", icon: PenLine, primary: true },
  { label: "Patterns", to: "/patterns", icon: Sparkles },
  { label: "Chat", to: "/chat", icon: MessageSquare },
]

export function BottomTabBar() {
  const { pathname } = useLocation()

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-background pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="grid grid-cols-5" style={{ height: TAB_BAR_HEIGHT_PX }}>
        {TABS.map(({ label, to, icon: Icon, primary }) => {
          const active = pathname === to || pathname.startsWith(`${to}/`)
          return (
            <li key={to} className="flex">
              <Link
                to={to}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-full min-h-[44px] min-w-[44px] flex-1 flex-col items-center justify-end gap-0.5 pb-1.5 text-[11px] font-medium transition-colors",
                  active ? "text-foreground" : "text-muted-foreground"
                )}
              >
                <span
                  className={cn(
                    "flex items-center justify-center",
                    primary
                      ? "h-8 w-12 rounded-full bg-primary text-primary-foreground"
                      : cn(
                          "h-6 w-10 rounded-full",
                          active && "bg-[hsl(168_70%_48%)]/20 text-[hsl(168_70%_36%)] dark:text-[hsl(168_70%_60%)]"
                        )
                  )}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className={cn(active && "font-semibold")}>{label}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
