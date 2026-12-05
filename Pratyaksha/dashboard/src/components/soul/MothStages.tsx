import type { UnlockState } from "../../lib/unlocks/engine"
import { cn } from "../../lib/utils"

/** The long journey as a moth's life. Soul Mapping's levels are its stages. */
export type MothStage = "egg" | "caterpillar" | "cocoon" | "moth"

const STAGES: { id: MothStage; label: string; means: string }[] = [
  { id: "egg", label: "Surface", means: "You are at the start: the easy questions." },
  { id: "caterpillar", label: "Deep", means: "You are growing: the Deep questions have opened." },
  { id: "cocoon", label: "Core", means: "You are in the cocoon: the Core questions have opened." },
  { id: "moth", label: "Whole", means: "You have answered every question at least once." },
]

/** Where someone is: every topic answered is the moth; otherwise the deepest level that has opened. */
export function mothStage(state: UnlockState): MothStage {
  const soul = state.steps.filter((s) => s.kind === "soul")
  if (soul.length > 0 && soul.every((s) => s.answeredOn.length > 0)) return "moth"
  if (soul.some((s) => s.kind === "soul" && s.tier === "core" && s.open)) return "cocoon"
  if (soul.some((s) => s.kind === "soul" && s.tier === "deep" && s.open)) return "caterpillar"
  return "egg"
}

const INK = "hsl(var(--foreground))"

function StageDrawing({ stage, now }: { stage: MothStage; now: boolean }) {
  const line = { fill: "none", stroke: INK, strokeWidth: now ? 1.3 : 0.9, strokeOpacity: now ? 1 : 0.5, strokeLinecap: "round" as const }
  const tint = (token: string, alpha: number) => (now ? `hsl(var(${token}) / ${alpha})` : "none")
  return (
    <svg viewBox="0 0 48 40" width={48} height={40} aria-hidden>
      {stage === "egg" && (
        <>
          <path d="M6 30 C 18 24 30 24 42 30" {...line} />
          <ellipse cx={24} cy={22} rx={5} ry={6.5} {...line} fill={tint("--chart-5", 0.35)} />
        </>
      )}
      {stage === "caterpillar" && (
        <>
          {[0, 1, 2, 3, 4].map((i) => (
            <circle key={i} cx={10 + i * 7} cy={26 - (i % 2) * 3} r={4} {...line} fill={tint("--positive", 0.3)} />
          ))}
          <path d="M40 20 C 42 15 44 13 46 12" {...line} />
        </>
      )}
      {stage === "cocoon" && (
        <>
          <path d="M8 6 L40 6 M24 6 L24 12 M19 20 L29 20 M18.5 26 L29.5 26" {...line} />
          <path d="M24 12 C 32 16 32 30 24 36 C 16 30 16 16 24 12 Z" {...line} fill={tint("--chart-5", 0.3)} />
        </>
      )}
      {stage === "moth" && (
        <>
          <path d="M24 20 C 30 6 42 6 45 14 C 42 22 32 24 24 22 Z" {...line} fill={tint("--positive", 0.25)} />
          <path d="M24 20 C 18 6 6 6 3 14 C 6 22 16 24 24 22 Z" {...line} fill={tint("--positive", 0.25)} />
          <path d="M24 22 C 30 26 34 32 31 36 C 27 34 25 28 24 24 M24 22 C 18 26 14 32 17 36 C 21 34 23 28 24 24" {...line} />
          <path d="M24 16 L24 30" {...line} strokeWidth={2} />
        </>
      )}
    </svg>
  )
}

/** The four stages in a row, with the current one in ink and a sentence saying where the person is. */
export function MothStages({ stage, className }: { stage: MothStage; className?: string }) {
  const current = STAGES.find((s) => s.id === stage)!
  return (
    <div className={className} data-soul="stages" data-stage={stage}>
      <p className="font-serif text-lg">{current.means}</p>
      <ol className="mt-3 grid grid-cols-4 gap-1 text-center text-xs text-muted-foreground" aria-label="Your journey">
        {STAGES.map((s) => (
          <li key={s.id} aria-current={s.id === stage ? "step" : undefined} className={cn(s.id === stage && "font-semibold text-foreground")}>
            <span className="mx-auto block w-12">
              <StageDrawing stage={s.id} now={s.id === stage} />
            </span>
            {s.label}
          </li>
        ))}
      </ol>
    </div>
  )
}
