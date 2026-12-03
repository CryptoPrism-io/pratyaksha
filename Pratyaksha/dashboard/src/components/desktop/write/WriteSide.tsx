import { ArrowRight, Flame } from "lucide-react"
import { Link } from "react-router-dom"
import { greeting } from "../../today/greeting"

interface WriteSideProps {
  name: string | undefined
  streak: number
  loggedToday: boolean
  hasEntries: boolean
  prompts: string[]
  onPick: (prompt: string) => void
}

/** The phone welcome's streak wording. */
function streakLine(streak: number, loggedToday: boolean, hasEntries: boolean): string {
  if (!hasEntries) return "Your first entry starts here."
  if (loggedToday) return streak > 1 ? `Day ${streak} of your streak. You've written today.` : "You've written today."
  return streak > 0 ? `${streak} day streak. Write today to make it ${streak + 1}.` : "Write today to start a streak."
}

/** Soul Mapping and Life Blueprint live on the profile page; this column only points to them. */
const DEEPER = [
  { to: "/profile", label: "Soul Mapping", hint: "Topics about who you are" },
  { to: "/profile#life-blueprint", label: "Life Blueprint", hint: "Your vision, goals and values" },
] as const

const HEADING = "mb-2 text-sm font-medium text-muted-foreground"
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"

/** The quiet column beside the writing: a hello, the streak, two questions and where to go deeper. */
export function WriteSide({ name, streak, loggedToday, hasEntries, prompts, onPick }: WriteSideProps) {
  return (
    <aside aria-label="Ideas to start" className="space-y-8">
      <div>
        <p className="text-lg font-semibold">
          {greeting(new Date())}
          {name ? `, ${name}` : ""}
        </p>
        <p className="mt-1 flex items-start gap-2 text-sm text-muted-foreground">
          <Flame className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" aria-hidden />
          {streakLine(streak, loggedToday, hasEntries)}
        </p>
      </div>

      <section aria-labelledby="write-ideas">
        <h2 id="write-ideas" className={HEADING}>
          Something to write about
        </h2>
        <ul className="space-y-2">
          {prompts.map((prompt) => (
            <li key={prompt}>
              <button
                type="button"
                onClick={() => onPick(prompt)}
                className={`flex min-h-10 w-full items-start gap-3 rounded-lg border border-teal-500/30 bg-teal-500/5 px-3 py-2 text-left text-sm transition-colors hover:bg-teal-500/10 ${FOCUS}`}
              >
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-teal-500" aria-hidden />
                {prompt}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="write-deeper">
        <h2 id="write-deeper" className={HEADING}>
          Go deeper
        </h2>
        <ul className="divide-y rounded-lg border">
          {DEEPER.map((d) => (
            <li key={d.label}>
              <Link
                to={d.to}
                className={`flex min-h-12 items-center gap-3 px-3 py-2 text-sm transition-colors hover:bg-muted ${FOCUS}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{d.label}</span>
                  <span className="block text-muted-foreground">{d.hint}</span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </aside>
  )
}
