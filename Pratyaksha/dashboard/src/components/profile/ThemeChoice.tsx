import { useTheme } from "next-themes"
import { cn } from "../../lib/utils"

const CHOICES = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "Same as device" },
] as const

/** Light, dark or the device's setting, as three plain choices. */
export function ThemeChoice() {
  const { theme, setTheme } = useTheme()
  const current = theme ?? "system"
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-3 text-sm">
      <span id="theme-label">Theme</span>
      <div role="radiogroup" aria-labelledby="theme-label" className="flex flex-wrap rounded border border-border">
        {CHOICES.map((c, i) => {
          const on = current === c.value
          return (
            <button
              key={c.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setTheme(c.value)}
              className={cn(
                "min-h-11 whitespace-nowrap px-3 text-sm transition-colors",
                i > 0 && "border-l border-border",
                on ? "bg-primary/10 font-medium text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {c.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
