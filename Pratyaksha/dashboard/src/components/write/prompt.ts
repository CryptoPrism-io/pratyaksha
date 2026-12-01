import { ENTRY_TEMPLATES } from "../logs/LogEntryForm"

/** A bare list marker ("1.") from the gratitude template is scaffolding, not something written. */
const LIST_STUB = /^\d+\.$/

const TEMPLATE_LINES = new Set(
  ENTRY_TEMPLATES.flatMap((t) => t.prompt.split("\n").map((line) => line.trim())).filter(Boolean),
)

/** The prompt's questions as one quiet run of text, without the template's empty list markers. */
export function promptQuestions(prompt: string): string {
  return prompt
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !LIST_STUB.test(line))
    .join(" ")
}

/**
 * Whether the text holds anything the person wrote. Drafts from before prompts moved out of the text
 * can still carry template questions; those alone do not make an entry worth saving.
 */
export function hasOwnWords(text: string): boolean {
  return text
    .split("\n")
    .map((line) => line.trim())
    .some((line) => line && !TEMPLATE_LINES.has(line) && !LIST_STUB.test(line))
}
