import type { BadgeId } from "../../lib/share/types"

export interface BadgeMarkProps {
  id: BadgeId
  size?: number
  /** Drawn faint when not yet earned. */
  earned?: boolean
  className?: string
}

/** A badge's small line drawing. Placeholder: the badges package draws them. */
export function BadgeMark({ size = 40, className }: BadgeMarkProps) {
  return <svg viewBox="0 0 40 40" width={size} height={size} className={className} aria-hidden />
}
