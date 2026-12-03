// Entry Processing Route - Orchestrates the 4-agent pipeline
import { uidOf } from "../lib/auth"
import { Request, Response } from "express"
import { classifyIntent } from "../agents/intentAgent"
import { analyzeEmotion } from "../agents/emotionAgent"
import { extractThemes } from "../agents/themeAgent"
import { generateInsights } from "../agents/insightAgent"
import { analyzeForDecomposition } from "../agents/decompositionAgent"
import {
  createEntry as dbCreateEntry,
  updateEntry as dbUpdateEntry,
  getUserProfile,
  findEntryForUser,
  dbEntryToRecord,
  insertPendingEntry,
  getEntryRow,
  claimEntryAnalysis,
  finishEntryAnalysis,
  findAbandonedEntries,
  type EntryRecord,
  type EntryRow,
  type EntryProcessingStatus,
} from "../lib/db"
import { embedEntry } from "../lib/embeddings"
import {
  type UserContext,
  createEmptyUserContext,
} from "../lib/userContextBuilder"
import {
  ProcessEntryRequest,
  ProcessEntryResponse,
  ProcessingResult,
  EntryType,
  EntryFormat,
  ENTRY_TYPES,
  ENTRY_FORMATS,
  ChildEntryResult,
  DecompositionAgentOutput,
} from "../types"

/**
 * Build a UserContext from a user profile fetched from the database.
 * Returns undefined if no profile exists (agents fall back to generic behavior).
 */
async function buildUserContextFromProfile(userId?: string): Promise<UserContext | undefined> {
  if (!userId) return undefined;

  try {
    const profile = await getUserProfile(userId);
    if (!profile) return undefined;

    const ctx: UserContext = createEmptyUserContext();

    // Profile basics
    ctx.profile.displayName = profile.displayName || "";
    ctx.profile.ageRange = profile.personalization?.ageRange || null;
    ctx.profile.profession = profile.personalization?.profession || null;
    ctx.profile.stressLevel = profile.personalization?.stressLevel || null;
    ctx.profile.emotionalOpenness = profile.personalization?.emotionalOpenness || null;
    ctx.profile.personalGoal = profile.personalization?.personalGoal || null;
    ctx.profile.selectedMemoryTopics = profile.personalization?.selectedMemoryTopics || [];

    // Life blueprint
    if (profile.lifeBlueprint) {
      ctx.blueprint.vision = (profile.lifeBlueprint.vision || []).map(v => ({
        text: v.text,
        category: v.category || "other",
      }));
      ctx.blueprint.antiVision = (profile.lifeBlueprint.antiVision || []).map(v => ({
        text: v.text,
        category: v.category || "other",
      }));
      ctx.blueprint.levers = (profile.lifeBlueprint.levers || []).map(l => ({
        name: l.name,
        description: l.description || "",
        pushesToward: l.pushesToward || "vision",
      }));
      ctx.blueprint.completedSections = profile.lifeBlueprint.completedSections || [];

      // Time horizon goals
      const thGoals = profile.lifeBlueprint.timeHorizonGoals || [];
      for (const g of thGoals) {
        if (g.completed) continue;
        const horizon = g.horizon as keyof typeof ctx.blueprint.timeHorizonGoals;
        if (horizon && ctx.blueprint.timeHorizonGoals[horizon]) {
          ctx.blueprint.timeHorizonGoals[horizon].push(g.text);
        }
      }

      // Key reflections
      const responses = profile.lifeBlueprint.responses || [];
      for (const r of responses) {
        ctx.blueprint.keyReflections[r.questionId] = r.answer;
      }
    }

    // Gamification stats (for completeness, though agents skip these)
    if (profile.gamification) {
      ctx.stats.totalEntries = (profile.gamification as any).totalEntriesLogged || 0;
      ctx.stats.streakDays = (profile.gamification as any).streakDays || 0;
      ctx.stats.karmaPoints = (profile.gamification as any).karma || 0;
    }

    // Soul mapping
    if (profile.gamification && (profile.gamification as any).completedSoulMappingTopics) {
      ctx.soulMapping.completedTopics = (profile.gamification as any).completedSoulMappingTopics || [];
      ctx.soulMapping.totalCompleted = ctx.soulMapping.completedTopics.length;
    }

    return ctx;
  } catch (err) {
    console.warn("[Entry] Failed to build user context, proceeding without personalization:", err);
    return undefined;
  }
}

/**
 * Process a single piece of text through the 4-agent pipeline
 * Returns the processing result and fields for Airtable
 */
async function processTextThroughPipeline(
  text: string,
  userProvidedType?: EntryType,
  userProvidedFormat?: EntryFormat,
  userContext?: UserContext
) {
  // Step 1: Intent Classification (light personalization)
  console.log("[Agent 1] Classifying intent...")
  const intent = await classifyIntent(text, userContext)

  // Use user-provided type/format if valid, otherwise use AI-classified
  const finalType: EntryType =
    userProvidedType && ENTRY_TYPES.includes(userProvidedType)
      ? userProvidedType
      : intent.type

  const finalFormat: EntryFormat =
    userProvidedFormat && ENTRY_FORMATS.includes(userProvidedFormat)
      ? userProvidedFormat
      : intent.format

  // Step 2: Emotional Analysis (calibrated to user baselines)
  console.log("[Agent 2] Analyzing emotion...")
  const emotion = await analyzeEmotion(text, finalType, userContext)

  // Step 3: Theme Extraction (goal-aware pattern detection)
  console.log("[Agent 3] Extracting themes...")
  const themes = await extractThemes(text, finalType, emotion.inferredMode, userContext)

  // Step 4: Insight Generation (fully personalized)
  console.log("[Agent 4] Generating insights...")
  const insights = await generateInsights(text, { intent, emotion, themes }, userContext)

  return { intent, emotion, themes, insights, finalType, finalFormat }
}

type EntryAnalysis = Awaited<ReturnType<typeof analyseEntryText>>

/** The AI half of saving an entry: the 4 agents, then decomposition when the entry asks for it. */
async function analyseEntryText(
  text: string,
  options: {
    type?: EntryType
    format?: EntryFormat
    autoDecompose: boolean
    userContext?: UserContext
  }
) {
  const result = await processTextThroughPipeline(text, options.type, options.format, options.userContext)

  let decomposition: DecompositionAgentOutput | undefined
  if (
    options.autoDecompose &&
    (result.intent.isConsolidated || result.finalFormat === "Consolidated" || result.finalFormat === "End of Day")
  ) {
    console.log("[Agent 5] Analyzing for decomposition...")
    decomposition = await analyzeForDecomposition(text)
  }
  const isDecomposed = !!decomposition && decomposition.shouldDecompose && decomposition.events.length > 1

  return { ...result, decomposition, isDecomposed }
}

function analysisFields(analysis: EntryAnalysis) {
  const { intent, emotion, themes, insights, finalType, finalFormat, decomposition, isDecomposed } = analysis
  return {
    name: intent.name,
    type: finalType,
    format: finalFormat,
    snapshot: intent.snapshot,
    inferredMode: emotion.inferredMode,
    inferredEnergy: emotion.inferredEnergy,
    energyShape: emotion.energyShape,
    sentiment: emotion.sentimentAI,
    contradiction: themes.contradiction || undefined,
    themeTags: themes.themeTagsAI,
    loops: themes.loops || undefined,
    summaryAi: insights.summaryAI,
    actionableInsightsAi: insights.actionableInsightsAI,
    nextAction: insights.nextAction,
    isDecomposed,
    decompositionCount: isDecomposed ? decomposition!.eventCount : 0,
    overarchingTheme: decomposition?.overarchingTheme || undefined,
  }
}

function countWords(text: string): number {
  return text.split(/\s+/).filter(word => word.length > 0).length
}

/** Child entries are best-effort: the parent already holds every word. */
async function createChildEntries(
  parentId: string,
  userId: string,
  date: string,
  decomposition: DecompositionAgentOutput,
  userContext?: UserContext
): Promise<ChildEntryResult[]> {
  console.log(`[Decomposition] Detected ${decomposition.eventCount} events, creating child entries...`)
  const childEntries: ChildEntryResult[] = []

  for (const event of decomposition.events) {
    try {
      console.log(`[Child Entry ${event.sequenceOrder}] Processing: "${event.text.substring(0, 50)}..."`)

      const childProcessing = await processTextThroughPipeline(
        event.text,
        event.suggestedType,
        "Daily Log", // Child entries are always Daily Log format
        userContext
      )

      const childRecord = await dbCreateEntry({
        userId,
        text: event.text,
        name: childProcessing.intent.name,
        type: childProcessing.finalType,
        format: "Daily Log",
        date,
        snapshot: childProcessing.intent.snapshot,
        inferredMode: childProcessing.emotion.inferredMode,
        inferredEnergy: childProcessing.emotion.inferredEnergy,
        energyShape: childProcessing.emotion.energyShape,
        sentiment: childProcessing.emotion.sentimentAI,
        contradiction: childProcessing.themes.contradiction || undefined,
        themeTags: childProcessing.themes.themeTagsAI,
        loops: childProcessing.themes.loops || undefined,
        summaryAi: childProcessing.insights.summaryAI,
        actionableInsightsAi: childProcessing.insights.actionableInsightsAI,
        nextAction: childProcessing.insights.nextAction,
        entryLengthWords: countWords(event.text),
        metaFlag: "Decomposed Entry",
        isSummary: false,
        parentEntryId: parentId,
        sequenceOrder: event.sequenceOrder,
        approximateTime: event.approximateTime || undefined,
      })

      embedEntry(childRecord.id, userId, event.text).catch(() => {})

      childEntries.push({
        id: childRecord.id,
        parentId,
        sequenceOrder: event.sequenceOrder,
        fields: childRecord.fields as unknown as Record<string, unknown>,
      })

      console.log(`[Child Entry ${event.sequenceOrder}] Created: ${childRecord.id}`)
    } catch (childError) {
      console.error(`[Child Entry ${event.sequenceOrder}] Failed:`, childError)
    }
  }

  return childEntries
}

// ── Entry lifecycle: save the words, then analyse them ──────────────────────
// Kept free of the database and the AI so the sequence can be exercised with stubs.

/** One stored entry as the lifecycle sees it. `attempt` names the run allowed to record its analysis. */
export interface StoredEntry {
  id: string
  text: string
  status: EntryProcessingStatus
  attempt: number
  error: string | null
  record: EntryRecord
}

/** Persistence for the lifecycle. `finish` returns null when the run no longer holds the claim. */
export interface EntryStore<A> {
  get(id: string): Promise<StoredEntry | null>
  claim(id: string, rule: ClaimRule): Promise<StoredEntry | null>
  finish(
    entry: StoredEntry,
    result: { status: "done"; analysis: A } | { status: "failed"; error: string }
  ): Promise<StoredEntry | null>
}

/** A person's retry has no attempt cap; the sweep passes one. */
export interface ClaimRule {
  staleMs: number
  maxAttempts?: number
}

export interface Analyser<A> {
  analyse(text: string): Promise<A>
  /** Best-effort follow-ups (embedding, child entries) for the run that recorded the analysis. */
  afterDone(entry: StoredEntry, analysis: A): Promise<void>
}

export interface LifecycleTiming {
  /** How long a request waits for the analysis before replying `pending`. */
  replyWaitMs: number
  /** An analysis still running after this is abandoned and the entry marked failed. */
  deadlineMs: number
  /** A pending entry untouched for this long is treated as an abandoned run. */
  staleMs: number
}

/** The 60 s proxy read timeout bounds the reply; the deadline bounds runaway LLM calls; stale must exceed the deadline. */
export const ENTRY_TIMING: LifecycleTiming = {
  replyWaitMs: 25_000,
  deadlineMs: 3 * 60_000,
  staleMs: 10 * 60_000,
}

export type EntryOutcome<A> =
  | { status: "done"; entry: StoredEntry; analysis?: A }
  | { status: "failed"; entry: StoredEntry; error: string }
  | { status: "pending"; entry: StoredEntry }

function outcomeOf<A>(entry: StoredEntry): EntryOutcome<A> {
  if (entry.status === "done") return { status: "done", entry }
  if (entry.status === "failed") return { status: "failed", entry, error: entry.error ?? "Analysis failed" }
  return { status: "pending", entry }
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

function withDeadline<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Analysis took longer than ${Math.round(ms / 1000)} s`)), ms)
  })
  return Promise.race([work, deadline]).finally(() => clearTimeout(timer))
}

async function currentOutcome<A>(store: EntryStore<A>, entry: StoredEntry): Promise<EntryOutcome<A>> {
  return outcomeOf(((await store.get(entry.id)) ?? entry))
}

/**
 * Runs the analysis for an entry this caller has claimed. An AI failure or a
 * blown deadline becomes "failed"; a database failure propagates.
 */
export async function runClaimedAnalysis<A>(
  entry: StoredEntry,
  store: EntryStore<A>,
  analyser: Analyser<A>,
  timing: Pick<LifecycleTiming, "deadlineMs">
): Promise<EntryOutcome<A>> {
  let analysis: A
  try {
    analysis = await withDeadline(analyser.analyse(entry.text), timing.deadlineMs)
  } catch (error) {
    const message = errorMessage(error)
    console.error(`[Entry] Analysis failed for ${entry.id}; text kept for retry:`, message)
    const failed = await store.finish(entry, { status: "failed", error: message })
    return failed ? { status: "failed", entry: failed, error: message } : currentOutcome(store, entry)
  }

  const done = await store.finish(entry, { status: "done", analysis })
  if (!done) return currentOutcome(store, entry)
  analyser.afterDone(done, analysis).catch((error) => console.error(`[Entry] Follow-up for ${done.id} failed:`, error))
  return { status: "done", entry: done, analysis }
}

/**
 * Waits up to `waitMs` for a run, then replies `pending` while it carries on.
 * The words are already stored, so a database error while recording the
 * result also reads as pending: the row stays retryable once stale.
 */
function replyWithin<A>(run: Promise<EntryOutcome<A>>, entry: StoredEntry, waitMs: number): Promise<EntryOutcome<A>> {
  const pending: EntryOutcome<A> = { status: "pending", entry }
  const settled = run.catch((error) => {
    console.error(`[Entry] Recording the analysis of ${entry.id} failed; it stays pending:`, error)
    return pending
  })
  let timer: ReturnType<typeof setTimeout> | undefined
  const waited = new Promise<EntryOutcome<A>>((resolve) => {
    timer = setTimeout(() => resolve(pending), waitMs)
  })
  return Promise.race([settled, waited]).finally(() => clearTimeout(timer))
}

/**
 * Stores the words, then analyses them. A repeat of the same Save (same client
 * id) returns the stored row as it stands and never analyses again. An insert
 * failure propagates: nothing was stored, so the device keeps the words.
 */
export async function saveEntry<A>(
  insertPending: () => Promise<{ entry: StoredEntry; created: boolean }>,
  store: EntryStore<A>,
  analyser: Analyser<A>,
  timing: LifecycleTiming
): Promise<EntryOutcome<A>> {
  const { entry, created } = await insertPending()
  if (!created) return outcomeOf(entry)
  return replyWithin(runClaimedAnalysis(entry, store, analyser, timing), entry, timing.replyWaitMs)
}

/** A person's retry. If another run holds the entry, or it is done, the entry is returned as it stands. */
export async function retryEntry<A>(
  entry: StoredEntry,
  store: EntryStore<A>,
  analyser: Analyser<A>,
  timing: LifecycleTiming
): Promise<EntryOutcome<A>> {
  const claimed = await store.claim(entry.id, { staleMs: timing.staleMs })
  if (!claimed) return currentOutcome(store, entry)
  return replyWithin(runClaimedAnalysis(claimed, store, analyser, timing), claimed, timing.replyWaitMs)
}

export const SWEEP = { maxAttempts: 3, batch: 3, firstDelayMs: 60_000, everyMs: 5 * 60_000 }

/**
 * Finishes abandoned entries one at a time, so a sweep never holds more than
 * one pipeline in memory. The attempt cap counts every run, the first save
 * included, so an entry that always fails (say, no LLM credit) stops after a few.
 */
export async function sweepEntries<A, C extends { id: string }>(
  candidates: C[],
  store: EntryStore<A>,
  analyserFor: (candidate: C) => Promise<Analyser<A>>,
  timing: Pick<LifecycleTiming, "staleMs" | "deadlineMs">,
  maxAttempts: number
): Promise<Array<EntryOutcome<A>>> {
  const outcomes: Array<EntryOutcome<A>> = []
  for (const candidate of candidates) {
    const claimed = await store.claim(candidate.id, { staleMs: timing.staleMs, maxAttempts })
    if (!claimed) continue
    outcomes.push(await runClaimedAnalysis(claimed, store, await analyserFor(candidate), timing))
  }
  return outcomes
}

// ── The database and AI behind the lifecycle ────────────────────────────────

function storedEntry(row: EntryRow): StoredEntry {
  return {
    id: row.id,
    text: row.text,
    status: row.processingStatus,
    attempt: row.processingAttempts,
    error: row.processingError,
    record: dbEntryToRecord(row),
  }
}

const databaseStore: EntryStore<EntryAnalysis> = {
  get: async (id) => {
    const row = await getEntryRow(id)
    return row && storedEntry(row)
  },
  claim: async (id, rule) => {
    const row = await claimEntryAnalysis(id, rule)
    return row && storedEntry(row)
  },
  finish: async (entry, result) => {
    const row = await finishEntryAnalysis(
      entry.id,
      entry.attempt,
      result.status === "done" ? { status: "done", fields: analysisFields(result.analysis) } : result
    )
    return row && storedEntry(row)
  },
}

function pipelineFor(
  owner: { firebaseUid: string; date: string },
  options: Parameters<typeof analyseEntryText>[1]
): Analyser<EntryAnalysis> {
  return {
    analyse: (text) => analyseEntryText(text, options),
    afterDone: async (entry, analysis) => {
      embedEntry(entry.id, owner.firebaseUid, entry.text).catch(() => {})
      if (analysis.isDecomposed && analysis.decomposition) {
        await createChildEntries(entry.id, owner.firebaseUid, owner.date, analysis.decomposition, options.userContext)
      }
    },
  }
}

let sweepRunning = false

/** Finishes a few abandoned entries. Overlapping calls in one process are skipped; across processes the claim decides. */
export async function sweepAbandonedEntries() {
  if (sweepRunning) return
  sweepRunning = true
  try {
    const candidates = await findAbandonedEntries({
      staleMs: ENTRY_TIMING.staleMs,
      maxAttempts: SWEEP.maxAttempts,
      limit: SWEEP.batch,
    })
    const outcomes = await sweepEntries(
      candidates,
      databaseStore,
      async (c) =>
        pipelineFor(
          { firebaseUid: c.firebaseUid, date: c.date },
          {
            type: c.type ?? undefined,
            format: c.format ?? undefined,
            autoDecompose: true,
            userContext: await buildUserContextFromProfile(c.firebaseUid),
          }
        ),
      ENTRY_TIMING,
      SWEEP.maxAttempts
    )
    if (outcomes.length > 0) {
      console.log(`[Entry] Sweep finished ${outcomes.map((o) => `${o.entry.id}:${o.status}`).join(", ")}`)
    }
  } catch (error) {
    console.error("[Entry] Sweep failed:", error)
  } finally {
    sweepRunning = false
  }
}

/** Starts the sweep shortly after boot, then on a timer that never keeps the process alive. */
export function startEntrySweep() {
  setTimeout(() => void sweepAbandonedEntries(), SWEEP.firstDelayMs).unref()
  setInterval(() => void sweepAbandonedEntries(), SWEEP.everyMs).unref()
}

type ProcessEntryReply = ProcessEntryResponse & { pending?: boolean }

/** The process-entry reply. `success` and `entry` are what the deployed older frontend reads. */
function replyFor(outcome: EntryOutcome<EntryAnalysis>): ProcessEntryReply {
  const entry = {
    id: outcome.entry.id,
    fields: outcome.entry.record.fields as unknown as Record<string, unknown>,
  }
  if (outcome.status === "failed") return { success: true, pending: true, entry, error: outcome.error }
  if (outcome.status === "pending") return { success: true, pending: true, entry }
  if (!outcome.analysis) return { success: true, entry }

  const { intent, emotion, themes, insights, decomposition, isDecomposed } = outcome.analysis
  const processing: ProcessingResult = { intent, emotion, themes, insights, tokensUsed: 0, decomposition }
  return { success: true, entry, processing, decomposed: isDecomposed }
}

const CLIENT_ENTRY_ID = /^[A-Za-z0-9_-]{8,100}$/

/**
 * Save an entry, then analyse it
 * POST /api/process-entry
 * The text is stored before any AI runs. Sending the same clientEntryId again
 * returns that entry instead of storing a second one. The reply waits at most
 * ENTRY_TIMING.replyWaitMs for the analysis; past that it carries pending: true
 * and the analysis finishes in the background.
 */
export async function processEntry(
  req: Request<object, object, ProcessEntryRequest & { userId?: string; clientEntryId?: unknown }>,
  res: Response<ProcessEntryReply>
) {
  const {
    text,
    type: userProvidedType,
    format: userProvidedFormat,
    autoDecompose = true,
    date: userProvidedDate,
    clientEntryId,
  } = req.body
  const userId = uidOf(res)

  if (!text || typeof text !== "string" || text.trim().length === 0) {
    return res.status(400).json({
      success: false,
      error: "Text is required",
    })
  }
  if (clientEntryId !== undefined && (typeof clientEntryId !== "string" || !CLIENT_ENTRY_ID.test(clientEntryId))) {
    return res.status(400).json({ success: false, error: "Invalid clientEntryId" })
  }

  const trimmedText = text.trim()
  const dateStr = userProvidedDate || new Date().toISOString().split("T")[0]

  try {
    const userContext = await buildUserContextFromProfile(userId)
    const outcome = await saveEntry(
      async () => {
        const { row, created } = await insertPendingEntry({
          userId,
          clientEntryId,
          text: trimmedText,
          type: userProvidedType,
          format: userProvidedFormat,
          date: dateStr,
          entryLengthWords: countWords(trimmedText),
        })
        return { entry: storedEntry(row), created }
      },
      databaseStore,
      pipelineFor(
        { firebaseUid: userId, date: dateStr },
        { type: userProvidedType, format: userProvidedFormat, autoDecompose, userContext }
      ),
      ENTRY_TIMING
    )

    console.log(`[Entry] Stored entry ${outcome.entry.id} (${outcome.status})`)
    return res.json(replyFor(outcome))
  } catch (error) {
    console.error("[Entry] Saving the entry failed:", error)
    const errorMessage = error instanceof Error ? error.message : "Unknown error occurred"
    return res.status(500).json({
      success: false,
      error: errorMessage,
    })
  }
}

/**
 * Finish the analysis of one of the caller's own backlog entries
 * POST /api/entry/:id/reprocess
 */
export async function reprocessEntry(
  req: Request<{ id: string }, object, { userId?: string }>,
  res: Response<ProcessEntryReply>
) {
  const firebaseUid = uidOf(res)

  try {
    const row = await findEntryForUser(firebaseUid, req.params.id)
    if (!row) {
      return res.status(404).json({ success: false, error: "Entry not found" })
    }

    const outcome = await retryEntry(
      storedEntry(row),
      databaseStore,
      pipelineFor(
        { firebaseUid, date: row.date },
        {
          type: row.type ?? undefined,
          format: row.format ?? undefined,
          autoDecompose: true,
          userContext: await buildUserContextFromProfile(firebaseUid),
        }
      ),
      ENTRY_TIMING
    )

    console.log(`[Entry] Reprocess of ${row.id}: ${outcome.status}`)
    return res.json(replyFor(outcome))
  } catch (error) {
    console.error("[Entry] Reprocess failed:", error)
    const errorMessage = error instanceof Error ? error.message : "Unknown error occurred"
    return res.status(500).json({ success: false, error: errorMessage })
  }
}

/**
 * Update an existing entry - re-runs the full AI pipeline
 * PATCH /api/entry/:id
 */
export async function updateEntry(
  req: Request<{ id: string }, object, { text: string; type?: EntryType; format?: EntryFormat }>,
  res: Response
) {
  const { id: recordId } = req.params
  const { text, type: userProvidedType, format: userProvidedFormat } = req.body

  if (!recordId) {
    return res.status(400).json({ success: false, error: "Record ID is required" })
  }

  if (!text || typeof text !== "string" || text.trim().length === 0) {
    return res.status(400).json({ success: false, error: "Text is required" })
  }

  const trimmedText = text.trim()

  try {
    if (!(await findEntryForUser(uidOf(res), recordId))) {
      return res.status(404).json({ success: false, error: "Entry not found" })
    }
    console.log(`[Entry] Updating entry ${recordId}...`)

    // Run the full 4-agent AI pipeline
    const { intent, emotion, themes, insights, finalType, finalFormat } =
      await processTextThroughPipeline(trimmedText, userProvidedType, userProvidedFormat)

    // Calculate word count
    const wordCount = trimmedText.split(/\s+/).filter(word => word.length > 0).length

    // Update fields (preserve original Date/Timestamp)
    const record = await dbUpdateEntry(recordId, {
      name: intent.name,
      type: finalType,
      text: trimmedText,
      inferredMode: emotion.inferredMode,
      inferredEnergy: emotion.inferredEnergy,
      energyShape: emotion.energyShape,
      contradiction: themes.contradiction || undefined,
      snapshot: intent.snapshot,
      loops: themes.loops || undefined,
      nextAction: insights.nextAction,
      summaryAi: insights.summaryAI,
      actionableInsightsAi: insights.actionableInsightsAI,
      sentiment: emotion.sentimentAI,
      themeTags: themes.themeTagsAI,
      entryLengthWords: wordCount,
      processingStatus: "done",
      processingError: null,
      supersedeAnalysis: true,
    })
    console.log(`[Entry] Successfully updated entry: ${record.id}`)

    return res.json({
      success: true,
      entry: {
        id: record.id,
        fields: record.fields as unknown as Record<string, unknown>,
      },
    })
  } catch (error) {
    console.error("[Entry] Update failed:", error)
    const errorMessage = error instanceof Error ? error.message : "Unknown error occurred"
    return res.status(500).json({ success: false, error: errorMessage })
  }
}

/**
 * Soft delete an entry - sets Is Deleted? = true
 * DELETE /api/entry/:id
 */
export async function deleteEntry(
  req: Request<{ id: string }>,
  res: Response
) {
  const { id: recordId } = req.params

  if (!recordId) {
    return res.status(400).json({ success: false, error: "Record ID is required" })
  }

  try {
    if (!(await findEntryForUser(uidOf(res), recordId))) {
      return res.status(404).json({ success: false, error: "Entry not found" })
    }
    console.log(`[Entry] Soft deleting entry ${recordId}...`)
    const record = await dbUpdateEntry(recordId, { isDeleted: true })
    console.log(`[Entry] Successfully soft deleted entry: ${record.id}`)

    return res.json({
      success: true,
      entry: {
        id: record.id,
        fields: record.fields as unknown as Record<string, unknown>,
      },
    })
  } catch (error) {
    console.error("[Entry] Delete failed:", error)
    const errorMessage = error instanceof Error ? error.message : "Unknown error occurred"
    return res.status(500).json({ success: false, error: errorMessage })
  }
}

/**
 * Toggle bookmark status on an entry
 * PATCH /api/entry/:id/bookmark
 */
export async function toggleBookmark(
  req: Request<{ id: string }, object, { bookmarked: boolean }>,
  res: Response
) {
  const { id: recordId } = req.params
  const { bookmarked } = req.body

  if (!recordId) {
    return res.status(400).json({ success: false, error: "Record ID is required" })
  }

  if (typeof bookmarked !== "boolean") {
    return res.status(400).json({ success: false, error: "bookmarked (boolean) is required" })
  }

  try {
    if (!(await findEntryForUser(uidOf(res), recordId))) {
      return res.status(404).json({ success: false, error: "Entry not found" })
    }
    console.log(`[Entry] Setting bookmark=${bookmarked} for entry ${recordId}...`)
    const record = await dbUpdateEntry(recordId, { isBookmarked: bookmarked })
    console.log(`[Entry] Successfully updated bookmark for entry: ${record.id}`)

    return res.json({
      success: true,
      entry: {
        id: record.id,
        fields: record.fields as unknown as Record<string, unknown>,
      },
    })
  } catch (error) {
    console.error("[Entry] Toggle bookmark failed:", error)
    const errorMessage = error instanceof Error ? error.message : "Unknown error occurred"
    return res.status(500).json({ success: false, error: errorMessage })
  }
}
