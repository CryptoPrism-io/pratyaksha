import type { ReactElement } from "react"
import { Navigate, useLocation } from "react-router-dom"
import { useLayout } from "../../lib/layoutMode"

/** Query keys the classic Logs page uses to open the entries list filtered. */
const JOURNAL_PARAMS = ["view", "entry", "type", "mode", "energy", "contradiction", "tag"]

/** Where each classic route lives in the phone and new desktop layouts. */
function thumbTarget(pathname: string, search: string): string {
  const params = new URLSearchParams(search)
  switch (pathname) {
    case "/dashboard":
      return "/today"
    case "/logs":
      return JOURNAL_PARAMS.some((k) => params.has(k)) ? `/journal${search}` : "/write"
    case "/insights":
      return "/patterns?view=summaries"
    case "/compare":
      return "/patterns?view=compare"
    default:
      return pathname + search
  }
}

/** Where each new route lives in the classic UI. */
function classicTarget(pathname: string, search: string): string {
  const view = new URLSearchParams(search).get("view")
  switch (pathname) {
    case "/today":
      return "/dashboard"
    case "/write":
      return "/logs"
    case "/journal":
      return "/logs?view=entries"
    case "/patterns":
      return view === "compare" ? "/compare" : view === "summaries" ? "/insights" : "/dashboard"
    default:
      return pathname + search
  }
}

/** Renders a classic page, or sends phones and the new desktop to its new home. */
export function ClassicRoute({ children }: { children: ReactElement }) {
  const layout = useLayout()
  const { pathname, search } = useLocation()
  return layout === "classic" ? children : <Navigate to={thumbTarget(pathname, search)} replace />
}

interface SectionRouteProps {
  phone: ReactElement
  desktop: ReactElement
  /** What the classic layout shows here; without it, classic is sent to the matching classic page. */
  classic?: ReactElement
}

/** One of the five sections: the phone page, the desktop page, or the classic equivalent. */
export function SectionRoute({ phone, desktop, classic }: SectionRouteProps) {
  const layout = useLayout()
  const { pathname, search } = useLocation()
  if (layout === "phone") return phone
  if (layout === "desktop") return desktop
  return classic ?? <Navigate to={classicTarget(pathname, search)} replace />
}
