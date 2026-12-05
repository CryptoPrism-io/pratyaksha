import { Flame } from "lucide-react"
import { greeting } from "../today/greeting"

interface WriteWelcomeProps {
  name: string | undefined
  streak: number
  loggedToday: boolean
  hasEntries: boolean
  prompts: string[]
  onPick: (prompt: string) => void
}

function streakLine(streak: number, loggedToday: boolean, hasEntries: boolean): string {
  if (!hasEntries) return "Your first entry starts here."
  if (loggedToday) return streak > 1 ? `Day ${streak} of your streak. You've written today.` : "You've written today."
  return streak > 0 ? `${streak} day streak. Write today to make it ${streak + 1}.` : "Write today to start a streak."
}

/**
 * What an empty writing page offers instead of a blank screen: a hello, where the streak
 * stands, and questions drawn from the journal. It sits at the bottom, within thumb reach.
 */
export function WriteWelcome({ name, streak, loggedToday, hasEntries, prompts, onPick }: WriteWelcomeProps) {
  return (
    <section aria-label="Ideas to start" className="flex min-h-0 flex-1 flex-col justify-end gap-4 overflow-hidden pb-3">
      {/* A short phone has room for the questions or the hello, not both. */}
      <div className="[@media(max-height:620px)]:hidden">
        <h1 className="font-serif text-3xl font-medium italic">
          {greeting(new Date())}
          {name ? `, ${name}` : ""}
        </h1>
        <p className="mt-1 flex items-center gap-2 text-base text-muted-foreground">
          <Flame className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          {streakLine(streak, loggedToday, hasEntries)}
        </p>
      </div>
      <div className="border-t border-border pt-3">
        <h2 className="mb-1 font-sans text-xs font-normal tracking-normal text-muted-foreground">Something to write about</h2>
        <ul>
          {prompts.map((prompt) => (
            <li key={prompt} className="border-b border-border last:border-b-0">
              <button
                type="button"
                onClick={() => onPick(prompt)}
                className="flex min-h-12 w-full items-center gap-3 py-2 text-left text-base transition-colors hover:text-primary"
              >
                {prompt}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
