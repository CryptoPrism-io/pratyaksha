import type { ReactNode } from "react"
import { Bloom } from "../soul/Bloom"
import { describeBloom } from "../soul/bloomModel"

interface JournalMessageProps {
  title: string
  body: string
  /** The closed bud, for a journal with nothing in it yet. */
  bud?: boolean
  /** The one next step. */
  children: ReactNode
}

/** What the Journal says when it has no list to show. */
export function JournalMessage({ title, body, bud = false, children }: JournalMessageProps) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      {bud && <Bloom petals={[]} size={96} label={describeBloom([], "entry")} className="mb-3" />}
      <h2 className="font-serif text-xl font-medium">{title}</h2>
      <p className="mt-1.5 max-w-sm font-serif text-base leading-relaxed text-muted-foreground">{body}</p>
      <div className="mt-5">{children}</div>
    </div>
  )
}
