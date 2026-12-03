import { useEffect, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { LayoutDashboard, PlusCircle, MessageSquare, User, MoreVertical, Download, BookOpen, FlaskConical, Palette, Moon, Sun, Sparkles, LogOut, LogIn, WifiOff } from "lucide-react"
import { useTheme } from "next-themes"
import { useThumbUi } from "../../lib/thumbUi"
import { MothLogo } from "../brand/MothLogo"
import { BrandWordmark } from "../brand/BrandWordmark"
import { cn } from "../../lib/utils"
import { ThemeToggle } from "../theme-toggle"
import { resetOnboardingTour } from "../onboarding/OnboardingTour"
import { toast } from "sonner"
import { usePWAInstall } from "@/hooks/usePWAInstall"
import { UserMenu } from "../auth/UserMenu"
import { useAuth } from "../../contexts/AuthContext"
import { KarmaDisplay } from "../gamification/KarmaDisplay"
import { useKarma } from "../../contexts/KarmaContext"
import { KARMA_REWARDS } from "../../lib/gamificationStorage"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { useBackToClose } from "../../hooks/useBackToClose"

const THUMB_MENU_ROW = "flex w-full items-center gap-3 px-4 text-sm text-foreground hover:text-primary transition-colors min-h-[44px]"

function useIsOnline(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === "undefined" ? true : navigator.onLine))
  useEffect(() => {
    const up = () => setOnline(true)
    const down = () => setOnline(false)
    window.addEventListener("online", up)
    window.addEventListener("offline", down)
    return () => {
      window.removeEventListener("online", up)
      window.removeEventListener("offline", down)
    }
  }, [])
  return online
}

export function KarmaPoints() {
  const { karma, isUnlimited } = useKarma()
  const shown = isUnlimited ? "Unlimited" : karma.toLocaleString()
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Karma points: ${shown}. Tap to see what they are for.`}
          className="group flex h-11 min-w-[44px] items-center gap-1.5 rounded px-2 text-sm transition-colors"
        >
          <Sparkles className="h-4 w-4 text-muted-foreground transition-colors group-hover:text-foreground" aria-hidden="true" />
          <span className="font-mono font-medium tabular-nums">{shown}</span>
          <span className="text-muted-foreground transition-colors group-hover:text-foreground">karma</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 rounded-md text-sm shadow-none">
        <p className="font-serif text-base font-medium">Karma points</p>
        <p className="mt-1 text-muted-foreground">
          You earn karma by writing. Chat messages spend it.
        </p>
        <ul className="mt-2 space-y-1">
          <li className="flex justify-between border-t pt-1"><span>Each journal entry</span><span className="font-mono tabular-nums">+{KARMA_REWARDS.JOURNAL_ENTRY}</span></li>
          <li className="flex justify-between border-t pt-1"><span>Opening Today, daily</span><span className="font-mono tabular-nums">+{KARMA_REWARDS.DAILY_DASHBOARD_VIEW}</span></li>
        </ul>
        <p className="mt-2 text-xs text-muted-foreground">You have <span className="font-mono tabular-nums">{shown}</span>.</p>
      </PopoverContent>
    </Popover>
  )
}

export function Header() {
  const location = useLocation()
  const navigate = useNavigate()
  const [showMenu, setShowMenu] = useState(false)
  const { isInstallable, isInstalled, install, setShowPrompt } = usePWAInstall()
  const { user, signOut } = useAuth()
  const online = useIsOnline()
  const thumb = useThumbUi()
  const { setTheme, resolvedTheme } = useTheme()
  const isDarkTheme = resolvedTheme === "dark"

  const isDashboard = location.pathname === "/dashboard"
  const isLogs = location.pathname === "/logs"
  const isChat = location.pathname === "/chat"

  const handleInstallClick = async () => {
    setShowMenu(false)
    if (isInstallable) {
      const success = await install()
      if (success) {
        toast.success("App installed successfully!")
      }
    } else {
      // Show the custom prompt for iOS or when beforeinstallprompt hasn't fired
      setShowPrompt(true)
    }
  }

  const handleRestartTourLogs = () => {
    resetOnboardingTour()
    setShowMenu(false)
    toast.success("Tour reset! Starting from Logs page...")
    navigate("/logs")
    setTimeout(() => window.location.reload(), 100)
  }

  const handleRestartTourDashboard = () => {
    resetOnboardingTour()
    // Set phase to dashboard so it starts there
    localStorage.setItem("pratyaksha-tour-phase", "dashboard")
    setShowMenu(false)
    toast.success("Tour reset! Starting from Dashboard...")
    navigate("/dashboard")
    setTimeout(() => window.location.reload(), 100)
  }

  useBackToClose(thumb && showMenu, () => setShowMenu(false))

  if (thumb && location.pathname === "/write") return null

  const handleSignOut = async () => {
    setShowMenu(false)
    try {
      await signOut()
      toast.success("Signed out")
    } catch {
      toast.error("Sign out failed. Please try again.")
    }
  }

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background">
      <div className="container flex h-12 items-center justify-between px-2 sm:px-4 md:px-8 max-w-full">
        {/* Logo - Links to landing page */}
        <Link to={thumb ? "/today" : "/"} aria-label={thumb ? "Becoming, go to Today" : undefined} className={cn("flex items-center gap-2 sm:gap-3 flex-shrink-0 group min-h-[44px]", thumb && "min-w-[44px]")}>
          <MothLogo size="md" animated={!thumb} />
          {thumb ? (
            <span className="hidden font-serif text-xl font-medium tracking-tight sm:inline">Becoming</span>
          ) : (
            <BrandWordmark size="md" variant="default" animated className="hidden sm:inline-flex" />
          )}
        </Link>

        {/* Navigation */}
        <nav className={cn("flex items-center gap-0 sm:gap-2 md:gap-4 lg:gap-6", !thumb && "overflow-hidden")}>
          {!thumb && <>
          <Link
            to="/logs"
            className={cn(
              "relative flex items-center justify-center gap-2 text-sm font-medium transition-colors hover:text-foreground w-10 h-10 sm:w-auto sm:min-h-[44px] sm:px-1",
              isLogs ? "text-foreground" : "text-muted-foreground"
            )}
          >
            <PlusCircle className="h-4 w-4" />
            <span className="hidden sm:inline">Logs</span>
            {isLogs && <span className="absolute bottom-0 left-2 right-2 h-0.5 rounded-full bg-[hsl(168_70%_48%)]" />}
          </Link>
          <Link
            to="/dashboard"
            className={cn(
              "relative flex items-center justify-center gap-2 text-sm font-medium transition-colors hover:text-foreground w-10 h-10 sm:w-auto sm:min-h-[44px] sm:px-1",
              isDashboard ? "text-foreground" : "text-muted-foreground"
            )}
          >
            <LayoutDashboard className="h-4 w-4" />
            <span className="hidden sm:inline">Dashboard</span>
            {isDashboard && <span className="absolute bottom-0 left-2 right-2 h-0.5 rounded-full bg-[hsl(168_70%_48%)]" />}
          </Link>
          <Link
            to="/chat"
            className={cn(
              "relative flex items-center justify-center gap-2 text-sm font-medium transition-colors hover:text-foreground w-10 h-10 sm:w-auto sm:min-h-[44px] sm:px-1",
              isChat ? "text-foreground" : "text-muted-foreground"
            )}
          >
            <MessageSquare className="h-4 w-4" />
            <span className="hidden sm:inline">Chat</span>
            {isChat && <span className="absolute bottom-0 left-2 right-2 h-0.5 rounded-full bg-[hsl(168_70%_48%)]" />}
          </Link>
          </>}
          <div className="ml-1 border-l pl-1 sm:ml-2 sm:pl-2 md:ml-3 md:pl-3 flex items-center gap-0.5 sm:gap-1 flex-shrink-0">
            {thumb ? <KarmaPoints /> : <span className="hidden sm:flex"><KarmaDisplay compact /></span>}
            {!thumb && <ThemeToggle />}
            {thumb ? (
              user ? (
                <Link
                  to="/profile"
                  aria-label="Your profile"
                  className="flex h-11 w-11 items-center justify-center"
                >
                  {user.photoURL ? (
                    <img src={user.photoURL} alt="" className="h-8 w-8 rounded-full border border-border" />
                  ) : (
                    <span className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-muted text-sm font-medium">
                      {(user.displayName || user.email || "U")[0].toUpperCase()}
                    </span>
                  )}
                </Link>
              ) : (
                <Link
                  to="/login"
                  className="flex h-11 items-center rounded px-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
                >
                  Sign in
                </Link>
              )
            ) : user ? (
              <UserMenu compact />
            ) : (
              <Link
                to="/login"
                className="flex items-center justify-center gap-2 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-colors text-sm font-medium w-10 h-10 sm:w-auto sm:h-11 sm:px-3"
              >
                <User className="h-4 w-4" />
                <span className="hidden sm:inline">Sign In</span>
              </Link>
            )}

            {/* Menu dropdown */}
            <div className="relative">
              <button
                onClick={() => setShowMenu(!showMenu)}
                className="group flex h-11 w-11 items-center justify-center rounded"
                aria-label="More options"
              >
                <MoreVertical className="h-5 w-5 text-muted-foreground transition-colors group-hover:text-foreground" />
              </button>

              {showMenu && (
                <>
                  {/* Backdrop */}
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setShowMenu(false)}
                  />
                  {/* Menu */}
                  <div className={cn("absolute right-0 top-full mt-1 z-50 min-w-[180px] max-w-[calc(100vw-2rem)] rounded-md border border-border py-1", thumb ? "bg-popover text-popover-foreground" : "bg-card shadow-lg")}>
                    {thumb && (
                      <>
                        <button
                          onClick={() => setTheme(isDarkTheme ? "light" : "dark")}
                          className={THUMB_MENU_ROW}
                        >
                          {isDarkTheme ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                          {isDarkTheme ? "Light mode" : "Dark mode"}
                        </button>
                        {user && (
                          <Link to="/profile" onClick={() => setShowMenu(false)} className={THUMB_MENU_ROW}>
                            <User className="h-4 w-4" />
                            Profile
                          </Link>
                        )}
                        <Link to="/blog" onClick={() => setShowMenu(false)} className={THUMB_MENU_ROW}>
                          <BookOpen className="h-4 w-4" />
                          Blog
                        </Link>
                        {user ? (
                          <button onClick={handleSignOut} className={THUMB_MENU_ROW}>
                            <LogOut className="h-4 w-4" />
                            Sign out
                          </button>
                        ) : (
                          <Link to="/login" onClick={() => setShowMenu(false)} className={THUMB_MENU_ROW}>
                            <LogIn className="h-4 w-4" />
                            Sign in
                          </Link>
                        )}
                      </>
                    )}
                    {!thumb && (<>
                    {/* Install App Section - Always show for testing */}
                    <div className="px-3 py-1.5 text-xs font-medium text-muted-foreground">
                      Install App
                    </div>
                    <button
                      onClick={handleInstallClick}
                      className="flex w-full items-center gap-2 px-3 py-2.5 text-sm hover:bg-muted transition-colors min-h-[44px] text-primary"
                    >
                      <Download className="h-4 w-4" />
                      {isInstalled ? "Already Installed" : isInstallable ? "Install to Device" : "Add to Home Screen"}
                    </button>
                    <div className="my-1 border-t" />

                    {/* Restart Tour Section */}
                    <div className="px-3 py-1.5 text-xs font-medium text-muted-foreground">
                      Restart Tour
                    </div>
                    <button
                      onClick={handleRestartTourLogs}
                      className="flex w-full items-center gap-2 px-3 py-2.5 text-sm hover:bg-muted transition-colors min-h-[44px]"
                    >
                      <PlusCircle className="h-4 w-4" />
                      From Logs Page
                    </button>
                    <button
                      onClick={handleRestartTourDashboard}
                      className="flex w-full items-center gap-2 px-3 py-2.5 text-sm hover:bg-muted transition-colors min-h-[44px]"
                    >
                      <LayoutDashboard className="h-4 w-4" />
                      From Dashboard
                    </button>
                    <div className="my-1 border-t" />

                    {/* Resources Section */}
                    <div className="px-3 py-1.5 text-xs font-medium text-muted-foreground">
                      Resources
                    </div>
                    <Link
                      to="/blog"
                      className="flex w-full items-center gap-2 px-3 py-2.5 text-sm hover:bg-muted transition-colors min-h-[44px]"
                      onClick={() => setShowMenu(false)}
                    >
                      <BookOpen className="h-4 w-4" />
                      Blog
                    </Link>
                    <Link
                      to="/research"
                      className="flex w-full items-center gap-2 px-3 py-2.5 text-sm hover:bg-muted transition-colors min-h-[44px]"
                      onClick={() => setShowMenu(false)}
                    >
                      <FlaskConical className="h-4 w-4" />
                      Research
                    </Link>
                    <div className="my-1 border-t" />

                    {/* About Section */}
                    <div className="px-3 py-1.5 text-xs font-medium text-muted-foreground">
                      About
                    </div>
                    <Link
                      to="/brand"
                      className="flex w-full items-center gap-2 px-3 py-2.5 text-sm hover:bg-muted transition-colors min-h-[44px]"
                      onClick={() => setShowMenu(false)}
                    >
                      <Palette className="h-4 w-4" />
                      Brand Kit
                    </Link>
                    </>)}
                  </div>
                </>
              )}
            </div>
          </div>
        </nav>
      </div>
      {thumb && !online && (
        <div role="status" className="flex items-center gap-2 border-t border-border px-4 py-1.5 text-xs text-muted-foreground">
          <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Offline. Entries are kept here and sync later.</span>
        </div>
      )}
    </header>
  )
}
