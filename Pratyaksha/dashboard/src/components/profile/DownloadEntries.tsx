import type { Entry } from "../../lib/airtable"
import { downloadFile, toExport, toMarkdown, type ExportOwner } from "./exportEntries"
import { hairlineButton } from "./ui"

interface DownloadEntriesProps {
  entries: Entry[] | undefined
  owner: ExportOwner
}

/** Two buttons that save the journal shown on this page: JSON for machines, Markdown for reading. */
export function DownloadEntries({ entries, owner }: DownloadEntriesProps) {
  const ready = entries !== undefined
  const stamp = () => new Date().toISOString().slice(0, 10)
  const base = owner.kind === "demo" ? "becoming-demo-journal" : "becoming-entries"

  const json = () => {
    if (!entries) return
    downloadFile(`${base}-${stamp()}.json`, JSON.stringify(toExport(entries, owner, new Date()), null, 2), "application/json")
  }
  const markdown = () => {
    if (!entries) return
    downloadFile(`${base}-${stamp()}.md`, toMarkdown(entries, owner, new Date()), "text/markdown")
  }

  return (
    <div className="flex flex-wrap gap-3">
      <button type="button" onClick={json} disabled={!ready} className={hairlineButton}>
        Download entries (JSON)
      </button>
      <button type="button" onClick={markdown} disabled={!ready} className={hairlineButton}>
        Download entries (Markdown)
      </button>
    </div>
  )
}
