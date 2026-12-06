import { Bloom } from "../soul/Bloom"
import type { Petal } from "../soul/bloomModel"

/** Bloom's own geometry (its centre, the golden angle, a mid-energy petal), so the outline lands where the next petal will. */
const CX = 130
const CY = 112
const TURN = 137.5
const MID_ENERGY = 0.5

function outline(index: number): string {
  const len = 40 + 30 * MID_ENERGY + 2.2 * Math.min(index, 16)
  const wid = 11 + 5 * MID_ENERGY
  return `M0 0 C ${wid} ${-len * 0.3} ${wid} ${-len * 0.78} 0 ${-len} C ${-wid} ${-len * 0.78} ${-wid} ${-len * 0.3} 0 0 Z`
}

interface NextPetalBloomProps {
  petals: readonly Petal[]
  /** Words for people who cannot see the drawing. */
  label: string
  size: number
  className?: string
}

/** This week's flower, still, with a dashed outline where the next entry's petal will open. */
export function NextPetalBloom({ petals, label, size, className }: NextPetalBloomProps) {
  const height = (size * 236) / 260
  return (
    <div className={className} style={{ position: "relative", width: size, height }} data-testid="next-petal-bloom">
      <Bloom petals={petals} size={size} label={label} className="block" />
      <svg viewBox="0 0 260 236" width={size} height={height} aria-hidden className="absolute inset-0" data-soul="next-petal">
        <g transform={`translate(${CX} ${CY}) rotate(${petals.length * TURN})`}>
          <path d={outline(petals.length)} fill="none" stroke="hsl(var(--foreground))" strokeWidth={1.4} strokeDasharray="3 5" strokeLinecap="round" />
        </g>
      </svg>
    </div>
  )
}
