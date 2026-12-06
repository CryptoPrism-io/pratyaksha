interface WriteWelcomeProps {
  prompts: string[]
  onPick: (prompt: string) => void
}

/**
 * Questions drawn from the journal, offered on an empty page. They sit at the bottom, within thumb
 * reach; the hello and the opening question are at the top of the page (WriteInvitation).
 */
export function WriteWelcome({ prompts, onPick }: WriteWelcomeProps) {
  return (
    <section aria-label="Ideas to start" className="flex min-h-0 flex-1 flex-col justify-end gap-4 overflow-hidden pb-3">
      <div className="border-t border-border pt-3">
        <h2 className="mb-1 font-sans text-xs font-normal tracking-normal text-muted-foreground">Something to write about</h2>
        <ul>
          {prompts.map((prompt) => (
            <li key={prompt} className="border-b border-border last:border-b-0">
              <button
                type="button"
                onClick={() => onPick(prompt)}
                className="flex min-h-12 w-full items-center gap-3 py-2 text-left text-base transition-colors hover:text-primary"
              >
                {prompt}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
