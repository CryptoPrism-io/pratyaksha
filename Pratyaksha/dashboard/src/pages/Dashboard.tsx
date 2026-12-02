import { useState, useCallback, useMemo, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { DashboardGrid, ChartCard } from "../components/layout/DashboardGrid"
import { useStats, useEntries, useAnalysedEntries, useEntriesRaw } from "../hooks/useEntries"
import { useDateFilter } from "../contexts/DateFilterContext"
import { ScoreCard } from "../components/patterns/ScoreCard"
import { northStar, periodScores } from "../components/patterns/scores"
import { useAuth } from "../contexts/AuthContext"
import { useKarma } from "../contexts/KarmaContext"
import { useDemoPersona } from "../contexts/DemoPersonaContext"
import { Brain, Keyboard, Plus, GitBranch, Zap, BarChart3, LineChart, AlertTriangle, Hash, Clock } from "lucide-react"
import { useTheme } from "next-themes"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { exportAsCSV } from "../lib/export"
import { calculateStats } from "../lib/transforms"

// Chart imports
import { EmotionalTimeline } from "../components/charts/EmotionalTimeline"
import { ModeDistribution } from "../components/charts/ModeDistribution"
import { EnergyRadarGroup } from "../components/charts/EnergyRadarGroup"
import { ContradictionFlow } from "../components/charts/ContradictionFlow"
import { ThemeCloud } from "../components/charts/ThemeCloud"
import { EnergyModeResponsive } from "../components/charts/EnergyModeResponsive"
import { DailyRhythm } from "../components/charts/DailyRhythm"
import { ContradictionTracker } from "../components/charts/ContradictionTracker"
import { StreakWidget } from "../components/streak/StreakWidget"
import { useKeyboardShortcuts } from "../hooks/useKeyboardShortcuts"
import { KeyboardShortcutsDialog } from "../components/ui/keyboard-shortcuts-dialog"
import { DateFilterBar } from "../components/filters/DateFilterBar"
import { OnboardingTour } from "../components/onboarding/OnboardingTour"
import { MobileChartCarousel } from "../components/mobile/MobileChartCarousel"
import { useIsMobile } from "../hooks/useMediaQuery"
import { VisionAlignmentCard } from "../components/insights/VisionAlignmentCard"
import { DemoBanner } from "../components/layout/DemoBanner"
import { AnalyticsTabBar } from "../components/layout/AnalyticsTabBar"

export function Dashboard() {
  const navigate = useNavigate()
  useAuth() // For auth state
  const { checkDailyDashboardBonus } = useKarma()
  useDemoPersona()
  const { data: stats, isLoading } = useStats()
  // Entries, Recent and Words count what the person wrote; Positive reads the analysed stats.
  const { data: entries, refetch } = useEntries()
  const written = entries ? calculateStats(entries) : undefined
  // The score and each chart's headline number read the same analysed entries the charts draw.
  const { data: analysed } = useAnalysedEntries()
  const { data: everyEntry } = useEntriesRaw()
  const { dateRange } = useDateFilter()
  const scoreNow = useMemo(() => new Date(), [])
  const scores = useMemo(() => periodScores(analysed ?? [], dateRange ?? null, scoreNow), [analysed, dateRange, scoreNow])
  const metric = (chartId: string) => northStar(chartId, analysed ?? [], everyEntry ?? [], dateRange ?? null, scoreNow)
  const [showShortcuts, setShowShortcuts] = useState(false)
  const { theme, setTheme } = useTheme()
  const queryClient = useQueryClient()
  const isMobile = useIsMobile()

  // Check for daily dashboard bonus on mount
  useEffect(() => {
    // Small delay to ensure context is ready
    const timer = setTimeout(() => {
      checkDailyDashboardBonus()
    }, 500)
    return () => clearTimeout(timer)
  }, [checkDailyDashboardBonus])

  // Charts array for mobile carousel
  const mobileCharts = useMemo(() => [
    { id: "streak", name: "Streak", component: <StreakWidget /> },
    { id: "vision", name: "Vision", component: <VisionAlignmentCard /> },
    { id: "flow", name: "Flow", component: <ContradictionFlow /> },
    { id: "energy", name: "Energy", component: <EnergyRadarGroup /> },
    { id: "matrix", name: "Matrix", component: <EnergyModeResponsive /> },
    { id: "modes", name: "Modes", component: <ModeDistribution /> },
    { id: "timeline", name: "Timeline", component: <EmotionalTimeline /> },
    { id: "contradictions", name: "Conflicts", component: <ContradictionTracker /> },
    { id: "themes", name: "Themes", component: <ThemeCloud /> },
    { id: "rhythm", name: "Rhythm", component: <DailyRhythm /> },
  ], [])

  // Keyboard shortcut handlers
  const toggleTheme = useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark")
    toast.success(`Switched to ${theme === "dark" ? "light" : "dark"} mode`)
  }, [theme, setTheme])

  const refreshData = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["entries"] })
    refetch()
    toast.success("Data refreshed")
  }, [queryClient, refetch])

  const quickExport = useCallback(() => {
    if (entries && entries.length > 0) {
      exportAsCSV(entries)
      toast.success(`Exported ${entries.length} entries as CSV`)
    } else {
      toast.error("No entries to export")
    }
  }, [entries])

  // Navigate to logs for new entry
  const newEntry = useCallback(() => {
    navigate("/logs")
    toast.success("Ready for new entry", { duration: 2000 })
  }, [navigate])

  // Register keyboard shortcuts
  useKeyboardShortcuts([
    { key: "n", handler: newEntry, description: "New entry" },
    { key: "t", handler: toggleTheme, description: "Toggle theme" },
    { key: "?", shift: true, handler: () => setShowShortcuts(true), description: "Show shortcuts" },
    { key: "Escape", handler: () => setShowShortcuts(false), description: "Close dialogs" },
    { key: "r", handler: refreshData, description: "Refresh data" },
    { key: "e", ctrl: true, handler: quickExport, description: "Quick export (CSV)" },
  ])

  return (
    <div className="min-h-screen bg-background">
      {/* Screen reader only H1 */}
      <h1 className="sr-only">Becoming Dashboard - Cognitive Analytics</h1>

      {/* Demo Mode Banner - guides users to sign in */}
      <DemoBanner />

      {/* Onboarding Tour */}
      <OnboardingTour />

      {/* Analytics sub-nav */}
      <AnalyticsTabBar />

      {/* Stats + Filter Row - Same line on desktop */}
      <div className="container mx-auto px-2 pt-4 md:px-6 md:pt-6 overflow-x-hidden">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          {/* Stats cards - 4 columns on all screens */}
          <div data-tour="stats-bar" className="grid grid-cols-4 gap-1 sm:gap-2 md:gap-3 flex-shrink-0 w-full md:w-auto">
            <div className="flex flex-col items-center signal-stat rounded-md px-1 py-1.5 sm:px-4 sm:py-3">
              <div className="h-1.5 w-1.5 rounded-full bg-[hsl(var(--positive))] mb-1 sm:mb-1.5" />
              <p className="text-sm sm:text-xl font-semibold signal-data">{isLoading ? "…" : written?.totalEntries ?? 0}</p>
              <p className="text-[10px] sm:text-xs text-muted-foreground leading-tight">Entries</p>
            </div>
            <div className="flex flex-col items-center signal-stat rounded-md px-1 py-1.5 sm:px-4 sm:py-3">
              <div className="h-1.5 w-1.5 rounded-full bg-[hsl(var(--chart-5))] mb-1 sm:mb-1.5" />
              <p className="text-sm sm:text-xl font-semibold signal-data">{isLoading ? "…" : written?.recentEntries ?? 0}</p>
              <p className="text-[10px] sm:text-xs text-muted-foreground leading-tight">Recent</p>
            </div>
            <div className="flex flex-col items-center signal-stat rounded-md px-1 py-1.5 sm:px-4 sm:py-3">
              <div className="h-1.5 w-1.5 rounded-full bg-[hsl(var(--neutral))] mb-1 sm:mb-1.5" />
              <p className="text-sm sm:text-xl font-semibold signal-data">{isLoading ? "…" : written?.avgWordsPerEntry ?? 0}</p>
              <p className="text-[10px] sm:text-xs text-muted-foreground leading-tight">Words</p>
            </div>
            <div className="flex flex-col items-center signal-stat rounded-md px-1 py-1.5 sm:px-4 sm:py-3">
              <div className="h-1.5 w-1.5 rounded-full bg-[hsl(var(--chart-4))] mb-1 sm:mb-1.5" />
              <p className="text-sm sm:text-xl font-semibold signal-data">{isLoading ? "…" : `${stats?.positiveRatio ?? 0}%`}</p>
              <p className="text-[10px] sm:text-xs text-muted-foreground leading-tight"><span className="sm:hidden">Pos</span><span className="hidden sm:inline">Positive</span></p>
            </div>
          </div>

          {/* Date Filter */}
          <div data-tour="date-filter" className="flex-shrink-0">
            <DateFilterBar compact fullWidthMobile />
          </div>
        </div>

      </div>

      {/* Charts - Mobile Carousel or Desktop Grid */}
      {isMobile ? (
        <div className="flex-1 h-[calc(100vh-180px)]">
          <MobileChartCarousel charts={mobileCharts} />
        </div>
      ) : (
        <DashboardGrid>
          <div className="col-span-2 md:col-span-2 lg:col-span-12">
            <ScoreCard scores={scores} wide />
          </div>
          {/* Row 1: Streak Calendar + Contradiction Flow (hero tier) */}
          <div data-tour="streak-widget" className="col-span-1 lg:col-span-4 animate-card-mount stagger-1">
            <StreakWidget />
          </div>

          <ChartCard
            data-tour="contradiction-flow"
            metric={metric("flow")}
            title="Contradiction Flow"
            description="Type → Contradiction → Mode"
            tooltip="Sankey diagram showing how entry types flow through contradictions to cognitive modes. Reveals hidden connections in your thought patterns."
            colSpan={8}
            icon={GitBranch}
            className="animate-card-mount stagger-2 signal-card-hero"
          >
            <ContradictionFlow />
          </ChartCard>

          {/* Row 2: Energy Patterns - Full width overview */}
          <ChartCard
            data-tour="energy-patterns"
            metric={metric("energy")}
            title="Energy Patterns"
            description="Growth, Stability & Challenge patterns with benchmarks"
            tooltip="Shows your energy distribution across Growth, Stability, and Challenge categories compared to optimal ranges. Helps identify which areas need attention."
            colSpan={12}
            icon={Zap}
            className="animate-card-mount stagger-3"
          >
            <EnergyRadarGroup />
          </ChartCard>

          {/* Row 3: Energy-Mode Matrix + Mode Distribution */}
          <ChartCard
            data-tour="energy-matrix"
            metric={metric("energy-mode")}
            title="Energy-Mode Matrix"
            description="Click to filter logs"
            tooltip="Visualizes the relationship between your energy levels and cognitive modes. Click any bar or bubble to see related entries."
            colSpan={8}
            icon={BarChart3}
            className="animate-card-mount stagger-4"
          >
            <EnergyModeResponsive />
          </ChartCard>

          <ChartCard
            data-tour="mode-distribution"
            metric={metric("modes")}
            title="Mode Distribution"
            description="Cognitive modes breakdown"
            tooltip="Pie chart showing the distribution of your cognitive modes (Reflective, Calm, Hopeful, etc.). Understand your dominant mental patterns."
            colSpan={4}
            icon={Brain}
            className="animate-card-mount stagger-5"
          >
            <ModeDistribution />
          </ChartCard>

          {/* Row 4: Emotional Timeline + Contradiction Tracker */}
          <ChartCard
            data-tour="emotional-timeline"
            metric={metric("mood")}
            title="Emotional Timeline"
            description="Sentiment trends over time"
            tooltip="Track how your emotions evolve over time. The line shows sentiment score trends, helping you identify patterns and cycles in your mental states."
            colSpan={8}
            icon={LineChart}
            className="animate-card-mount stagger-6"
          >
            <EmotionalTimeline />
          </ChartCard>

          <ChartCard
            data-tour="contradiction-tracker"
            metric={metric("conflicts")}
            title="Contradiction Tracker"
            description="Monitor recurring patterns"
            tooltip="Tracks internal conflicts like Hope vs. Hopelessness, Control vs. Surrender. High counts may indicate areas needing attention or integration."
            colSpan={4}
            icon={AlertTriangle}
            className="animate-card-mount stagger-7"
          >
            <ContradictionTracker />
          </ChartCard>

          {/* Row 5: Vision Alignment + Theme Tags + Daily Rhythm */}
          <div className="col-span-1 lg:col-span-4 animate-card-mount stagger-8">
            <VisionAlignmentCard />
          </div>

          <ChartCard
            data-tour="theme-tags"
            metric={metric("themes")}
            title="Theme Tags"
            description="Most frequent themes"
            tooltip="Word cloud of AI-extracted themes from your entries. Larger words appear more frequently. Helps identify recurring topics in your thoughts."
            colSpan={4}
            icon={Hash}
            className="animate-card-mount stagger-9"
          >
            <ThemeCloud />
          </ChartCard>

          <ChartCard
            data-tour="daily-rhythm"
            metric={metric("rhythm")}
            title="Daily Rhythm"
            description="Entry patterns by time"
            tooltip="Shows when you typically journal during the week. Identify your most productive reflection times and build better habits."
            colSpan={4}
            icon={Clock}
            className="animate-card-mount stagger-10"
          >
            <DailyRhythm />
          </ChartCard>
        </DashboardGrid>
      )}

      {/* Floating Action Buttons */}
      {/* Mobile: Circular FAB at very bottom center (thumb zone) */}
      {isMobile ? (
        <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-50 pb-safe">
          <button
            data-tour="add-entry-fab"
            onClick={() => navigate("/logs")}
            className="flex items-center justify-center w-14 h-14 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 transition-colors active:scale-95"
            aria-label="Add new entry"
          >
            <Plus className="h-7 w-7" />
          </button>
        </div>
      ) : (
        <div className="fixed bottom-4 right-4 z-40 flex flex-col gap-2 group/fab">
          {/* Add Entry FAB - Primary action */}
          <button
            data-tour="add-entry-fab"
            onClick={() => navigate("/logs")}
            className="flex items-center gap-0 group-hover/fab:gap-2 group-focus-within/fab:gap-2 h-11 rounded-full bg-primary text-primary-foreground px-3 group-hover/fab:px-4 group-focus-within/fab:px-4 hover:bg-primary/90 transition-colors active:scale-95"
            aria-label="Add new entry"
          >
            <Plus className="h-5 w-5 flex-shrink-0" />
            <span className="text-sm font-medium max-w-0 overflow-hidden whitespace-nowrap group-hover/fab:max-w-[100px] group-focus-within/fab:max-w-[100px] transition-[max-width] duration-200">Add Entry</span>
          </button>

          {/* Keyboard shortcuts button */}
          <button
            data-tour="shortcuts-fab"
            onClick={() => setShowShortcuts(true)}
            className="flex items-center gap-0 group-hover/fab:gap-2 group-focus-within/fab:gap-2 h-10 rounded-full bg-card border px-2.5 group-hover/fab:px-3 group-focus-within/fab:px-3 hover:bg-muted transition-colors"
            aria-label="Show keyboard shortcuts"
          >
            <Keyboard className="h-4 w-4 flex-shrink-0" />
            <span className="text-sm max-w-0 overflow-hidden whitespace-nowrap group-hover/fab:max-w-[60px] group-focus-within/fab:max-w-[60px] transition-[max-width] duration-200">Press ?</span>
          </button>
        </div>
      )}

      {/* Keyboard shortcuts dialog */}
      <KeyboardShortcutsDialog isOpen={showShortcuts} onClose={() => setShowShortcuts(false)} />
    </div>
  )
}
