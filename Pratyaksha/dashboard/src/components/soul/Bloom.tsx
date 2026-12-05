import type { CSSProperties } from "react"
import type { Tone } from "../journal/model"
import type { Petal } from "./bloomModel"

const TONE_FILL: Record<Tone, string> = {
  positive: "hsl(var(--positive))",
  negative: "hsl(var(--negative))",
  neutral: "hsl(var(--neutral))",
}
const INK = "hsl(var(--foreground))"
/** Petals sit around this point of the 260x236 drawing; the stem runs down from it. */
const CX = 130
const CY = 112
/** The golden angle: each petal turns this far from the last, so they never stack. */
const TURN = 137.5

interface BloomProps {
  petals: readonly Petal[]
  /** Width in CSS pixels; the height follows. */
  size?: number
  /** Words for people who cannot see the drawing (see describeBloom). */
  label: string
  /** Petals open one after another when the flower first appears. */
  animate?: boolean
  /** This petal has just been added: it is drawn stronger and opens on its own. */
  freshKey?: string
  className?: string
}

function petalPath(energy: number, index: number): string {
  const len = 40 + 30 * energy + 2.2 * Math.min(index, 16)
  const wid = 11 + 5 * energy
  return `M0 0 C ${wid} ${-len * 0.3} ${wid} ${-len * 0.78} 0 ${-len} C ${-wid} ${-len * 0.78} ${-wid} ${-len * 0.3} 0 0 Z`
}

/** A flower drawn from someone's entries. With no petals it is a closed bud. */
export function Bloom({ petals, size = 230, label, animate = false, freshKey, className }: BloomProps) {
  // Later petals are drawn first so the earliest sit on top, at the heart of the flower.
  const order = petals.map((p, i) => ({ p, i })).reverse()
  return (
    <svg
      viewBox="0 0 260 236"
      width={size}
      height={(size * 236) / 260}
      role="img"
      aria-label={label}
      className={className}
      data-soul="bloom"
      data-petals={petals.length}
    >
      <path d="M130 232 C 126 196 134 168 130 124" fill="none" stroke={INK} strokeWidth={1.2} strokeLinecap="round" className={animate ? "soul-stem" : undefined} />
      <path d="M129 196 C 108 190 98 176 96 164 C 112 166 124 178 129 196 Z" fill="hsl(var(--positive) / 0.16)" stroke={INK} strokeWidth={0.9} />
      <path d="M131 176 C 150 168 160 156 162 144 C 147 147 135 158 131 176 Z" fill="hsl(var(--positive) / 0.16)" stroke={INK} strokeWidth={0.9} />
      {petals.length === 0 ? (
        <path d="M130 124 C 142 112 142 92 130 78 C 118 92 118 112 130 124 Z" fill="hsl(var(--positive) / 0.2)" stroke={INK} strokeWidth={1} />
      ) : (
        <>
          <g className={animate ? "soul-bloom" : undefined}>
            {order.map(({ p, i }) => {
              const fresh = p.key === freshKey
              const style = {
                "--soul-turn": `${i * TURN}deg`,
                transform: `rotate(${i * TURN}deg)`,
                animationDelay: fresh ? "0.5s" : `${0.25 + (petals.length - i) * 0.07}s`,
              } as CSSProperties
              return (
                <g key={p.key} transform={`translate(${CX} ${CY})`}>
                  <path
                    d={petalPath(p.energy, i)}
                    fill={TONE_FILL[p.tone]}
                    fillOpacity={fresh ? 0.7 : p.tone === "neutral" ? 0.34 : 0.42}
                    stroke={INK}
                    strokeWidth={fresh ? 1.3 : 0.8}
                    strokeOpacity={0.75}
                    className={animate || fresh ? "soul-petal" : undefined}
                    style={style}
                  />
                </g>
              )
            })}
          </g>
          <circle cx={CX} cy={CY} r={5.5} fill="hsl(var(--chart-5))" stroke={INK} strokeWidth={0.8} />
        </>
      )}
    </svg>
  )
}
