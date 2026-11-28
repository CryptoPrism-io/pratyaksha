// Entry Processing Route - Orchestrates the 4-agent pipeline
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
  type EntryRecord,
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

// ── Entry lifecycle: save the words, then analyse them ──────────────────────
// Kept free of the database and the AI so the sequence can be exercised with stubs.

export interface SavedEntry {
  id: string
  text: string
  status: EntryProcessingStatus
  record: EntryRecord
}

export interface EntryLifecycle<A> {
  analyse(text: string): Promise<A>
  markDone(id: string, analysis: A): Promise<EntryRecord>
  markFailed(id: string, error: string): Promise<EntryRecord>
}

export type AnalysisOutcome<A> =
  | { status: "done"; record: EntryRecord; analysis: A }
  | { status: "failed"; record: EntryRecord; error: string }
  | { status: "unchanged"; record: EntryRecord }

/**
 * Runs the analysis for an entry whose text is already stored. An AI failure
 * becomes a "failed" outcome; a database failure propagates to the caller.
 */
export async function analyseSavedEntry<A>(
  entry: Pick<SavedEntry, "id" | "text">,
  lifecycle: EntryLifecycle<A>
): Promise<AnalysisOutcome<A>> {
  let analysis: A
  try {
    analysis = await lifecycle.analyse(entry.text)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error(`[Entry] Analysis failed for ${entry.id}; text kept for retry:`, message)
    return { status: "failed", record: await lifecycle.markFailed(entry.id, message), error: message }
  }
  return { status: "done", record: await lifecycle.markDone(entry.id, analysis), analysis }
}

export async function saveThenAnalyse<A>(
  text: string,
  insertPending: () => Promise<EntryRecord>,
  lifecycle: EntryLifecycle<A>
): Promise<AnalysisOutcome<A>> {
  const saved = await insertPending()
  return analyseSavedEntry({ id: saved.id, text }, lifecycle)
}

/** Completes a backlog entry. A finished entry is returned as it is. */
export async function reanalyseEntry<A>(
  entry: SavedEntry,
  lifecycle: EntryLifecycle<A>
): Promise<AnalysisOutcome<A>> {
  if (entry.status === "done") return { status: "unchanged", record: entry.record }
  return analyseSavedEntry(entry, lifecycle)
}

function databaseLifecycle(options: Parameters<typeof analyseEntryText>[1]): EntryLifecycle<EntryAnalysis> {
  return {
    analyse: (text) => analyseEntryText(text, options),
    markDone: (id, analysis) =>
      dbUpdateEntry(id, { ...analysisFields(analysis), processingStatus: "done", processingError: null }),
    markFailed: (id, error) => dbUpdateEntry(id, { processingStatus: "failed", processingError: error }),
  }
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

type ProcessEntryReply = ProcessEntryResponse & { pending?: boolean }

/** Turns an outcome into the process-entry response shape, creating child entries for a fresh analysis. */
async function replyForOutcome(
  outcome: AnalysisOutcome<EntryAnalysis>,
  userId: string,
  date: string,
  userContext?: UserContext
): Promise<ProcessEntryReply> {
  const entry = {
    id: outcome.record.id,
    fields: outcome.record.fields as unknown as Record<string, unknown>,
  }

  if (outcome.status === "failed") return { success: true, pending: true, entry, error: outcome.error }
  if (outcome.status === "unchanged") return { success: true, entry }

  const { intent, emotion, themes, insights, decomposition, isDecomposed } = outcome.analysis
  embedEntry(entry.id, userId, outcome.record.fields.Text ?? "").catch(() => {})

  const childEntries =
    isDecomposed && decomposition
      ? await createChildEntries(entry.id, userId, date, decomposition, userContext)
      : []

  const processing: ProcessingResult = {
    intent,
    emotion,
    themes,
    insights,
    tokensUsed: 0,
    decomposition,
  }

  return {
    success: true,
    entry,
    processing,
    childEntries: childEntries.length > 0 ? childEntries : undefined,
    decomposed: isDecomposed,
  }
}

/**
 * Save an entry, then analyse it
 * POST /api/process-entry
 * The text is stored before any AI runs. If the analysis fails the entry stays
 * in the backlog (processing_status "failed") and the reply carries pending: true.
 */
export async function processEntry(
  req: Request<object, object, ProcessEntryRequest & { userId?: string }>,
  res: Response<ProcessEntryReply>
) {
  const {
    text,
    type: userProvidedType,
    format: userProvidedFormat,
    autoDecompose = true,
    date: userProvidedDate,
  } = req.body
  const userId = req.body.userId || ""

  if (!text || typeof text !== "string" || text.trim().length === 0) {
    return res.status(400).json({
      success: false,
      error: "Text is required",
    })
  }

  const trimmedText = text.trim()
  const dateStr = userProvidedDate || new Date().toISOString().split("T")[0]

  try {
    const userContext = await buildUserContextFromProfile(userId)
    if (userContext) {
      console.log("[Entry] User context loaded — pipeline will be personalized")
    }

    const outcome = await saveThenAnalyse(
      trimmedText,
      () =>
        dbCreateEntry({
          userId,
          text: trimmedText,
          type: userProvidedType,
          format: userProvidedFormat,
          date: dateStr,
          entryLengthWords: countWords(trimmedText),
          metaFlag: "Web App",
          isSummary: false,
          processingStatus: "pending",
        }),
      databaseLifecycle({
        type: userProvidedType,
        format: userProvidedFormat,
        autoDecompose,
        userContext,
      })
    )

    console.log(`[Entry] Stored entry ${outcome.record.id} (${outcome.status})`)
    return res.json(await replyForOutcome(outcome, userId, dateStr, userContext))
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
 * Requires: X-Firebase-UID header (or userId in the body, as process-entry sends it)
 */
export async function reprocessEntry(
  req: Request<{ id: string }, object, { userId?: string }>,
  res: Response<ProcessEntryReply>
) {
  const firebaseUid = (req.headers["x-firebase-uid"] as string | undefined) || req.body?.userId
  if (!firebaseUid) {
    return res.status(401).json({ success: false, error: "Missing X-Firebase-UID header" })
  }

  try {
    const row = await findEntryForUser(firebaseUid, req.params.id)
    if (!row) {
      return res.status(404).json({ success: false, error: "Entry not found" })
    }

    const userContext = await buildUserContextFromProfile(firebaseUid)
    const outcome = await reanalyseEntry(
      { id: row.id, text: row.text, status: row.processingStatus, record: dbEntryToRecord(row) },
      databaseLifecycle({
        type: row.type ?? undefined,
        format: row.format ?? undefined,
        autoDecompose: true,
        userContext,
      })
    )

    console.log(`[Entry] Reprocessed entry ${row.id} (${outcome.status})`)
    return res.json(await replyForOutcome(outcome, firebaseUid, row.date, userContext))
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
