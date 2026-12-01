import { useNavigate } from "react-router-dom"
import { useAuth } from "../../contexts/AuthContext"
import { useDemoPersona, type DemoPersona } from "../../contexts/DemoPersonaContext"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select"
import { Gamepad2, Sword, Search, Rocket, FlaskConical } from "lucide-react"

// Icon map for personas
const PERSONA_ICONS: Record<DemoPersona, React.ReactNode> = {
  mario: <Gamepad2 className="h-4 w-4" />,
  kratos: <Sword className="h-4 w-4" />,
  sherlock: <Search className="h-4 w-4" />,
  nova: <Rocket className="h-4 w-4" />,
}

// Deterministic accent classes per persona (teal/violet only)
const PERSONA_ACCENT: Record<DemoPersona, string> = {
  mario: "text-teal-500",
  kratos: "text-violet-500",
  sherlock: "text-violet-500",
  nova: "text-teal-500",
}

interface DemoBannerProps {
  /** Show persona selector (default: true) */
  showPersonaSelector?: boolean
  /** Compact mode for smaller displays */
  compact?: boolean
}

export function DemoBanner({ showPersonaSelector = true, compact = false }: DemoBannerProps) {
  const navigate = useNavigate()
  const { user, isTestUser } = useAuth()
  const { persona, personaConfig, changePersona, allPersonas } = useDemoPersona()

  // Show test mode banner for test users
  if (user && isTestUser) {
    return (
      <div className="bg-gradient-to-r from-yellow-500/10 to-amber-500/10 border-b border-yellow-500/30 px-4 py-1 text-center">
        <div className="flex items-center justify-center gap-2 flex-wrap min-h-[44px]">
          <FlaskConical className="h-4 w-4 text-yellow-600 dark:text-yellow-400" />
          <span className="text-sm font-semibold text-yellow-700 dark:text-yellow-300">TEST MODE</span>
          <span className="text-sm text-muted-foreground">{user.displayName}</span>
          <span className="text-muted-foreground">•</span>
          <button
            onClick={() => navigate("/signup?dev=1")}
            className="text-sm text-primary hover:underline font-medium min-h-[44px] flex items-center"
          >
            Switch User
          </button>
        </div>
      </div>
    )
  }

  // Only show in demo mode (no user)
  if (user) return null

  const phoneBanner = (
    <div className={`${personaConfig.bgGradient} border-b border-border/40 px-3 h-11 flex items-center justify-between gap-2 md:hidden`}>
      <div className="flex items-center gap-1.5 min-w-0 text-sm">
        <span className={PERSONA_ACCENT[persona]}>{PERSONA_ICONS[persona]}</span>
        <span className="text-muted-foreground whitespace-nowrap">Demo journal ·</span>
        {showPersonaSelector ? (
          <Select value={persona} onValueChange={(value) => changePersona(value as DemoPersona)}>
            <SelectTrigger
              aria-label="Switch demo persona"
              className="w-auto h-11 min-w-[44px] px-1.5 text-sm font-bold border-0 bg-transparent hover:bg-muted/50 focus:ring-0 gap-1 whitespace-nowrap"
            >
              <SelectValue>{personaConfig.name}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {allPersonas.map((p) => (
                <SelectItem key={p.id} value={p.id} className="text-sm">
                  <div className="flex items-center gap-2">
                    {PERSONA_ICONS[p.id]}
                    <span className="font-medium">{p.name}</span>
                    <span className="text-muted-foreground text-xs">- {p.subtitle}</span>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <span className="font-bold">{personaConfig.name}</span>
        )}
      </div>
      <button
        onClick={() => navigate("/login")}
        className="text-sm text-primary hover:underline font-medium h-11 min-w-[44px] px-2 flex items-center whitespace-nowrap"
      >
        Sign in
      </button>
    </div>
  )

  if (compact) {
    return (
      <>
      {phoneBanner}
      <div className={`${personaConfig.bgGradient} border-b border-border/40 px-3 py-2 hidden md:block`}>
        <div className="flex items-center justify-center gap-2 text-sm">
          <span className={PERSONA_ACCENT[persona]}>
            {PERSONA_ICONS[persona]}
          </span>
          <span className="text-muted-foreground">Demo mode</span>
          <span className="text-muted-foreground">•</span>
          <button
            onClick={() => navigate("/login")}
            className="text-primary hover:underline font-medium min-h-[44px] flex items-center"
          >
            Sign in to start your journal
          </button>
        </div>
      </div>
      </>
    )
  }

  return (
    <>
    {phoneBanner}
    <div className={`${personaConfig.bgGradient} border-b border-border/40 px-4 py-1 text-center hidden md:block`}>
      <div className="flex items-center justify-center gap-2 flex-wrap min-h-[44px]">
        <span className={PERSONA_ACCENT[persona]}>
          {PERSONA_ICONS[persona]}
        </span>
        <span className="text-sm text-muted-foreground">Viewing demo journal of</span>
        {showPersonaSelector ? (
          <Select value={persona} onValueChange={(value) => changePersona(value as DemoPersona)}>
            <SelectTrigger className="w-auto h-9 px-2 py-1 text-sm font-bold border-0 bg-transparent hover:bg-muted/50 focus:ring-0 gap-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {allPersonas.map((p) => (
                <SelectItem key={p.id} value={p.id} className="text-sm">
                  <div className="flex items-center gap-2">
                    {PERSONA_ICONS[p.id]}
                    <span className="font-medium">{p.name}</span>
                    <span className="text-muted-foreground text-xs">- {p.subtitle}</span>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <span className="text-sm font-bold">{personaConfig.name}</span>
        )}
        <span className="text-sm text-muted-foreground hidden sm:inline">from {personaConfig.subtitle}</span>
        <span className="text-muted-foreground">•</span>
        <button
          onClick={() => navigate("/login")}
          className="text-sm text-primary hover:underline font-medium min-h-[44px] flex items-center"
        >
          Sign in to start your journal
        </button>
      </div>
    </div>
    </>
  )
}
