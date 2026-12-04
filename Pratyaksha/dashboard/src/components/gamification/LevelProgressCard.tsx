// Soul Mapping levels: entry counts open the Deep and Core topics. One ruled line says where you are.
import { useKarma } from "../../contexts/KarmaContext"
import { cn } from "../../lib/utils"

const LABEL = { surface: "Surface", deep: "Deep", core: "Core" } as const

interface LevelProgressCardProps {
  className?: string
}

export function LevelProgressCard({ className }: LevelProgressCardProps) {
  const { soulMappingProgress, nextUnlockLevel, entriesUntilNextLevel } = useKarma()
  return (
    <p className={cn("text-sm", className)}>
      Soul Mapping:{" "}
      <span className="font-mono tabular-nums">{soulMappingProgress.completed}</span> of{" "}
      <span className="font-mono tabular-nums">{soulMappingProgress.total}</span> topics;{" "}
      {nextUnlockLevel ? (
        <>
          {LABEL[nextUnlockLevel]} topics open after{" "}
          <span className="font-mono tabular-nums">{entriesUntilNextLevel}</span> more{" "}
          {entriesUntilNextLevel === 1 ? "entry" : "entries"}.
        </>
      ) : (
        "all levels open."
      )}
    </p>
  )
}
