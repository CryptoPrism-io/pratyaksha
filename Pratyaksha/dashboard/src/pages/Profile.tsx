import { useEffect, useState } from "react"
import { Link, useLocation } from "react-router-dom"
import { toast } from "sonner"
import { useStreak } from "../hooks/useStreak"
import { useAuth } from "../contexts/AuthContext"
import { useDemoPersona } from "../contexts/DemoPersonaContext"
import { useJournal, useJournalList } from "../components/patterns/journal"
import { NotificationSettings } from "@/components/notifications/NotificationSettings"
import { FirstTimeOnboarding } from "@/components/onboarding/FirstTimeOnboarding"
import { KarmaDisplayExpanded } from "@/components/gamification/KarmaDisplay"
import { SoulMappingProgress } from "@/components/gamification/SoulMappingProgress"
import { LevelProgressCard } from "@/components/gamification/LevelProgressCard"
import { LifeBlueprintGuided } from "@/components/gamification/LifeBlueprintGuided"
import { loadOnboardingProfile } from "@/lib/onboardingStorage"
import { Section, Row, Rows, primaryButton, hairlineButton } from "../components/profile/ui"
import { AboutYou } from "../components/profile/AboutYou"
import { ThemeChoice } from "../components/profile/ThemeChoice"
import { DownloadEntries } from "../components/profile/DownloadEntries"
import type { ExportOwner } from "../components/profile/exportEntries"
import { JourneySoulList } from "../components/unlocks/JourneySoulList"
import { useJourney } from "../hooks/useJourney"

const DASH = "—"

/*
 * LifeBlueprintGuided is not ours to edit, so its card is flattened from outside: no box, no
 * tinted icon square, flat green progress instead of a gradient. Its own flow is unchanged.
 */
const FLAT_BLUEPRINT = [
  // Important: the card's dark rule (.dark .glass-card) outranks a plain child selector.
  "[&>div]:!rounded-none [&>div]:!border-0 [&>div]:!bg-transparent [&>div]:!shadow-none [&>div]:![backdrop-filter:none]",
  "[&_.bg-gradient-to-br]:hidden",
  "[&_.bg-gradient-to-r]:bg-none [&_.bg-gradient-to-r]:bg-primary",
  "[&>div>button]:px-0 [&>div>button]:py-3 [&>div>button:hover]:bg-transparent",
  // The section already says "Life Blueprint"; the collapsed card's own title would repeat it.
  "[&>div>button_h2]:sr-only",
].join(" ")

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`
}

export function Profile() {
  const location = useLocation()
  const { user, loading, signOut } = useAuth()
  const { personaConfig } = useDemoPersona()
  const list = useJournalList()
  const { entries: analysed } = useJournal()
  // The same streak Today shows: from the analysed, non-deleted entries.
  const { streak } = useStreak(analysed)
  const { entryDates } = useStreak(list.data)
  const [showOnboarding, setShowOnboarding] = useState(false)
  const [profile, setProfile] = useState(loadOnboardingProfile)
  const { preview } = useJourney()

  useEffect(() => {
    if (!location.hash) {
      window.scrollTo(0, 0)
      return
    }
    const target = document.getElementById(location.hash.slice(1))
    if (!target) return
    const t = setTimeout(() => target.scrollIntoView({ block: "start" }), 100)
    return () => clearTimeout(t)
  }, [location.hash])

  const signOutNow = async () => {
    try {
      await signOut()
    } catch {
      toast.error("Sign out failed. Please try again.")
    }
  }

  const entries = list.data
  const count = entries?.length
  const days = entries ? entryDates.size : undefined
  const average = count !== undefined && days ? (count / days).toFixed(1) : undefined
  const owner: ExportOwner = user
    ? { kind: "account", name: user.email || user.displayName || "Your account" }
    : { kind: "demo", name: personaConfig.name }
  const whose = user ? "your journal" : `${personaConfig.name}'s demo journal`

  let numbersLead: string
  if (list.isError) numbersLead = "Your entries could not be loaded."
  else if (count === undefined) numbersLead = "Loading your entries…"
  else if (count === 0) numbersLead = "No entries yet. Write one and your numbers start here."
  else numbersLead = `${plural(count, "entry", "entries")} over ${plural(days ?? 0, "day", "days")}; current streak ${plural(streak, "day", "days")}.`

  return (
    <>
      <div className="mx-auto w-full max-w-[720px] px-4 pb-16 pt-6 md:px-0">
        <header className="pb-2">
          <h1 className="font-serif text-3xl font-medium tracking-tight">Profile</h1>
          {loading ? (
            <p className="mt-2 text-sm text-muted-foreground">Checking who is signed in…</p>
          ) : user ? (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
              <p className="min-w-0 text-sm">
                <span className="font-medium">{user.displayName || "Signed in"}</span>
                {user.email && <span className="block text-muted-foreground">{user.email}</span>}
              </p>
              <button type="button" onClick={signOutNow} className={hairlineButton}>
                Sign out
              </button>
            </div>
          ) : (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
              <p className="min-w-0 text-sm text-muted-foreground">
                You are not signed in, so this page shows {personaConfig.name}'s demo journal.
              </p>
              <Link to="/login" className={primaryButton}>
                Sign in
              </Link>
            </div>
          )}
        </header>

        <Section
          leadRule
          id="numbers"
          title="Your journal in numbers"
          lead={numbersLead}
          note={user ? "From the entries in your account." : `From ${personaConfig.name}'s demo journal, not yours.`}
        >
          {list.isError ? (
            <button type="button" onClick={() => list.refetch()} className={hairlineButton}>
              Try again
            </button>
          ) : (
            <Rows label="Journal numbers">
              <Row label="Entries" mono>{count ?? DASH}</Row>
              <Row label="Days written" mono>{days ?? DASH}</Row>
              <Row label="Current streak (days)" mono>{count === undefined ? DASH : streak}</Row>
              <Row label="Average entries per day written" mono>{average ?? DASH}</Row>
            </Rows>
          )}
        </Section>

        <Section id="karma" title="Karma">
          <KarmaDisplayExpanded />
          <LevelProgressCard className="mt-1 border-t border-border pt-3" />
        </Section>

        <Section
          id="soul-mapping"
          title="Soul Mapping"
          lead="Seventeen questions about who you are, in three levels. Pick one to write about it."
        >
          {preview ? <JourneySoulList /> : <SoulMappingProgress />}
        </Section>

        <Section id="life-blueprint" title="Life Blueprint">
          <div className={FLAT_BLUEPRINT}>
            <LifeBlueprintGuided />
          </div>
        </Section>

        <Section id="about" title="About you" lead="What you told Becoming when you started. It shapes your prompts.">
          <AboutYou profile={profile} onEdit={() => setShowOnboarding(true)} />
        </Section>

        <Section id="settings" title="Settings">
          <ThemeChoice />
          <div className="border-b border-border">
            <NotificationSettings />
          </div>
        </Section>

        <Section
          id="your-data"
          title="Your data"
          lead={
            user
              ? `Download ${whose}: every entry, as JSON and as a readable Markdown file.`
              : `You are signed out, so this downloads ${whose}. Sign in to download your own.`
          }
        >
          <DownloadEntries entries={entries} owner={owner} />
        </Section>

        <Section id="privacy" title="Privacy">
          <p className="text-sm">
            Your entries are stored in Becoming's database on AWS. Only your signed-in account can read them.
          </p>
        </Section>
      </div>

      {showOnboarding && (
        <FirstTimeOnboarding
          forceShow
          onComplete={() => {
            setShowOnboarding(false)
            setProfile(loadOnboardingProfile())
          }}
        />
      )}
    </>
  )
}
