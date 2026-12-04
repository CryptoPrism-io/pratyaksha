import type { ReactNode } from "react"
import { Link } from "react-router-dom"
import { useTheme } from "next-themes"
import { cn } from "@/lib/utils"

/** The moth in one colour (ink), so the sign-in pages carry no brand gradient. */
export function InkMoth({ className }: { className?: string }) {
  return (
    <svg width={32} height={26} viewBox="0 0 80 50" className={cn("text-foreground", className)} role="img" aria-label="Becoming logo">
      <ellipse cx="25" cy="25" rx="20" ry="14" fill="currentColor" opacity="0.18" />
      <ellipse cx="55" cy="25" rx="20" ry="14" fill="currentColor" opacity="0.18" />
      <ellipse cx="25" cy="25" rx="20" ry="14" fill="none" stroke="currentColor" strokeWidth="2" />
      <ellipse cx="55" cy="25" rx="20" ry="14" fill="none" stroke="currentColor" strokeWidth="2" />
      <ellipse cx="40" cy="25" rx="3" ry="12" fill="currentColor" />
      <line x1="38" y1="14" x2="32" y2="5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <line x1="42" y1="14" x2="48" y2="5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

function ThemeLink() {
  const { resolvedTheme, setTheme } = useTheme()
  const next = resolvedTheme === "dark" ? "light" : "dark"
  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      className="min-h-11 rounded px-3 text-sm text-muted-foreground transition-colors hover:text-foreground"
    >
      {next === "dark" ? "Dark mode" : "Light mode"}
    </button>
  )
}

interface AuthFrameProps {
  children: ReactNode
  wide?: boolean
}

/** Paper page for sign-in and sign-up: logo and theme link on top, one calm column below. */
export function AuthFrame({ children, wide = false }: AuthFrameProps) {
  return (
    <div className="min-h-[100vh] bg-background text-foreground">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/" aria-label="Becoming, home" className="inline-flex min-h-11 items-center gap-2 rounded">
          <InkMoth />
          <span className="font-serif text-xl font-medium tracking-tight text-foreground">Becoming</span>
        </Link>
        <ThemeLink />
      </header>
      <main className={cn("mx-auto w-full px-4 pb-16 pt-12 sm:pt-20", wide ? "max-w-3xl" : "max-w-sm")}>{children}</main>
    </div>
  )
}
