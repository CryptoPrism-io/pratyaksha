import type { Tone } from "../journal/model"

const INK = "hsl(var(--foreground))"
const TONE_FILL: Record<Tone, string> = { positive: "hsl(var(--positive))", negative: "hsl(var(--negative))", neutral: "hsl(var(--neutral))" }

/** A day as a moon: the more that was written, the fuller it is. Empty days are a dotted ring. */
export function Moon({ lit, size = 24, className }: { lit: number; size?: number; className?: string }) {
  const share = Math.max(0, Math.min(1, lit))
  const k = 10 * (1 - 2 * share)
  return (
    <svg viewBox="0 0 26 26" width={size} height={size} aria-hidden className={className} data-soul="moon">
      <circle cx={13} cy={13} r={10} fill="none" stroke={share ? INK : "hsl(var(--neutral))"} strokeWidth={0.9} strokeDasharray={share ? undefined : "2 3"} />
      {share > 0 && <path d={`M13 3 A10 10 0 0 1 13 23 A${Math.abs(k)} 10 0 0 ${k > 0 ? 0 : 1} 13 3 Z`} fill="hsl(var(--chart-5))" fillOpacity={0.75} />}
    </svg>
  )
}

/** One entry as a small petal, in the colour of how it felt. Always shown beside the mood word. */
export function PetalGlyph({ tone, size = 18, className }: { tone: Tone; size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 18 18" width={size} height={size} aria-hidden className={className} data-soul="petal">
      <path
        d="M9 16 C 14 12 14 5 9 2 C 4 5 4 12 9 16 Z"
        fill={TONE_FILL[tone]}
        fillOpacity={tone === "neutral" ? 0.4 : 0.5}
        stroke={INK}
        strokeWidth={0.7}
        transform="rotate(28 9 9)"
      />
    </svg>
  )
}
