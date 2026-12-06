import { useMemo } from "react"
import type { Entry } from "../../lib/airtable"
import { cn } from "../../lib/utils"
import { useAuth } from "../../contexts/AuthContext"
import { useDemoPersona } from "../../contexts/DemoPersonaContext"
import { JournalRibbon } from "../soul/journalRibbon"
import { LABEL } from "./folio"
import { describeRibbon, openingSentences, ribbonCaption, ribbonDays, type Reader } from "./voice"

/** Whose journal is on screen: the signed-in person, or the named owner of the demo journal. */
export function useJournalReader(): Reader {
  const { user } = useAuth()
  const { personaConfig } = useDemoPersona()
  return useMemo(() => (user ? {} : { demoName: personaConfig.name }), [user, personaConfig.name])
}

interface JournalOpeningProps {
  /** Every entry of the journal, whatever the filters hide. */
  entries: readonly Entry[]
  reader: Reader
  /** Side by side on a wide screen; stacked and tight on a phone. */
  wide?: boolean
}

/** A sentence or two about this diary, and the last thirty days as a ribbon that says the same. */
export function JournalOpening({ entries, reader, wide = false }: JournalOpeningProps) {
  const { sentences, days } = useMemo(() => {
    const now = new Date()
    return { sentences: openingSentences(entries, now, reader), days: ribbonDays(entries, now) }
  }, [entries, reader])
  if (sentences.length === 0) return null
  return (
    <section aria-label="About this journal" className={cn(wide ? "flex items-end justify-between gap-10" : "space-y-2.5")}>
      <div className={cn("min-w-0", wide && "max-w-[34rem]")}>
        <p className={cn("font-serif leading-snug text-foreground", wide ? "text-xl" : "text-base")}>{sentences.join(" ")}</p>
        {reader.demoName && wide && (
          <p className={cn(LABEL, "mt-1")}>A demo journal. Sign in to start your own.</p>
        )}
      </div>
      <figure className={cn("m-0", wide ? "w-[30rem] shrink-0" : "w-full")}>
        <JournalRibbon days={days} label={describeRibbon(days, reader)} size={wide ? 15 : 12} />
        <figcaption className={cn(LABEL, "mt-1.5", wide && "text-right")}>{ribbonCaption(days)}</figcaption>
      </figure>
    </section>
  )
}
