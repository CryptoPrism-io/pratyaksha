import { useLocation } from "react-router-dom"
import { Header } from "./Header"
import { BottomTabBar } from "./BottomTabBar"
import { DemoBanner } from "./DemoBanner"
import { useThumbUi } from "../../lib/thumbUi"
import { useLayout } from "../../lib/layoutMode"
import { DesktopShell } from "../desktop/DesktopShell"
import { SimulatorPanel } from "../unlocks/SimulatorPanel"
import { TAB_BAR_HEIGHT_PX } from "../../lib/thumbLayout"

interface AppLayoutProps {
  children: React.ReactNode
}

// Routes that use their own layout (no main Header)
// "/" = marketing home with animated scroll, has its own StepNavbar
// "/u" = someone's public page, read by people who may never have used the app
const standaloneRoutes = ['/', '/blog', '/research', '/u']

// App-shaped routes that are not part of the signed-in app, so no tab bar
const noTabBarRoutes = ['/login', '/signup', '/home-old']

const authRoutes = ['/login', '/signup']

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

  // Sign-in pages draw their own quiet header; no classic nav
  if (isStandaloneRoute || authRoutes.includes(location.pathname)) {
    // Blog/Research pages have their own header and background via their layouts
    return <>{children}</>
  }

  if (layout === "desktop" && !noTabBarRoutes.includes(location.pathname)) {
    return <DesktopShell>{children}</DesktopShell>
  }

  const showTabBar = thumb && !noTabBarRoutes.includes(location.pathname)

  // Regular app pages with main Header
  return (
    <>
      {/* Plain paper, no decorative orbs. min-h-[100vh], not min-h-screen: the landing page's phone rules
          shrink every `.min-h-screen section h2` and `p`, and would reach the app's sections through this wrapper. */}
      <div className="relative z-10 min-h-[100vh] bg-background text-foreground">
        <Header />
        {thumb && demoBannerRoutes.includes(location.pathname) && <DemoBanner />}
        <main style={showTabBar ? { paddingBottom: `calc(${TAB_BAR_HEIGHT_PX}px + env(safe-area-inset-bottom))` } : undefined}>
          {children}
        </main>
      </div>
      {showTabBar && <BottomTabBar />}
      <SimulatorPanel placement="phone" />
    </>
  )
}
