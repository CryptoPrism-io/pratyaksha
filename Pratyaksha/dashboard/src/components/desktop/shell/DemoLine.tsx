import { Link } from "react-router-dom"
import { useAuth } from "../../../contexts/AuthContext"
import { useDemoPersona, type DemoPersona } from "../../../contexts/DemoPersonaContext"

/** One quiet line for a signed-out visitor: this is a demo journal, and how to leave it. */
export function DemoLine() {
  const { user } = useAuth()
  const { persona, changePersona, allPersonas } = useDemoPersona()
  if (user) return null
  return (
    <p className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
      <span className="whitespace-nowrap">Demo journal of</span>
      <select
        aria-label="Switch demo journal"
        value={persona}
        onChange={(e) => changePersona(e.target.value as DemoPersona)}
        className="h-8 rounded-md border bg-background px-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {allPersonas.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      <Link to="/login" className="inline-flex min-h-8 items-center whitespace-nowrap font-medium text-primary hover:underline">
        Sign in to start your own
      </Link>
    </p>
  )
}
