import { CHAT_MODES } from "../../config/chatModes"
import { useJourney } from "../../hooks/useJourney"
import { MonoNumbers } from "../write/MonoNumbers"
import type { ChatModeId } from "../../lib/unlocks/ladder"

/*
 * Render these only when isJourneyPreview(): the journey reads the journal, and Chat outside preview
 * should not start loading it. Every mode stays usable either way.
 */

function useModeNeeds(): Partial<Record<ChatModeId, string>> {
  const { preview, state } = useJourney()
  if (!preview) return {}
  return Object.fromEntries(state.modes.filter((m) => m.needs).map((m) => [m.id, `Opens with ${m.needs}`]))
}

/** One muted line per mode not open yet, under the desktop mode choice. */
export function ModeNeedsLines() {
  const needs = useModeNeeds()
  return (
    <>
      {CHAT_MODES.filter((m) => needs[m.id]).map((m) => (
        <p key={m.id} className="text-xs text-muted-foreground">
          {m.label}: <MonoNumbers text={`${needs[m.id]}.`} />
        </p>
      ))}
    </>
  )
}

/** The muted line inside one mode's row in the phone picker. */
export function ModeNeedLine({ id }: { id: ChatModeId }) {
  const need = useModeNeeds()[id]
  return need ? <span className="mt-0.5 block text-xs leading-snug text-muted-foreground"><MonoNumbers text={`${need}.`} /></span> : null
}
