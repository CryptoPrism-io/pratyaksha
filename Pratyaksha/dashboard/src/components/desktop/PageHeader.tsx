import type { ReactNode } from "react"

interface PageHeaderProps {
  title: string
  /** One quiet line under the title. */
  subtitle?: string
  /** Right-hand controls, such as the period button. A page has at most one period control, here. */
  actions?: ReactNode
}

/** The title row of every desktop page: title and a quiet line on the left, controls on the right. */
export function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  return (
    <header className="flex min-h-14 items-center justify-between gap-4 pb-5">
      <div className="min-w-0">
        <h1 className="font-serif text-3xl font-medium tracking-tight">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  )
}
