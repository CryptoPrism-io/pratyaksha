import type { ReactNode, SVGProps } from "react"
import { BADGES } from "../../lib/share/badges"
import type { BadgeId } from "../../lib/share/types"

export interface BadgeMarkProps {
  id: BadgeId
  size?: number
  /** Drawn faint when not yet earned. */
  earned?: boolean
  className?: string
}

const INK = "hsl(var(--foreground))"
const GREEN = "--positive"
const OCHRE = "--chart-5"

type Line = SVGProps<SVGPathElement> & SVGProps<SVGCircleElement>
interface Pen {
  line: Line
  /** A wash of colour inside a shape; nothing when the badge is not yet earned. */
  tint: (token: string, alpha?: number) => string
}

/** A petal standing on the origin, pointing up. */
const petal = (length: number, width: number) =>
  `M0 0 C ${width} ${-length * 0.3} ${width} ${-length * 0.78} 0 ${-length} C ${-width} ${-length * 0.78} ${-width} ${-length * 0.3} 0 0 Z`

/** A moon as the soul glyphs draw it: the more days, the fuller. */
function moon(lit: number, { line, tint }: Pen) {
  const r = 9.5
  const k = r * (1 - 2 * lit)
  return (
    <>
      {lit < 1 && <path d={`M20 ${20 - r} A${r} ${r} 0 0 1 20 ${20 + r} A${Math.abs(k)} ${r} 0 0 ${k > 0 ? 0 : 1} 20 ${20 - r} Z`} stroke="none" fill={tint(OCHRE, 0.7)} />}
      <circle cx={20} cy={20} r={r} {...line} fill={lit >= 1 ? tint(OCHRE, 0.7) : "none"} />
      {lit < 1 && lit > 0 && <path d={`M20 ${20 - r} A${Math.abs(k)} ${r} 0 0 ${k > 0 ? 1 : 0} 20 ${20 + r}`} {...line} />}
    </>
  )
}

function flower(petals: number, length: number, token: string, { line, tint }: Pen, turn = 0) {
  return Array.from({ length: petals }, (_, i) => (
    <path key={`${token}${i}`} d={petal(length, length * 0.3)} transform={`translate(20 20) rotate(${turn + (i * 360) / petals})`} {...line} fill={tint(token, 0.32)} />
  ))
}

const DRAWINGS: Record<BadgeId, (pen: Pen) => ReactNode> = {
  "first-entry": ({ line, tint }) => (
    <>
      <path d="M20 33 C 19 29 21 26 20 23" {...line} />
      <path d="M20 30 C 16 29.5 13.5 27 13 24 C 16.5 24.5 19 26.5 20 30 Z" {...line} fill={tint(GREEN, 0.2)} />
      <path d="M20 23 C 25.5 19 25.5 12 20 7.5 C 14.5 12 14.5 19 20 23 Z" {...line} fill={tint(GREEN, 0.32)} />
    </>
  ),
  "streak-7": (pen) => moon(0.25, pen),
  "streak-14": (pen) => moon(0.5, pen),
  "streak-30": (pen) => moon(1, pen),
  "entries-25": (pen) => (
    <>
      {flower(5, 12, GREEN, pen)}
      <circle cx={20} cy={20} r={2} {...pen.line} fill={pen.tint(OCHRE, 0.9)} />
    </>
  ),
  "entries-100": (pen) => (
    <>
      {flower(8, 13, GREEN, pen)}
      {flower(8, 8, OCHRE, pen, 22.5)}
      <circle cx={20} cy={20} r={2} {...pen.line} fill={pen.tint(OCHRE, 0.9)} />
    </>
  ),
  "weeks-4": ({ line, tint }) => (
    <>
      <path d="M8 29.5 C 16 27.5 24 27.5 32 29.5" {...line} />
      {[
        [11, 19],
        [17, 14],
        [23, 17.5],
        [29, 12.5],
      ].map(([x, y]) => (
        <g key={x}>
          <path d={`M${x} 28.6 L${x} ${y + 2.6}`} {...line} />
          <circle cx={x} cy={y} r={2.6} {...line} fill={tint(GREEN, 0.4)} />
        </g>
      ))}
    </>
  ),
  "stage-deep": ({ line, tint }) => (
    <>
      {[0, 1, 2, 3].map((i) => (
        <circle key={i} cx={9.5 + i * 6.2} cy={23 - (i % 2) * 2.6} r={3.7} {...line} fill={tint(GREEN, 0.3)} />
      ))}
      <path d="M30.6 17.2 C 31.6 14.4 32.6 13 34 12" {...line} />
    </>
  ),
  "stage-core": ({ line, tint }) => (
    <>
      <path d="M10 9 L30 9 M20 9 L20 13" {...line} />
      <path d="M20 13 C 27 16.5 27 27.5 20 32.5 C 13 27.5 13 16.5 20 13 Z" {...line} fill={tint(OCHRE, 0.3)} />
      <path d="M15.6 19.5 L24.4 19.5 M15.2 24.5 L24.8 24.5" {...line} />
    </>
  ),
  "stage-whole": ({ line, tint }) => (
    <g transform="translate(20 20.5) scale(0.66) translate(-24 -21)">
      <path d="M24 20 C 30 6 42 6 45 14 C 42 22 32 24 24 22 Z" {...line} fill={tint(GREEN, 0.28)} />
      <path d="M24 20 C 18 6 6 6 3 14 C 6 22 16 24 24 22 Z" {...line} fill={tint(GREEN, 0.28)} />
      <path d="M24 22 C 30 26 34 32 31 36 C 27 34 25 28 24 24 M24 22 C 18 26 14 32 17 36 C 21 34 23 28 24 24" {...line} fill={tint(OCHRE, 0.25)} />
      <path d="M24 15 L24 31" {...line} />
    </g>
  ),
  "first-share": ({ line, tint }) => (
    <>
      <path d={petal(14, 4.4)} transform="translate(19 23) rotate(38)" {...line} fill={tint(GREEN, 0.32)} />
      <path d="M8.5 27 C 11.5 27.5 14 26.5 16 24.5" {...line} strokeDasharray="1.5 2.6" />
      <path d="M11 32 C 15 32 18.5 30 21 26.5" {...line} strokeDasharray="1.5 2.6" />
    </>
  ),
  "first-invite": ({ line, tint }) => (
    <>
      <path d={petal(15, 4.4)} transform="translate(20 29) rotate(-27)" {...line} fill={tint(GREEN, 0.32)} />
      <path d={petal(15, 4.4)} transform="translate(20 29) rotate(27)" {...line} fill={tint(OCHRE, 0.4)} />
    </>
  ),
}

/**
 * A badge's small line drawing, made from the app's own art: petals, moons and the moth's stages, each
 * inside the same ring. Not yet earned, the ring is the dotted ring of an empty day and the drawing is faint.
 * Rare badges carry a second, ochre ring.
 */
export function BadgeMark({ id, size = 40, earned = true, className }: BadgeMarkProps) {
  const pen: Pen = {
    line: {
      fill: "none",
      stroke: INK,
      strokeWidth: 1.15,
      strokeOpacity: earned ? 1 : 0.42,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      vectorEffect: "non-scaling-stroke",
    },
    tint: (token, alpha = 0.3) => (earned ? `hsl(var(${token}) / ${alpha})` : "none"),
  }
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} className={className} aria-hidden data-badge={id} data-earned={earned}>
      <circle
        cx={20}
        cy={20}
        r={18.8}
        fill="none"
        stroke={earned ? INK : "hsl(var(--neutral))"}
        strokeWidth={1}
        strokeDasharray={earned ? undefined : "2 3"}
        vectorEffect="non-scaling-stroke"
      />
      {BADGES[id].rare && (
        <circle cx={20} cy={20} r={16.6} fill="none" stroke={`hsl(var(${OCHRE}))`} strokeOpacity={earned ? 1 : 0.5} strokeWidth={0.9} vectorEffect="non-scaling-stroke" />
      )}
      {DRAWINGS[id](pen)}
    </svg>
  )
}
