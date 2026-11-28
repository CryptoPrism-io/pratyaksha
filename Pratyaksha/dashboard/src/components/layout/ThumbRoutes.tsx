import type { ReactElement } from "react"
import { Navigate, useLocation } from "react-router-dom"
import { useThumbUi } from "../../lib/thumbUi"

/** Query keys the classic Logs page uses to open the entries list filtered. */
const JOURNAL_PARAMS = ["view", "entry", "type", "mode", "energy", "contradiction", "tag"]

/** Where each classic route lives in the thumb UI. */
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

/** Where each thumb route lives in the classic UI. */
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

/** Renders a classic page, or sends thumb-UI phones to its new home. */
export function ClassicRoute({ children }: { children: ReactElement }) {
  const thumb = useThumbUi()
  const { pathname, search } = useLocation()
  return thumb ? <Navigate to={thumbTarget(pathname, search)} replace /> : children
}

/** Renders a thumb-UI page, or sends everyone else to the classic page. */
export function ThumbRoute({ children }: { children: ReactElement }) {
  const thumb = useThumbUi()
  const { pathname, search } = useLocation()
  return thumb ? children : <Navigate to={classicTarget(pathname, search)} replace />
}
