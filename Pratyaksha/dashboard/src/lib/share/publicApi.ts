/** Calls for the public page: the person's own copy (signed in) and the page anyone can read. */
import { apiFetch, apiUrl } from "../api"
import { readSnapshot } from "./publicSnapshot"
import type { PublicSnapshot } from "./types"

export interface MyPublicPage {
  snapshot: PublicSnapshot | null
  /** An admin has hidden the page while a report is looked at. */
  hidden: boolean
}

export type HandleCheck = "available" | "taken" | "blocked" | "invalid"

export class PublishError extends Error {
  code: "handle-taken" | "handle-blocked" | "handle-invalid" | "failed"
  constructor(code: PublishError["code"]) {
    super(code)
    this.code = code
  }
}

async function jsonOf(res: Response): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await res.json()
    return typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

export async function loadMyPublicPage(): Promise<MyPublicPage> {
  const res = await apiFetch("/api/public-profile")
  if (!res.ok) throw new Error("Could not load the public page")
  const body = await jsonOf(res)
  return { snapshot: readSnapshot(body.snapshot), hidden: body.hidden === true }
}

export async function publishPublicPage(snapshot: PublicSnapshot): Promise<MyPublicPage> {
  const res = await apiFetch("/api/public-profile", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(snapshot),
  })
  const body = await jsonOf(res)
  if (!res.ok) {
    const code = body.code
    throw new PublishError(code === "handle-taken" || code === "handle-blocked" || code === "handle-invalid" ? code : "failed")
  }
  // The server stamps the time; fall back to what was sent if it answered without the copy.
  return { snapshot: readSnapshot(body.snapshot) ?? snapshot, hidden: body.hidden === true }
}

export async function removePublicPage(): Promise<void> {
  const res = await apiFetch("/api/public-profile", { method: "DELETE" })
  if (!res.ok) throw new Error("Could not turn the public page off")
}

export async function checkHandle(handle: string, signal?: AbortSignal): Promise<HandleCheck> {
  const res = await fetch(apiUrl(`/api/public/handle/${encodeURIComponent(handle)}/available`), { signal })
  if (!res.ok) throw new Error("Could not check the handle")
  const body = await jsonOf(res)
  if (body.available === true) return "available"
  return body.reason === "blocked" || body.reason === "invalid" ? body.reason : "taken"
}

/** The page anyone can read. No sign-in token is sent. Null when there is no page (or it is off or hidden). */
export async function fetchPublicPage(handle: string): Promise<PublicSnapshot | null> {
  // "no-cache" asks the server each time, so someone who has just changed their page sees the change.
  const res = await fetch(apiUrl(`/api/public/${encodeURIComponent(handle)}`), { cache: "no-cache" })
  if (res.status === 404) return null
  if (!res.ok) throw new Error("Could not load this page")
  return readSnapshot((await jsonOf(res)).snapshot)
}

export async function reportPublicPage(handle: string): Promise<void> {
  const res = await fetch(apiUrl(`/api/public/${encodeURIComponent(handle)}/report`), { method: "POST" })
  // 429 means this visitor has already reported plenty: their reports were received.
  if (!res.ok && res.status !== 429) throw new Error("Could not send the report")
}
