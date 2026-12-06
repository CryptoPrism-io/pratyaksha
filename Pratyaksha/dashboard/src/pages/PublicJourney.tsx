import { useEffect, useState, type ReactNode } from "react"
import { Link, useParams } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { InkMoth } from "../components/auth/AuthFrame"
import { Section, Row, Rows, primaryButton, hairlineButton } from "../components/profile/ui"
import { MothStages, type MothStage } from "../components/soul/MothStages"
import { BadgeMark } from "../components/share/BadgeMark"
import { PublicGarden } from "../components/share/PublicGarden"
import { BADGES } from "../lib/share/badges"
import { fetchPublicPage, reportPublicPage } from "../lib/share/publicApi"
import { monthWords } from "../lib/share/publicSnapshot"
import { isPublicPagesOn } from "../lib/share/publicPagesSwitch"
import { HANDLE_RULE, type PublicSnapshot } from "../lib/share/types"

/** Where the writer is, said about them rather than to them. */
const STAGE_LINE: Record<MothStage, string> = {
  egg: "At the start: the Surface questions.",
  caterpillar: "Growing: the Deep questions have opened.",
  cocoon: "In the cocoon: the Core questions have opened.",
  moth: "Whole: every question answered at least once.",
}

function useTitle(title: string) {
  useEffect(() => {
    const before = document.title
    document.title = title
    return () => {
      document.title = before
    }
  }, [title])
}

/** Paper, the logo and one column. No app navigation: the reader may never have used Becoming. */
function Frame({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-[100vh] bg-background text-foreground" data-testid="public-journey">
      <header className="mx-auto flex w-full max-w-[720px] items-center px-4 py-3 md:px-0">
        <Link to="/" aria-label="Becoming, home" className="inline-flex min-h-11 items-center gap-2 rounded">
          <InkMoth />
          <span className="font-serif text-xl font-medium tracking-tight">Becoming</span>
        </Link>
      </header>
      <main className="mx-auto w-full max-w-[720px] px-4 pb-16 pt-6 md:px-0 md:pt-10">{children}</main>
    </div>
  )
}

function StartYourOwn({ lead }: { lead: string }) {
  return (
    <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t-2 border-foreground pt-5">
      <p className="min-w-0 max-w-md font-serif text-lg">{lead}</p>
      <Link to="/" className={primaryButton}>
        Start your own
      </Link>
    </div>
  )
}

function Report({ handle }: { handle: string }) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle")
  const send = async () => {
    setState("sending")
    try {
      await reportPublicPage(handle)
      setState("sent")
    } catch {
      setState("failed")
    }
  }
  if (state === "sent") {
    return (
      <p role="status" className="flex min-h-11 items-center text-xs text-muted-foreground">
        Thank you. We will take a look.
      </p>
    )
  }
  return (
    <div className="flex flex-wrap items-center gap-x-3">
      <button
        type="button"
        onClick={send}
        disabled={state === "sending"}
        className="min-h-11 rounded text-xs text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground disabled:opacity-50"
      >
        Report this page
      </button>
      {state === "failed" && (
        <span role="status" className="text-xs text-muted-foreground">
          That did not send. Try again.
        </span>
      )}
    </div>
  )
}

function Journey({ snapshot }: { snapshot: PublicSnapshot }) {
  const { handle, weeks, stage, badges, streak, since } = snapshot
  const nothing = !weeks && !stage && !badges && streak === undefined
  return (
    <>
      <header>
        <p className="text-sm text-muted-foreground">A journey on Becoming</p>
        <h1 className="mt-1 break-words font-serif text-4xl font-medium tracking-tight md:text-5xl">{handle}</h1>
        {since && <p className="mt-2 font-serif text-lg text-muted-foreground">Writing since {monthWords(since)}</p>}
      </header>

      {weeks && (
        <Section
          leadRule
          id="garden"
          title={`The last ${weeks.length} weeks`}
          lead={
            snapshot.show.colours
              ? "One flower for each week, one petal for each entry. The colour is how that week's entries felt."
              : "One flower for each week, one petal for each entry."
          }
        >
          <PublicGarden weeks={weeks} />
        </Section>
      )}

      {stage && (
        <Section id="stage" title="Stage" lead={STAGE_LINE[stage]}>
          <MothStages stage={stage} className="public-stages max-w-sm" />
        </Section>
      )}

      {badges && (
        <Section id="badges" title="Badges" lead={badges.length === 0 ? "None yet." : undefined}>
          {badges.length > 0 && (
            <ul className="grid grid-cols-3 gap-x-2 gap-y-5 text-center sm:grid-cols-4 md:grid-cols-6">
              {badges.map((id) => (
                <li key={id} className="min-w-0">
                  <BadgeMark id={id} size={48} earned className="mx-auto block" />
                  <span className="mt-1 block text-xs">{BADGES[id].name}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}

      {streak !== undefined && (
        <Section id="streak" title="Streak">
          <Rows>
            <Row label="Longest run of days written" mono>
              {streak} {streak === 1 ? "day" : "days"}
            </Row>
          </Rows>
        </Section>
      )}

      {nothing && <p className="mt-8 border-t-2 border-foreground pt-5 font-serif text-lg">This page is on, with nothing switched on to show yet.</p>}

      <StartYourOwn lead="Becoming is a journal that shows you how you are growing." />

      <footer className="mt-8">
        <p className="text-xs text-muted-foreground">This page shows counts only. Nothing written in the journal is here.</p>
        <Report handle={handle} />
      </footer>
    </>
  )
}

/** The public page at /u/:handle, drawn only from a stored PublicSnapshot. */
export function PublicJourney() {
  const params = useParams()
  const handle = (params.handle ?? "").toLowerCase()
  // Parked: with the switch off no page is ever fetched, and every address reads as "no public page here".
  const valid = isPublicPagesOn() && HANDLE_RULE.test(handle)
  const page = useQuery({
    queryKey: ["public-page", handle],
    queryFn: () => fetchPublicPage(handle),
    enabled: valid,
    retry: false,
    staleTime: 0,
  })

  const snapshot = valid ? page.data : null
  const missing = !valid || (page.isSuccess && !snapshot)
  useTitle(snapshot ? `${snapshot.handle} on Becoming` : missing ? "No public page here · Becoming" : "Becoming")

  if (snapshot) {
    return (
      <Frame>
        <Journey snapshot={snapshot} />
      </Frame>
    )
  }

  if (missing) {
    return (
      <Frame>
        <h1 className="font-serif text-3xl font-medium tracking-tight">There is no public page here.</h1>
        <p className="mt-3 max-w-md text-muted-foreground">
          It may have been turned off, or the address may be a little different. A page on Becoming is public only while its writer keeps it on.
        </p>
        <StartYourOwn lead="Becoming is a journal that shows you how you are growing." />
      </Frame>
    )
  }

  if (page.isError) {
    return (
      <Frame>
        <h1 className="font-serif text-3xl font-medium tracking-tight">This page could not be loaded.</h1>
        <p className="mt-3 max-w-md text-muted-foreground">That is a problem on our side or with the connection, not with the page.</p>
        <button type="button" onClick={() => page.refetch()} className={`${hairlineButton} mt-5`}>
          Try again
        </button>
      </Frame>
    )
  }

  return (
    <Frame>
      <p role="status" className="font-serif text-lg text-muted-foreground">
        Opening this page…
      </p>
    </Frame>
  )
}
