import type { Entry } from "../../lib/airtable"

/** Whose journal a download holds: the signed-in account, or the demo journal a visitor is looking at. */
export interface ExportOwner {
  kind: "account" | "demo"
  /** Email or name of the account, or the demo persona's name. */
  name: string
}

export interface EntriesExport {
  app: "Becoming"
  exportedAt: string
  journal: string
  demo: boolean
  count: number
  entries: Entry[]
}

function newestFirst(entries: Entry[]): Entry[] {
  return [...entries].sort((a, b) => (b.timestamp || b.date).localeCompare(a.timestamp || a.date))
}

function journalLabel(owner: ExportOwner): string {
  return owner.kind === "demo" ? `${owner.name} (demo journal)` : owner.name
}

export function toExport(entries: Entry[], owner: ExportOwner, now: Date): EntriesExport {
  return {
    app: "Becoming",
    exportedAt: now.toISOString(),
    journal: journalLabel(owner),
    demo: owner.kind === "demo",
    count: entries.length,
    entries: newestFirst(entries),
  }
}

export function toMarkdown(entries: Entry[], owner: ExportOwner, now: Date): string {
  const lines = [
    `# Becoming journal: ${journalLabel(owner)}`,
    "",
    `Downloaded ${now.toISOString().slice(0, 10)}. ${entries.length} ${entries.length === 1 ? "entry" : "entries"}, newest first.`,
  ]
  for (const e of newestFirst(entries)) {
    const heading = [e.date?.slice(0, 10), e.type].filter(Boolean).join(" · ")
    lines.push("", `## ${heading || "Undated entry"}`, "")
    if (e.name) lines.push(`**${e.name}**`, "")
    lines.push(e.text?.trim() || "(no text)")
    const facts = [
      e.inferredMode && `Mood: ${e.inferredMode}`,
      e.inferredEnergy && `Energy: ${e.inferredEnergy}`,
      e.sentimentAI && `Sentiment: ${e.sentimentAI}`,
      e.themeTagsAI?.length ? `Themes: ${e.themeTagsAI.join(", ")}` : "",
    ].filter(Boolean)
    if (facts.length) lines.push("", facts.join(" · "))
    if (e.nextAction) lines.push("", `Next step: ${e.nextAction}`)
  }
  return lines.join("\n") + "\n"
}

export function downloadFile(filename: string, body: string, type: string) {
  const url = URL.createObjectURL(new Blob([body], { type }))
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  // Revoking at once can cancel the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
