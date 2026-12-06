import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { toast } from "sonner"
import { useAuth } from "../../contexts/AuthContext"
import { useJournal } from "../patterns/journal"
import { useJourney } from "../../hooks/useJourney"
import { useBadges } from "../../hooks/useBadges"
import { mothStage } from "../soul/MothStages"
import { Section, primaryButton, hairlineButton } from "../profile/ui"
import { cn } from "../../lib/utils"
import { DEFAULT_SHOW, buildSnapshot, longestStreak } from "../../lib/share/publicSnapshot"
import {
  PublishError,
  checkHandle,
  loadMyPublicPage,
  publishPublicPage,
  removePublicPage,
  type MyPublicPage,
} from "../../lib/share/publicApi"
import { HANDLE_RULE, type PublicShow } from "../../lib/share/types"

const TITLE = "Public page"

const WHAT_IS_PUBLIC =
  "Off. If you turn it on, anyone with the link can see a page made of counts: how many entries you wrote in each of the last 12 weeks, the month you started, your stage, your badges and your longest streak, under a handle you choose. Your words, your mood on any day, your Soul Mapping answers, your chats, your name and your email never leave your journal."

interface Block {
  key: keyof PublicShow
  label: string
  hint: string
}

const BLOCKS: Block[] = [
  { key: "garden", label: "Garden", hint: "A flower for each of the last 12 weeks, a petal for each entry." },
  { key: "colours", label: "Flower colours", hint: "How each week's entries felt: positive, neutral or hard. Never which day." },
  { key: "stage", label: "Moth stage", hint: "How far you are through Soul Mapping: Surface, Deep, Core or Whole." },
  { key: "badges", label: "Badges", hint: "The badges you have earned." },
  { key: "streak", label: "Streak", hint: "Your longest run of days written." },
]

interface SwitchRowProps {
  label: string
  hint: string
  checked: boolean
  disabled?: boolean
  onChange: (next: boolean) => void
}

/** A whole ruled row is the switch, so it is easy to hit with a thumb. */
function SwitchRow({ label, hint, checked, disabled = false, onChange }: SwitchRowProps) {
  const hintId = useId()
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-describedby={hintId}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="group flex min-h-11 w-full items-center justify-between gap-4 border-t border-border py-2.5 text-left text-sm transition-colors first:border-t-0 hover:text-primary disabled:opacity-50 motion-reduce:transition-none"
    >
      <span className="min-w-0">
        <span className="block">{label}</span>
        <span id={hintId} className="block text-xs text-muted-foreground">
          {hint}
        </span>
      </span>
      <span aria-hidden className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors motion-reduce:transition-none", checked ? "bg-primary" : "bg-input")}>
        <span
          className={cn(
            "absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-background transition-transform motion-reduce:transition-none",
            checked && "translate-x-5",
          )}
        />
      </span>
    </button>
  )
}

type HandleState = "empty" | "invalid" | "checking" | "available" | "unavailable" | "unchecked"

const HANDLE_HELP: Record<HandleState, string> = {
  empty: "3 to 24 lower-case letters, numbers or hyphens. Everyone can see it, so use your real name only if you want to.",
  invalid: "Use 3 to 24 lower-case letters, numbers or hyphens, starting and ending with a letter or number.",
  checking: "Checking…",
  available: "That handle is free.",
  unavailable: "That handle is not available. Try another.",
  unchecked: "That handle could not be checked. Check your connection and try again.",
}

/** What someone types, as a handle: lower case, spaces as hyphens, nothing else that the rule refuses. */
const tidyHandle = (typed: string) => typed.toLowerCase().replace(/[\s_]+/g, "-").replace(/[^a-z0-9-]/g, "").slice(0, 24)

/** The handle box, checked against the server as it is typed. `own` is the handle this person already holds. */
function useHandle(own: string | undefined) {
  // Null until the person types: the box then shows the handle they already hold, if any.
  const [typed, setTyped] = useState<string | null>(null)
  const [checked, setChecked] = useState<{ handle: string; state: HandleState } | null>(null)
  const handle = typed ?? own ?? ""
  /** What can be said without asking the server. */
  const known: HandleState | null = !handle ? "empty" : !HANDLE_RULE.test(handle) ? "invalid" : handle === own ? "available" : null

  useEffect(() => {
    if (known) return
    const abort = new AbortController()
    const timer = setTimeout(() => {
      checkHandle(handle, abort.signal)
        .then((result) => setChecked({ handle, state: result === "available" ? "available" : result === "invalid" ? "invalid" : "unavailable" }))
        .catch(() => {
          if (!abort.signal.aborted) setChecked({ handle, state: "unchecked" })
        })
    }, 350)
    return () => {
      clearTimeout(timer)
      abort.abort()
    }
  }, [handle, known])

  const state: HandleState = known ?? (checked?.handle === handle ? checked.state : "checking")
  return {
    handle,
    state,
    type: (value: string) => setTyped(tidyHandle(value)),
    reset: () => setTyped(null),
    refuse: () => setChecked({ handle, state: "unavailable" }),
  }
}

function HandleField({ field }: { field: ReturnType<typeof useHandle> }) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium">
        Your handle
      </label>
      <div className="mt-1.5 flex items-center gap-2">
        <span aria-hidden className="font-mono text-sm text-muted-foreground">
          /u/
        </span>
        <input
          id={id}
          value={field.handle}
          onChange={(e) => field.type(e.target.value)}
          aria-describedby={`${id}-help`}
          aria-invalid={field.state === "invalid" || field.state === "unavailable"}
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          maxLength={24}
          placeholder="a-name-you-choose"
          className="min-h-11 w-full min-w-0 max-w-sm rounded border border-border bg-transparent px-3 font-mono text-base placeholder:text-muted-foreground/60"
        />
      </div>
      <p
        id={`${id}-help`}
        role="status"
        className={cn("mt-1.5 text-xs", field.state === "available" ? "text-primary" : "text-muted-foreground")}
      >
        {HANDLE_HELP[field.state]}
      </p>
    </div>
  )
}

function WallSwitch({ checked, disabled, onChange }: { checked: boolean; disabled?: boolean; onChange: (next: boolean) => void }) {
  return (
    <div className="mt-5 border-y border-border">
      <SwitchRow
        label="Show me on the wall of journeys"
        hint="The wall is coming. It will list handles with their garden, stage and badges, and nothing else. Until you turn this on, only people with your link can find your page."
        checked={checked}
        disabled={disabled}
        onChange={onChange}
      />
    </div>
  )
}

function Blocks({ show, disabled, onChange }: { show: PublicShow; disabled?: boolean; onChange: (next: PublicShow) => void }) {
  return (
    <div role="group" aria-label="What your page shows" className="border-y border-border">
      {BLOCKS.map((b) => (
        <SwitchRow
          key={b.key}
          label={b.label}
          hint={b.key === "colours" && !show.garden ? "Needs the garden: the colours are the flowers' petals." : b.hint}
          checked={b.key === "colours" ? show.garden && show.colours : show[b.key]}
          disabled={disabled || (b.key === "colours" && !show.garden)}
          // Colours go off with the garden, so they cannot come back on unseen when it returns.
          onChange={(next) => onChange({ ...show, [b.key]: next, ...(b.key === "garden" && !next ? { colours: false } : {}) })}
        />
      ))}
    </div>
  )
}

function lastUpdated(iso: string): string {
  const at = new Date(iso)
  if (Number.isNaN(at.getTime())) return "Last updated just now."
  const sameDay = at.toDateString() === new Date().toDateString()
  const time = at.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
  return sameDay ? `Last updated today at ${time}.` : `Last updated ${at.toLocaleDateString(undefined, { day: "numeric", month: "long" })} at ${time}.`
}

type Remote = { status: "loading" } | { status: "error" } | ({ status: "ready" } & MyPublicPage)

function SignedIn() {
  const journal = useJournal()
  const { state } = useJourney()
  const { earned, loading: badgesLoading } = useBadges()
  const [remote, setRemote] = useState<Remote>({ status: "loading" })
  const [mode, setMode] = useState<"view" | "setup" | "rename" | "confirm-off">("view")
  const [draftShow, setDraftShow] = useState<PublicShow>(DEFAULT_SHOW)
  const [draftWall, setDraftWall] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const current = remote.status === "ready" ? remote.snapshot : null
  const field = useHandle(current?.handle)

  const load = useCallback(() => {
    setRemote({ status: "loading" })
    loadMyPublicPage()
      .then((mine) => alive.current && setRemote({ status: "ready", ...mine }))
      .catch(() => alive.current && setRemote({ status: "error" }))
  }, [])
  useEffect(load, [load])

  const stage = useMemo(() => mothStage(state), [state])
  const streak = useMemo(() => longestStreak(journal.entries), [journal.entries])
  const journalReady = !journal.isLoading && !journal.isError && !badgesLoading

  /** Builds a fresh copy from the journal as it is now and stores it. True when it went through. */
  const publish = async (handle: string, show: PublicShow, onWall: boolean): Promise<boolean> => {
    setBusy(true)
    setProblem(null)
    try {
      const snapshot = buildSnapshot({ entries: journal.entries, handle, show, onWall, stage, badges: earned.map((b) => b.id), streak, now: new Date() })
      const mine = await publishPublicPage(snapshot)
      if (alive.current) setRemote({ status: "ready", ...mine })
      return true
    } catch (error) {
      if (!alive.current) return false
      if (error instanceof PublishError && error.code !== "failed") {
        field.refuse()
        setProblem("That handle is not available. Try another.")
      } else {
        setProblem("That did not go through, so your public page has not changed. Try again.")
      }
      return false
    } finally {
      if (alive.current) setBusy(false)
    }
  }

  const turnOff = async () => {
    setBusy(true)
    setProblem(null)
    try {
      await removePublicPage()
      if (!alive.current) return
      setRemote({ status: "ready", snapshot: null, hidden: false })
      setMode("view")
      field.reset()
      setDraftShow(DEFAULT_SHOW)
      setDraftWall(false)
      toast.success("Your public page is off. The public copy has been deleted.")
    } catch {
      if (alive.current) setProblem("That did not go through, so your public page is still on. Try again.")
    } finally {
      if (alive.current) setBusy(false)
    }
  }

  if (remote.status === "loading") {
    return (
      <Section id="public-page" title={TITLE}>
        <p role="status" className="text-sm text-muted-foreground">
          Checking whether your public page is on…
        </p>
      </Section>
    )
  }

  if (remote.status === "error") {
    return (
      <Section id="public-page" title={TITLE} lead="We could not check whether your public page is on.">
        <button type="button" onClick={load} className={hairlineButton}>
          Try again
        </button>
      </Section>
    )
  }

  const journalNote = journal.isError
    ? "Your journal could not be loaded, so the page cannot be built right now."
    : !journalReady
      ? "Loading your journal…"
      : null
  const problemLine = problem && (
    <p role="alert" className="mt-3 text-sm text-destructive">
      {problem}
    </p>
  )

  if (!current) {
    if (mode !== "setup") {
      return (
        <Section id="public-page" title={TITLE} lead={WHAT_IS_PUBLIC}>
          <button type="button" onClick={() => setMode("setup")} className={hairlineButton}>
            Set up a public page
          </button>
        </Section>
      )
    }
    const ready = field.state === "available" && journalReady && !busy
    return (
      <Section id="public-page" title={TITLE} lead={WHAT_IS_PUBLIC}>
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (ready && (await publish(field.handle, draftShow, draftWall))) setMode("view")
          }}
        >
          <HandleField field={field} />
          <p className="mb-1 mt-5 text-sm font-medium">What your page shows</p>
          <Blocks show={draftShow} disabled={busy} onChange={setDraftShow} />
          <WallSwitch checked={draftWall} disabled={busy} onChange={setDraftWall} />
          {journalNote && <p className="mt-3 text-xs text-muted-foreground">{journalNote}</p>}
          {problemLine}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="submit" disabled={!ready} className={primaryButton}>
              {busy ? "Publishing…" : "Publish my page"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setMode("view")
                setProblem(null)
              }}
              className={hairlineButton}
            >
              Not now
            </button>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Nothing is public until you choose Publish my page.</p>
        </form>
      </Section>
    )
  }

  const path = `/u/${current.handle}`
  const copyLink = async () => {
    const link = `${window.location.origin}${path}`
    try {
      await navigator.clipboard.writeText(link)
      toast.success("Link copied.")
    } catch {
      toast.message(`Your link: ${link}`)
    }
  }
  const change = (show: PublicShow, onWall: boolean) => {
    if (journalReady && !busy) void publish(current.handle, show, onWall)
  }
  const locked = busy || !journalReady

  return (
    <Section id="public-page" title={TITLE} lead="On. Anyone with the link can see what is switched on below, and nothing else from your journal.">
      {remote.hidden && (
        <p role="status" className="mb-4 border-l-2 border-foreground pl-3 text-sm">
          Your page is hidden for now while we look at a report about it. Visitors see a page that says nothing is here.
        </p>
      )}

      {mode === "rename" ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (field.state !== "available" || locked) return
            if (await publish(field.handle, current.show, current.onWall)) setMode("view")
          }}
        >
          <HandleField field={field} />
          <p className="mt-1.5 text-xs text-muted-foreground">Your old link stops working as soon as you save a new handle.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="submit" disabled={field.state !== "available" || locked || field.handle === current.handle} className={primaryButton}>
              {busy ? "Saving…" : "Save handle"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                field.reset()
                setProblem(null)
                setMode("view")
              }}
              className={hairlineButton}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="min-w-0 break-all font-mono text-sm" data-testid="public-address">
            {path}
          </p>
          <div className="flex flex-wrap gap-2">
            <Link to={path} target="_blank" rel="noopener" className={hairlineButton}>
              View your page
            </Link>
            <button type="button" onClick={copyLink} className={hairlineButton}>
              Copy link
            </button>
            <button type="button" disabled={busy} onClick={() => setMode("rename")} className={hairlineButton}>
              Change handle
            </button>
          </div>
        </div>
      )}

      <p className="mb-1 mt-5 text-sm font-medium">What your page shows</p>
      <Blocks show={current.show} disabled={locked} onChange={(show) => change(show, current.onWall)} />
      <WallSwitch checked={current.onWall} disabled={locked} onChange={(onWall) => change(current.show, onWall)} />

      {journalNote && <p className="mt-3 text-xs text-muted-foreground">{journalNote}</p>}
      {problemLine}

      <p role="status" className="mt-4 text-sm" data-testid="public-updated">
        {busy ? "Updating your page…" : lastUpdated(current.updatedAt)}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        Your page changes only when you change a switch or choose Update now. New entries do not appear on their own.
      </p>

      {mode === "confirm-off" ? (
        <div role="group" aria-label="Turn off your public page" className="mt-4 border-l-2 border-foreground pl-3">
          <p className="text-sm">Turn off your public page? The public copy is deleted now and the link stops working. Your journal is not touched.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={turnOff} className={primaryButton}>
              {busy ? "Turning off…" : "Turn off and delete"}
            </button>
            <button type="button" disabled={busy} onClick={() => setMode("view")} className={hairlineButton}>
              Keep it on
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" disabled={locked} onClick={() => change(current.show, current.onWall)} className={hairlineButton}>
            Update now
          </button>
          <button type="button" disabled={busy} onClick={() => setMode("confirm-off")} className={hairlineButton}>
            Turn off
          </button>
        </div>
      )}
    </Section>
  )
}

/** Profile's switches for the public page: on or off, handle, what shows, the wall. */
export function PublicPageSettings() {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <Section id="public-page" title={TITLE}>
        <p className="text-sm text-muted-foreground">Checking who is signed in…</p>
      </Section>
    )
  }

  if (!user) {
    return (
      <Section
        id="public-page"
        title={TITLE}
        lead="A public page shows your own journey, as counts and never as words, so it needs your own journal. The demo journal cannot be published."
      >
        <Link to="/login" className={primaryButton}>
          Sign in
        </Link>
      </Section>
    )
  }

  // Keyed by account, so one person's switches are never shown to the next person on this device.
  return <SignedIn key={user.uid} />
}
