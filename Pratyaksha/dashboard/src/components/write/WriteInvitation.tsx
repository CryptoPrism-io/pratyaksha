import { Flame, Lock } from "lucide-react"
import type { Petal } from "../soul/bloomModel"
import { cn } from "../../lib/utils"
import { NextPetalBloom } from "./NextPetalBloom"

export interface InvitationFlower {
  petals: readonly Petal[]
  /** Read out for people who cannot see the drawing. */
  label: string
  /** The visible words beside it. */
  caption: string
}

interface WriteInvitationProps {
  /** The page is empty and idle. Once there are words this fades and folds away. */
  shown: boolean
  /** Little room (the keyboard is up): only the question stays. */
  compact?: boolean
  layout: "phone" | "desktop"
  /** "Good morning, Mario". Left out when a chosen prompt already leads the page. */
  hello: string | null
  streak: string
  /** The opening question; null when a chosen prompt is the question. */
  question: string | null
  safety: readonly string[]
  privacy: string
  /** Null while the journal is loading. */
  flower: InvitationFlower | null
}

/** Shorter phones drop the extras in this order, so the question, the text area and the buttons always fit. */
const TALL_ONLY = "[@media(max-height:779px)]:hidden"
const NOT_SHORT = "[@media(max-height:619px)]:hidden"
const PHONE_QUESTION =
  "mt-4 text-[1.75rem] [@media(min-height:620px)_and_(max-height:779px)]:text-[1.4rem] [@media(max-height:619px)]:mt-0 [@media(max-height:619px)]:text-xl"

/**
 * What an empty page says before the person writes: a hello, one question, a few lines that take the
 * pressure off, who reads the entry, and this week's flower with room for the next petal.
 * Nothing in it takes a tap: a press anywhere on it lands on the page behind and starts the writing.
 */
export function WriteInvitation({ shown, compact = false, layout, hello, streak, question, safety, privacy, flower }: WriteInvitationProps) {
  const phone = layout === "phone"
  const Hello = phone ? "h1" : "p"
  const drawing = flower && (
    <NextPetalBloom petals={flower.petals} label={flower.label} size={phone ? 96 : 168} className="write-welcome-flower shrink-0" />
  )
  const caption = flower && <p className={cn("text-xs leading-relaxed text-muted-foreground", phone && TALL_ONLY)}>{flower.caption}</p>

  return (
    <div className={cn("write-welcome", !shown && "is-gone")} aria-hidden={!shown} data-testid="write-invitation" data-shown={shown}>
      <div className="min-h-0 overflow-hidden">
        <div className={cn("flex gap-5", phone ? "flex-col" : "items-start justify-between pb-4 pt-2")}>
          <div className={cn("min-w-0", !phone && "max-w-[26rem]")}>
            {hello && !compact && (
              <div className={cn("flex items-start justify-between gap-3", phone && NOT_SHORT)}>
                <div className="min-w-0">
                  <Hello className="font-serif text-xl font-medium italic">{hello}</Hello>
                  {streak && (
                    <p className={cn("mt-1 flex items-start gap-2 text-sm text-muted-foreground", phone && TALL_ONLY)}>
                      <Flame className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                      {streak}
                    </p>
                  )}
                </div>
                {phone && drawing && <div className={TALL_ONLY}>{drawing}</div>}
              </div>
            )}
            {question && (
              <p
                id="write-invitation"
                className={cn(
                  // The right padding keeps the italic's overhang inside the fold-away clip.
                  "pr-1 font-serif font-medium italic leading-tight [text-wrap:balance]",
                  compact ? "text-xl" : phone ? PHONE_QUESTION : "mt-4 text-3xl",
                )}
              >
                {question}
              </p>
            )}
            {!compact && (
              <div className={cn("space-y-3", question || hello ? "mt-3" : "pt-3", phone && "[@media(max-height:779px)]:space-y-2", phone && NOT_SHORT)}>
                <p className="font-serif text-base leading-relaxed text-muted-foreground">
                  {safety.map((line) => (
                    <span key={line} className={phone ? undefined : "block"}>
                      {line}{" "}
                    </span>
                  ))}
                </p>
                <p className="flex items-start gap-2 text-sm leading-relaxed text-muted-foreground" data-testid="write-privacy">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden />
                  <span>{privacy}</span>
                </p>
                {phone && hello && caption}
              </div>
            )}
          </div>
          {!phone && !compact && flower && (
            <div className="w-44 shrink-0 space-y-2">
              {drawing}
              {caption}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
