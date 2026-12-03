import { Check } from "lucide-react"
import { cn } from "../../lib/utils"
import { BottomSheet } from "./BottomSheet"

interface TypeSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  types: string[]
  selected: string
  onSelect: (type: string) => void
}

/** Pick one entry type, or all of them. */
export function TypeSheet({ open, onOpenChange, types, selected, onSelect }: TypeSheetProps) {
  const options = ["", ...types]
  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title="Entry type" description="Show only one kind of entry">
      <ul className="divide-y border-y">
        {options.map((type) => (
          <li key={type || "all"}>
            <button
              type="button"
              onClick={() => {
                onSelect(type)
                onOpenChange(false)
              }}
              className={cn("flex min-h-12 w-full items-center justify-between text-left text-base transition-colors hover:text-primary", selected === type && "font-medium text-primary")}
            >
              {type || "All types"}
              {selected === type && <Check className="h-4 w-4" aria-hidden />}
            </button>
          </li>
        ))}
      </ul>
    </BottomSheet>
  )
}
