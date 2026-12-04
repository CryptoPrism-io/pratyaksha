import { useTheme } from "next-themes"
import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react"
import { Toaster as Sonner } from "sonner"

type ToasterProps = React.ComponentProps<typeof Sonner>

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      // Line icons, in the four colours, instead of sonner's filled discs
      icons={{
        success: <CircleCheck className="h-4 w-4 text-primary" aria-hidden />,
        error: <CircleAlert className="h-4 w-4 text-destructive" aria-hidden />,
        warning: <TriangleAlert className="h-4 w-4 text-muted-foreground" aria-hidden />,
        info: <Info className="h-4 w-4 text-muted-foreground" aria-hidden />,
      }}
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-popover group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-none group-[.toaster]:rounded-md",
          description: "group-[.toast]:text-muted-foreground",
          actionButton:
            "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton:
            "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
