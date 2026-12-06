import { lazy, Suspense } from "react"
import { BrowserRouter, Routes, Route } from "react-router-dom"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { AppLayout } from "./components/layout/AppLayout"
import { Landing } from "./pages/Landing"
import { Toaster } from "./components/ui/sonner"
import { ThemeProvider } from "./components/theme-provider"
import { DateFilterProvider } from "./contexts/DateFilterContext"
import { DemoPersonaProvider } from "./contexts/DemoPersonaContext"
import { InstallPrompt } from "./components/pwa/InstallPrompt"
import { OfflineProvider } from "./contexts/OfflineContext"
import { OfflineIndicator } from "./components/offline/OfflineIndicator"
import { AuthProvider } from "./contexts/AuthContext"
import { KarmaProvider } from "./contexts/KarmaContext"
import { ProfileSyncProvider } from "./contexts/ProfileSyncContext"
import { PublicOnlyRoute } from "./components/auth/ProtectedRoute"
import { FirstTimeOnboarding } from "./components/onboarding/FirstTimeOnboarding"
import { MothCursor } from "./components/ui/MothCursor"
import { PageFallback } from "./components/ui/PageFallback"
import { ClassicRoute, SectionRoute } from "./components/layout/ThumbRoutes"
import { useThumbUi } from "./lib/thumbUi"
import { useLayout } from "./lib/layoutMode"

// Route-level code splitting: only the landing page loads in the initial bundle.
const MarketingHome = lazy(() => import("./pages/MarketingHome"))
const Dashboard = lazy(() => import("./pages/Dashboard").then((m) => ({ default: m.Dashboard })))
const Logs = lazy(() => import("./pages/Logs").then((m) => ({ default: m.Logs })))
const Insights = lazy(() => import("./pages/Insights").then((m) => ({ default: m.Insights })))
const Compare = lazy(() => import("./pages/Compare").then((m) => ({ default: m.Compare })))
const Today = lazy(() => import("./pages/Today").then((m) => ({ default: m.Today })))
const Journal = lazy(() => import("./pages/Journal").then((m) => ({ default: m.Journal })))
const Write = lazy(() => import("./pages/Write").then((m) => ({ default: m.Write })))
const Patterns = lazy(() => import("./pages/Patterns").then((m) => ({ default: m.Patterns })))
const Chat = lazy(() => import("./pages/Chat").then((m) => ({ default: m.Chat })))
const DesktopToday = lazy(() => import("./pages/desktop/DesktopToday").then((m) => ({ default: m.DesktopToday })))
const DesktopJournal = lazy(() => import("./pages/desktop/DesktopJournal").then((m) => ({ default: m.DesktopJournal })))
const DesktopWrite = lazy(() => import("./pages/desktop/DesktopWrite").then((m) => ({ default: m.DesktopWrite })))
const DesktopPatterns = lazy(() => import("./pages/desktop/DesktopPatterns").then((m) => ({ default: m.DesktopPatterns })))
const DesktopChat = lazy(() => import("./pages/desktop/DesktopChat").then((m) => ({ default: m.DesktopChat })))
const Profile = lazy(() => import("./pages/Profile").then((m) => ({ default: m.Profile })))
const PublicJourney = lazy(() => import("./pages/PublicJourney").then((m) => ({ default: m.PublicJourney })))
const Blog = lazy(() => import("./pages/Blog").then((m) => ({ default: m.Blog })))
const BlogPostPage = lazy(() => import("./pages/BlogPostPage").then((m) => ({ default: m.BlogPostPage })))
const ResearchIndex = lazy(() => import("./pages/research").then((m) => ({ default: m.ResearchIndex })))
const SciencePage = lazy(() => import("./pages/research/SciencePage").then((m) => ({ default: m.SciencePage })))
const AgentPipelinePage = lazy(() => import("./pages/research/AgentPipelinePage").then((m) => ({ default: m.AgentPipelinePage })))
const MethodologyPage = lazy(() => import("./pages/research/MethodologyPage").then((m) => ({ default: m.MethodologyPage })))
const BrandKit = lazy(() => import("./pages/BrandKit").then((m) => ({ default: m.BrandKit })))
const Login = lazy(() => import("./pages/Login").then((m) => ({ default: m.Login })))
const Signup = lazy(() => import("./pages/Signup").then((m) => ({ default: m.Signup })))

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      retry: 2,
    },
  },
})

function App() {
  // Bottom toasts would cover the tab bar and docked controls on the thumb UI
  const thumb = useThumbUi()
  const desktop = useLayout() === "desktop"
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ProfileSyncProvider>
          <DemoPersonaProvider>
          <OfflineProvider>
            <DateFilterProvider defaultPreset="all">
            <KarmaProvider>
            <BrowserRouter>
              <AppLayout>
                <Suspense fallback={<PageFallback />}>
                  <Routes>
                    <Route path="/" element={<Landing />} />
                    <Route path="/home-old" element={<MarketingHome />} />
                    <Route path="/dashboard" element={<ClassicRoute><Dashboard /></ClassicRoute>} />
                    <Route path="/logs" element={<ClassicRoute><Logs /></ClassicRoute>} />
                    <Route path="/insights" element={<ClassicRoute><Insights /></ClassicRoute>} />
                    <Route path="/compare" element={<ClassicRoute><Compare /></ClassicRoute>} />
                    <Route path="/today" element={<SectionRoute phone={<Today />} desktop={<DesktopToday />} />} />
                    <Route path="/journal" element={<SectionRoute phone={<Journal />} desktop={<DesktopJournal />} />} />
                    <Route path="/write" element={<SectionRoute phone={<Write />} desktop={<DesktopWrite />} />} />
                    <Route path="/patterns" element={<SectionRoute phone={<Patterns />} desktop={<DesktopPatterns />} />} />
                    <Route path="/chat" element={<SectionRoute phone={<Chat />} desktop={<DesktopChat />} classic={<Chat />} />} />
                    <Route path="/profile" element={<Profile />} />
                    <Route path="/u/:handle" element={<PublicJourney />} />
                    <Route path="/blog" element={<Blog />} />
                    <Route path="/blog/:slug" element={<BlogPostPage />} />
                    <Route path="/research" element={<ResearchIndex />} />
                    <Route path="/research/science" element={<SciencePage />} />
                    <Route path="/research/agents" element={<AgentPipelinePage />} />
                    <Route path="/research/methodology" element={<MethodologyPage />} />
                    <Route path="/brand" element={<BrandKit />} />
                    <Route
                      path="/login"
                      element={
                        <PublicOnlyRoute>
                          <Login />
                        </PublicOnlyRoute>
                      }
                    />
                    <Route path="/signup" element={<Signup />} />
                  </Routes>
                </Suspense>
              </AppLayout>
              <MothCursor />
              {/* Phone: bottom toasts would cover the tab bar. New desktop: bottom left, over the sidebar's empty lower part rather than charts or page controls. */}
              <Toaster position={thumb ? "top-center" : desktop ? "bottom-left" : "bottom-right"} closeButton />
              <FirstTimeOnboarding />
              <InstallPrompt />
              {!thumb && <OfflineIndicator />}
            </BrowserRouter>
            </KarmaProvider>
          </DateFilterProvider>
          </OfflineProvider>
          </DemoPersonaProvider>
          </ProfileSyncProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  )
}

export default App
