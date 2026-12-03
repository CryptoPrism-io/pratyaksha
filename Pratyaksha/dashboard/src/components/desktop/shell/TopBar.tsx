import { Link } from "react-router-dom"
import { LogIn, LogOut, Moon, Sun } from "lucide-react"
import { useTheme } from "next-themes"
import { toast } from "sonner"
import { useAuth } from "../../../contexts/AuthContext"
import { KarmaPoints } from "../../layout/Header"
import { DemoLine } from "./DemoLine"
import { KarmaBonusLine } from "./KarmaBonusLine"

const BUTTON =
  "inline-flex min-h-8 items-center gap-2 whitespace-nowrap rounded px-3 text-sm text-muted-foreground transition-colors hover:text-foreground"

function ThemeButton() {
  const { setTheme, resolvedTheme } = useTheme()
  const dark = resolvedTheme === "dark"
  const Icon = dark ? Sun : Moon
  return (
    <button type="button" onClick={() => setTheme(dark ? "light" : "dark")} className={BUTTON}>
      <Icon className="h-4 w-4" aria-hidden />
      {dark ? "Light mode" : "Dark mode"}
    </button>
  )
}

function Account() {
  const { user, signOut } = useAuth()
  if (!user) {
    return (
      <Link to="/login" className="inline-flex min-h-8 items-center gap-2 whitespace-nowrap rounded bg-primary px-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90">
        <LogIn className="h-4 w-4" aria-hidden />
        Sign in
      </Link>
    )
  }
  const signOutNow = async () => {
    try {
      await signOut()
    } catch {
      toast.error("Sign out failed. Please try again.")
    }
  }
  return (
    <>
      <Link to="/profile" className={BUTTON}>
        {user.displayName || user.email?.split("@")[0] || "Profile"}
      </Link>
      <button type="button" onClick={signOutNow} className={BUTTON}>
        <LogOut className="h-4 w-4" aria-hidden />
        Sign out
      </button>
    </>
  )
}

/** Karma, account and theme, in a slim row above the page. */
export function TopBar() {
  return (
    <div className="flex min-h-12 items-center justify-between gap-4 border-b px-8">
      <div className="shrink-0">
        <DemoLine />
      </div>
      <div className="flex min-w-0 items-center gap-1">
        <KarmaBonusLine />
        <div className="flex shrink-0 items-center gap-1">
          <KarmaPoints />
          <Account />
          <ThemeButton />
        </div>
      </div>
    </div>
  )
}
