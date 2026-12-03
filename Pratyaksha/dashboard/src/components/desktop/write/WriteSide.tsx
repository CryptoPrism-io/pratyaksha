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

const HEADING = "mb-1 font-sans text-xs font-normal tracking-normal text-muted-foreground"

/** The quiet column beside the writing: a hello, the streak, two questions and where to go deeper. */
export function WriteSide({ name, streak, loggedToday, hasEntries, prompts, onPick }: WriteSideProps) {
  return (
    <aside aria-label="Ideas to start" className="space-y-8">
      <div>
        <p className="font-serif text-2xl font-medium">
          {greeting(new Date())}
          {name ? `, ${name}` : ""}
        </p>
        <p className="mt-1 flex items-start gap-2 text-sm text-muted-foreground">
          <Flame className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {streakLine(streak, loggedToday, hasEntries)}
        </p>
      </div>

      <section aria-labelledby="write-ideas" className="border-t border-border pt-3">
        <h2 id="write-ideas" className={HEADING}>
          Something to write about
        </h2>
        <ul>
          {prompts.map((prompt) => (
            <li key={prompt} className="border-b border-border last:border-b-0">
              <button
                type="button"
                onClick={() => onPick(prompt)}
                className="flex min-h-10 w-full items-start py-2 text-left text-sm transition-colors hover:text-primary"
              >
                {prompt}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="write-deeper" className="border-t border-border pt-3">
        <h2 id="write-deeper" className={HEADING}>
          Go deeper
        </h2>
        <ul className="divide-y divide-border">
          {DEEPER.map((d) => (
            <li key={d.label}>
              <Link
                to={d.to}
                className="group flex min-h-12 items-center gap-3 py-2 text-sm transition-colors hover:text-primary"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{d.label}</span>
                  <span className="block text-muted-foreground">{d.hint}</span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </aside>
  )
}
