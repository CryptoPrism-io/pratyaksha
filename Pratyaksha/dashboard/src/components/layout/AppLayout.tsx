import { useLocation } from "react-router-dom"
import { Header } from "./Header"
import { BottomTabBar } from "./BottomTabBar"
import { DemoBanner } from "./DemoBanner"
import { useThumbUi } from "../../lib/thumbUi"
import { useLayout } from "../../lib/layoutMode"
import { DesktopShell } from "../desktop/DesktopShell"
import { TAB_BAR_HEIGHT_PX } from "../../lib/thumbLayout"
import { BackgroundOrbs } from "../landing/BackgroundOrbs"

interface AppLayoutProps {
  children: React.ReactNode
}

// Routes that use their own layout (no main Header)
// "/" = marketing home with animated scroll, has its own StepNavbar
const standaloneRoutes = ['/', '/blog', '/research']

// App-shaped routes that are not part of the signed-in app, so no tab bar
const noTabBarRoutes = ['/login', '/signup', '/home-old']

// Thumb pages that show data: a signed-out visitor must be told it is a demo journal.
// Chat renders its own banner.
const demoBannerRoutes = ['/today', '/journal', '/patterns']

export function AppLayout({ children }: AppLayoutProps) {
  const location = useLocation()
  const thumb = useThumbUi()
  const layout = useLayout()

  // Check if current route is a standalone route (uses its own layout)
  // Special handling: "/" is exact match, others can be prefix match
  const isStandaloneRoute = standaloneRoutes.some(route => {
    if (route === '/') {
      return location.pathname === '/'
    }
    return location.pathname === route || location.pathname.startsWith(route + '/')
  })

  if (isStandaloneRoute) {
    // Blog/Research pages have their own header via BlogLayout
    // BackgroundOrbs is added in their respective layouts
    return <>{children}</>
  }

  if (layout === "desktop" && !noTabBarRoutes.includes(location.pathname)) {
    return <DesktopShell>{children}</DesktopShell>
  }

  const showTabBar = thumb && !noTabBarRoutes.includes(location.pathname)

  // Regular app pages with main Header
  return (
    <>
      <BackgroundOrbs intensity="normal" />
      {/* No blur on the thumb UI: backdrop-filter makes this wrapper the containing block of every fixed dock inside it */}
      <div className={thumb ? "min-h-screen bg-background/80 text-foreground relative z-10" : "min-h-screen bg-background/80 text-foreground backdrop-blur-[1px] relative z-10"}>
        <Header />
        {thumb && demoBannerRoutes.includes(location.pathname) && <DemoBanner />}
        <main style={showTabBar ? { paddingBottom: `calc(${TAB_BAR_HEIGHT_PX}px + env(safe-area-inset-bottom))` } : undefined}>
          {children}
        </main>
      </div>
      {showTabBar && <BottomTabBar />}
    </>
  )
}
