import { useState } from "react"
import { useJourney } from "../../hooks/useJourney"
import { isJourneyPreview } from "../../lib/unlocks/preview"
import { saveSimulation, useSimulation } from "../../lib/unlocks/store"
import { advance, answerOpen, jumpTo, JUMP_PRESETS, startSimulation } from "./simulatorModel"

const fmt = (n: number) => n.toLocaleString("en-US")
const dateOf = (iso: string) => iso.slice(0, 10)

/** Walk the unlock journey day by day. Preview only; mounted once per layout. */
export function SimulatorPanel({ placement }: { placement: "desktop" | "phone" }) {
  if (!isJourneyPreview()) return null
  return <Panel placement={placement} />
}

function Panel({ placement }: { placement: "desktop" | "phone" }) {
  const [open, setOpen] = useState(false)
  const [jumping, setJumping] = useState(false)
  const sim = useSimulation()
  const { state, record } = useJourney()

  const phone = placement === "phone"
  const btn = `${phone ? "min-h-11" : "min-h-9"} rounded-md border border-border px-3 text-sm text-foreground hover:text-primary`
  const anchor = phone
    ? "fixed left-4 z-40 bottom-[calc(56px+env(safe-area-inset-bottom)+8px)]"
    : "fixed bottom-4 left-4 z-40"

  return (
    <div className={anchor} data-testid="journey-simulator">
      {open && (
        <section
          role="dialog"
          aria-label="Journey preview"
          className={`mb-2 max-h-[70vh] overflow-y-auto rounded-md border border-border bg-popover p-4 text-popover-foreground ${phone ? "w-[calc(100vw-2rem)]" : "w-[380px]"}`}
        >
          <p className="text-xs text-muted-foreground">Simulated. Your real journal and karma are untouched.</p>

          {sim ? (
            <>
              <div className="mt-3 flex items-baseline gap-6 border-t border-border pt-3">
                <p className="text-xs text-muted-foreground">Day <span className="ml-1 font-mono text-base tabular-nums text-foreground" data-testid="sim-day">{sim.day}</span></p>
                <p className="text-xs text-muted-foreground">Karma earned <span className="ml-1 font-mono text-base tabular-nums text-foreground" data-testid="sim-karma">{fmt(sim.earned)}</span></p>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className={btn} onClick={() => saveSimulation(advance(sim, 1))}>Next day</button>
                <button type="button" className={btn} onClick={() => saveSimulation(advance(sim, 7))}>Next week</button>
                <button type="button" className={btn} aria-expanded={jumping} onClick={() => setJumping((v) => !v)}>Jump to day…</button>
                <button type="button" className={btn} onClick={() => saveSimulation(answerOpen(sim, state.steps))}>Answer every open topic</button>
              </div>
              {jumping && (
                <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Jump to day">
                  {JUMP_PRESETS.map((d) => (
                    <button key={d} type="button" className={`${btn} font-mono tabular-nums`} onClick={() => { saveSimulation(jumpTo(sim, d)); setJumping(false) }}>
                      {d}
                    </button>
                  ))}
                </div>
              )}
              <button type="button" className={`${btn} mt-3 !text-destructive`} onClick={() => saveSimulation(null)}>Stop</button>
            </>
          ) : (
            <button type="button" className={`${btn} mt-3`} onClick={() => saveSimulation(startSimulation(new Date()))}>
              Start a simulated journey
            </button>
          )}

          <p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">Chat voices</p>
          <ul aria-label="Chat voices">
            {state.modes.map((m) => (
              <li key={m.id} data-open={m.open} className="flex justify-between border-t border-border py-1.5 text-sm first:border-t-0">
                <span className="capitalize">{m.id}</span>
                <span className={`font-mono text-xs ${m.open ? "text-primary" : "text-muted-foreground"}`}>{m.open ? "open" : "closed"}</span>
              </li>
            ))}
          </ul>

          <p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">The ladder</p>
          <ul aria-label="Ladder">
            {state.steps.map((s) => {
              const answered = s.kind === "soul" ? s.answeredOn[s.answeredOn.length - 1] : record.blueprintReviewed[s.id]
              return (
                <li key={s.id} data-open={s.open} className="flex items-baseline gap-2 border-t border-border py-1.5 text-xs first:border-t-0">
                  <span className="w-10 shrink-0 text-right font-mono tabular-nums text-muted-foreground">{fmt(s.at)}</span>
                  <span className={`min-w-0 flex-1 ${s.open ? "text-foreground" : "text-muted-foreground"}`}>{s.label}</span>
                  <span className={`shrink-0 font-mono ${s.open ? "text-primary" : "text-muted-foreground"}`}>{s.open ? "open" : "closed"}</span>
                  <span className="w-[72px] shrink-0 text-right font-mono tabular-nums text-muted-foreground">{answered ? dateOf(answered) : "—"}</span>
                </li>
              )
            })}
          </ul>
        </section>
      )}
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className={`${btn} bg-background`}>
        Journey preview{sim ? <span className="ml-2 font-mono tabular-nums text-muted-foreground">day {sim.day}</span> : null}
      </button>
    </div>
  )
}
