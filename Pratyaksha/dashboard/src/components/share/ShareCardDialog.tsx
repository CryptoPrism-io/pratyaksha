import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { loadMyPublicPage } from "../../lib/share/publicApi"
import { isPublicPagesOn } from "../../lib/share/publicPagesSwitch"
import * as Dialog from "@radix-ui/react-dialog"
import { Download, Link2, Share2, X } from "lucide-react"
import { Link } from "react-router-dom"
import { useAuth } from "../../contexts/AuthContext"
import { useLayout } from "../../lib/layoutMode"
import { cn } from "../../lib/utils"
import { BADGES } from "../../lib/share/badges"
import { buildCard, cardAddress, cardSvg, type BadgeArt, type CardFormat } from "../../lib/share/cardSvg"
import { canShareFiles, cardPng, saveCard, shareCard } from "../../lib/share/cardPng"
import { markShared } from "../../lib/share/shareStore"
import { CARD_LINE_MAX, type ShareCard } from "../../lib/share/types"
import { BottomSheet } from "../journal/BottomSheet"
import { hairlineButton, primaryButton } from "../profile/ui"
import { BadgeMark } from "./BadgeMark"

export interface ShareCardDialogProps {
  card: ShareCard | null
  onClose: () => void
  /** The person's public handle, when they have a public page: the card then carries that page's address. */
  handle?: string | null
}

const TITLE = "Share this win"
const DESCRIPTION = "A picture of the win. Nothing you wrote in your journal goes with it."

const FORMATS: { value: CardFormat; label: string }[] = [
  { value: "feed", label: "For a feed" },
  { value: "story", label: "For a story" },
]

type Notice = { tone: "quiet" | "error"; text: string }

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

/** The badge's drawing, read back from BadgeMark once it is on the page, so the card can carry it. */
function useBadgeArt(card: ShareCard) {
  const holder = useRef<HTMLSpanElement>(null)
  const [art, setArt] = useState<BadgeArt | null>(null)
  const badge = card.kind === "badge" ? card.badge : null
  useLayoutEffect(() => {
    const svg = holder.current?.querySelector("svg")
    setArt(svg ? { viewBox: svg.getAttribute("viewBox") ?? "0 0 40 40", body: svg.innerHTML } : null)
  }, [badge])
  const source = badge ? (
    <span ref={holder} hidden>
      <BadgeMark id={badge} earned />
    </span>
  ) : null
  return { art, source }
}

interface Parts {
  body: ReactNode
  footer: ReactNode
}

function useSignedOutParts(): Parts {
  return {
    body: (
      <p className="border-t-2 border-foreground pt-4 font-serif text-xl leading-snug" data-testid="share-signed-out">
        Sharing is for your own journal. This is the demo journal, so there is no card to send. Sign in, and the wins you share will be yours.
      </p>
    ),
    footer: (
      <Link to="/login" className={cn(primaryButton, "w-full sm:w-auto")}>
        Sign in
      </Link>
    ),
  }
}

function useCardParts(card: ShareCard, uid: string, handle: string | null | undefined): Parts {
  const [line, setLine] = useState("")
  const [format, setFormat] = useState<CardFormat>("feed")
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [earned, setEarned] = useState(false)
  const [sharable] = useState(canShareFiles)
  const lineId = useId()
  const { art, source } = useBadgeArt(card)

  const model = useMemo(() => buildCard({ ...card, line }, { handle, format, badgeArt: art }), [card, line, handle, format, art])
  const preview = useMemo(() => ({ __html: cardSvg(model) }), [model])

  // The system share sheet opens only close to a tap, so the picture is made ahead of it.
  const ready = useRef<{ model: typeof model; png: Promise<Blob> } | null>(null)
  const pngFor = (m: typeof model) => {
    if (ready.current?.model !== m) ready.current = { model: m, png: cardPng(m) }
    return ready.current.png
  }
  useEffect(() => {
    const t = setTimeout(() => void pngFor(model).catch(() => undefined), 300)
    return () => clearTimeout(t)
  }, [model]) // eslint-disable-line react-hooks/exhaustive-deps

  const done = (text: string) => {
    if (markShared(uid, today())) setEarned(true)
    setNotice({ tone: "quiet", text })
  }

  const run = async (action: "share" | "save") => {
    if (busy) return
    setBusy(true)
    setNotice(null)
    try {
      const png = await pngFor(model)
      if (action === "save") {
        saveCard(png)
        done("The picture is saved on this device.")
      } else if ((await shareCard(png)) === "sent") {
        done("Your card is on its way.")
      }
    } catch {
      ready.current = null
      setNotice({
        tone: "error",
        text: action === "share" ? "Sharing did not work here. Save the picture and post it yourself." : "The picture could not be made. Try again.",
      })
    } finally {
      setBusy(false)
    }
  }

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`https://${cardAddress(handle)}`)
      setNotice({ tone: "quiet", text: "Link copied." })
    } catch {
      setNotice({ tone: "error", text: `The link could not be copied. It is ${cardAddress(handle)}.` })
    }
  }

  const body = (
    <div className="share-card-body" data-testid="share-card">
      {source}
      <div
        className={cn("share-card-preview mx-auto border border-border", format === "story" ? "is-story" : "is-feed")}
        data-testid="share-card-preview"
        data-format={format}
        dangerouslySetInnerHTML={preview}
      />
      <div className="min-w-0">
        <div role="radiogroup" aria-label="Picture shape" className="flex border-b border-border">
          {FORMATS.map((f) => (
            <button
              key={f.value}
              type="button"
              role="radio"
              aria-checked={format === f.value}
              onClick={() => setFormat(f.value)}
              className={cn(
                "-mb-px min-h-11 flex-1 border-b-2 px-2 text-sm transition-colors hover:text-primary",
                format === f.value ? "border-foreground font-medium text-foreground" : "border-transparent text-muted-foreground",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="mt-4 flex items-baseline justify-between gap-3">
          <label htmlFor={lineId} className="text-sm font-medium">
            Add a line of your own (optional)
          </label>
          <span className="font-mono text-xs tabular-nums text-muted-foreground" aria-hidden data-testid="share-line-count">
            {[...line].length}/{CARD_LINE_MAX}
          </span>
        </div>
        <input
          id={lineId}
          type="text"
          value={line}
          maxLength={CARD_LINE_MAX}
          onChange={(e) => setLine(e.target.value.slice(0, CARD_LINE_MAX))}
          autoComplete="off"
          aria-describedby={`${lineId}-help`}
          className="mt-1 min-h-11 w-full rounded border border-border bg-transparent px-3 font-serif text-base outline-none focus-visible:border-foreground focus-visible:ring-1 focus-visible:ring-foreground"
        />
        <p id={`${lineId}-help`} className="mt-1 text-xs text-muted-foreground">
          Up to {CARD_LINE_MAX} characters, shown under the win. Only what you type here is added.
        </p>
        <div aria-live="polite" className="mt-3 min-h-5 text-sm" data-testid="share-notice">
          {notice && <p className={notice.tone === "error" ? "text-negative" : "text-muted-foreground"}>{notice.text}</p>}
          {earned && (
            <p className="mt-1 text-positive" data-testid="share-badge-earned">
              The "{BADGES["first-share"].name}" badge is yours.
            </p>
          )}
        </div>
      </div>
    </div>
  )

  const footer = (
    <div className="flex flex-col gap-2 sm:flex-row-reverse sm:justify-start">
      {sharable ? (
        <>
          <button type="button" className={primaryButton} onClick={() => run("share")} disabled={busy}>
            <Share2 className="h-4 w-4" strokeWidth={1.5} aria-hidden />
            Share
          </button>
          <button type="button" className={hairlineButton} onClick={() => run("save")} disabled={busy}>
            <Download className="h-4 w-4" strokeWidth={1.5} aria-hidden />
            Save picture
          </button>
        </>
      ) : (
        <>
          <button type="button" className={primaryButton} onClick={() => run("save")} disabled={busy}>
            <Download className="h-4 w-4" strokeWidth={1.5} aria-hidden />
            Save picture
          </button>
          <button type="button" className={hairlineButton} onClick={copyLink}>
            <Link2 className="h-4 w-4" strokeWidth={1.5} aria-hidden />
            Copy link
          </button>
        </>
      )}
    </div>
  )
  return { body, footer }
}

interface FrameProps {
  parts: Parts
  description: string
  onClose: () => void
}

function Frame({ parts, description, onClose }: FrameProps) {
  const phone = useLayout() === "phone"
  if (phone) {
    return (
      <BottomSheet open onOpenChange={(open) => !open && onClose()} title={TITLE} description={description} footer={parts.footer} className="max-h-[92dvh]">
        {parts.body}
      </BottomSheet>
    )
  }
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100vh-3rem)] w-[calc(100vw-3rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 flex-col rounded-lg border bg-popover text-popover-foreground"
        >
          <div className="flex items-start justify-between gap-4 border-b px-6 py-4">
            <div className="min-w-0">
              <Dialog.Title className="font-serif text-2xl font-medium">{TITLE}</Dialog.Title>
              <Dialog.Description className="mt-0.5 text-sm text-muted-foreground">{description}</Dialog.Description>
            </div>
            <Dialog.Close className="-mr-2 inline-flex min-h-11 shrink-0 items-center gap-1 rounded px-3 text-sm text-muted-foreground transition-colors hover:text-foreground">
              <X className="h-4 w-4" strokeWidth={1.5} aria-hidden />
              Close
            </Dialog.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{parts.body}</div>
          <div className="border-t px-6 py-3">{parts.footer}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function SignedOut({ onClose }: { onClose: () => void }) {
  return <Frame parts={useSignedOutParts()} description="Sign in to share a win of your own." onClose={onClose} />
}

function SignedIn({ cardKey, uid, handle, onClose }: { cardKey: string; uid: string; handle?: string | null; onClose: () => void }) {
  // A caller may build the card afresh on each render; the picture is remade only when the card itself changes.
  const card = useMemo(() => JSON.parse(cardKey) as ShareCard, [cardKey])
  // With a public page, the card carries its address; without one (or if that cannot be read), the app's.
  const mine = useQuery({
    queryKey: ["public-profile", uid],
    queryFn: loadMyPublicPage,
    enabled: handle === undefined && isPublicPagesOn(),
    retry: false,
    staleTime: 60_000,
  })
  const shown = handle !== undefined ? handle : mine.data && !mine.data.hidden ? (mine.data.snapshot?.handle ?? null) : null
  return <Frame parts={useCardParts(card, uid, shown)} description={DESCRIPTION} onClose={onClose} />
}

/**
 * Shows a share card, lets the person add one line, then sends or saves it: a dialog on a computer, a sheet on a
 * phone. The line starts empty and is only ever what they type. Signed out, no card is made at all.
 */
export function ShareCardDialog({ card, onClose, handle }: ShareCardDialogProps) {
  const { user, loading } = useAuth()
  if (!card || loading) return null
  if (!user) return <SignedOut onClose={onClose} />
  // Whatever line the caller's card carries is dropped: the line is only ever what the person types here.
  const cardKey = JSON.stringify({ ...card, line: undefined })
  return <SignedIn key={cardKey} cardKey={cardKey} uid={user.uid} handle={handle} onClose={onClose} />
}
