import type { ShareCard } from "../../lib/share/types"

export interface ShareCardDialogProps {
  card: ShareCard | null
  onClose: () => void
}

/** Shows a share card, lets the person add one line, then sends or saves it. Placeholder until the cards package lands. */
export function ShareCardDialog(_props: ShareCardDialogProps) {
  return null
}
