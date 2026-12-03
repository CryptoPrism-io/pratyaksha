import type { ReactNode } from "react"

interface PageHeaderProps {
  title: string
  /** One quiet line under the title. */
  subtitle?: string
  /** Right-hand controls, such as the period button. A page has at most one period control, here. */
  actions?: ReactNode
}

/** The top of every desktop page. */
export function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  return (
    <header className="flex items-end justify-between gap-4 pb-6">
      <div>
        <h1 className="text-2xl font-semibold">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </header>
  )
}
