import { useNavigate } from "react-router-dom"
import { useAuth } from "../../contexts/AuthContext"
import { useDemoPersona, type DemoPersona } from "../../contexts/DemoPersonaContext"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select"

interface DemoBannerProps {
  /** Show persona selector (default: true) */
  showPersonaSelector?: boolean
  /** Shorter wording, for pages with less room */
  compact?: boolean
}

const LINE = "flex min-h-11 items-center gap-2 border-b border-border px-4 text-sm text-muted-foreground"
const LINK = "flex min-h-11 items-center whitespace-nowrap px-1 font-medium text-primary underline-offset-4 hover:underline"

/** One quiet line saying whose demo journal this is, with a way to switch it and to sign in. */
export function DemoBanner({ showPersonaSelector = true, compact = false }: DemoBannerProps) {
  const navigate = useNavigate()
  const { user, isTestUser } = useAuth()
  const { persona, personaConfig, changePersona, allPersonas } = useDemoPersona()

  if (user && isTestUser) {
    return (
      <p className={LINE}>
        <span className="font-medium text-foreground">Test mode</span>
        <span className="min-w-0 truncate">{user.displayName}</span>
        <button type="button" onClick={() => navigate("/signup?dev=1")} className={`${LINK} ml-auto`}>
          Switch user
        </button>
      </p>
    )
  }

  if (user) return null

  return (
    <p className={LINE}>
      <span className="whitespace-nowrap">{compact ? "Demo journal ·" : "Demo journal of"}</span>
      {showPersonaSelector ? (
        <Select value={persona} onValueChange={(value) => changePersona(value as DemoPersona)}>
          <SelectTrigger
            aria-label="Switch demo persona"
            className="h-11 w-auto min-w-[44px] gap-1 whitespace-nowrap border-0 bg-transparent px-1.5 text-sm font-medium text-foreground shadow-none focus:ring-0"
          >
            <SelectValue>{personaConfig.name}</SelectValue>
          </SelectTrigger>
          <SelectContent className="shadow-none">
            {allPersonas.map((p) => (
              <SelectItem key={p.id} value={p.id} className="text-sm">
                <span className="font-medium">{p.name}</span>
                <span className="text-xs text-muted-foreground"> · {p.subtitle}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <span className="font-medium text-foreground">{personaConfig.name}</span>
      )}
      <button type="button" onClick={() => navigate("/login")} className={`${LINK} ml-auto`}>
        {compact ? "Sign in" : <><span className="sm:hidden">Sign in</span><span className="hidden sm:inline">Sign in to start your journal</span></>}
      </button>
    </p>
  )
}
