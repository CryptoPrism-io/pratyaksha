import type { CSSProperties } from "react"
import { cn } from "../../lib/utils"
import type { ToneMix } from "./bloomModel"

interface WashProps {
  /** How the time felt: the greener the wash, the lighter it was. */
  mix: ToneMix
  /** Fainter, for when a drawing sits on top of it. */
  soft?: boolean
  className?: string
}

/**
 * Watercolour behind the words: three soft pools of pigment whose strength follows the share of
 * positive, neutral and hard entries. Decoration for the eye only; the numbers say the same in text.
 * The parent must be `relative`, and its content needs `relative z-10` to sit above the wash.
 */
export function Wash({ mix, soft = false, className }: WashProps) {
  const strength = (share: number, base: number) => ({ "--soul-pool": (base * (0.35 + share)).toFixed(3) }) as CSSProperties
  return (
    <div aria-hidden className={cn("soul-wash", soft && "soul-wash-soft", className)} data-soul="wash">
      <i className="soul-pool-positive" style={strength(mix.positive, 0.36)} />
      <i className="soul-pool-negative" style={strength(mix.negative, 0.3)} />
      <i className="soul-pool-warm" style={strength(mix.neutral, 0.3)} />
    </div>
  )
}
