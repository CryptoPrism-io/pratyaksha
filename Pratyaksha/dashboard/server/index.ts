// Express Server Entry Point for Pratyaksha API
import "dotenv/config"
import express from "express"
import cors from "cors"
import path from "path"
import { processEntry, reprocessEntry, updateEntry, deleteEntry, toggleBookmark, startEntrySweep } from "./routes/entry"
import { getWeeklySummary } from "./routes/weeklySummary"
import { getDailySummary } from "./routes/dailySummary"
import { getMonthlySummary } from "./routes/monthlySummary"
import { registerToken, updatePreferences, sendNotification, getSettings, testNotification, cronNotifications } from "./routes/notifications"
import { explainChart } from "./routes/explain"
import { chat, chatFollowups } from "./routes/chat"
import { getPublicModes } from "./config/chatModes"
import speechRouter from "./routes/speech"
import { getUserProfile, upsertUserProfile } from "./routes/userProfile"
import {
  generateCustom,
  getOnboardingImage,
  getLandingImage,
  getAchievementImage,
  generateAllOnboarding,
  listPrompts,
  previewPrompt
} from "./routes/imageGen"
import { embedAllMissing } from "./lib/embeddings"
import { cleanExpiredCache } from "./lib/cache"
import testUsersRouter from "./routes/testUsers"
import debugRouter from "./routes/debug"
import embeddingsRouter from "./routes/embeddings"
import entriesRouter from "./routes/entries"
import { mountPublicProfile } from "./routes/publicProfile"
import { pgPublicProfileStore } from "./lib/publicProfileStore"
import { readFile } from "fs/promises"
import {
  claimedFromAny,
  claimedFromBody,
  claimedFromHeader,
  claimedFromParam,
  requireAdmin,
  requireUser,
} from "./lib/auth"

const app = express()
const PORT = process.env.PORT || 3001
const isProduction = process.env.NODE_ENV === "production"

// Middleware
app.use(cors())
app.use(express.json({ limit: "10mb" }))

// Health check endpoint
app.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() })
})

// Every route that reads or writes a person's data runs requireUser first; the handler then
// takes the caller from res.locals.uid, never from the request.
const signedIn = requireUser(claimedFromHeader)
const admin = requireAdmin()

// API Routes
app.post("/api/process-entry", requireUser(claimedFromBody("userId")), processEntry)
app.post("/api/entry/:id/reprocess", requireUser(claimedFromAny(claimedFromHeader, claimedFromBody("userId"))), reprocessEntry)
app.patch("/api/entry/:id", signedIn, updateEntry)
app.delete("/api/entry/:id", signedIn, deleteEntry)
app.patch("/api/entry/:id/bookmark", signedIn, toggleBookmark)
app.get("/api/weekly-summary", signedIn, getWeeklySummary)
app.get("/api/daily-summary", signedIn, getDailySummary)
app.get("/api/monthly-summary", signedIn, getMonthlySummary)

// AI Chart Explainer route
app.post("/api/explain", explainChart)

// AI Chat route (streams via SSE when Accept: text/event-stream)
app.post("/api/chat", signedIn, chat)

// Chat mode metadata for the frontend picker (no system prompts exposed)
app.get("/api/chat/modes", (_req, res) => {
  res.json({ success: true, modes: getPublicModes() })
})

// AI-generated follow-up suggestions for the chat
app.post("/api/chat/followups", requireUser(), chatFollowups)

// Speech-to-text routes (Groq Whisper)
app.use("/api/speech", requireUser(), speechRouter)

// Notification routes
app.post("/api/notifications/register", requireUser(claimedFromBody("userId")), registerToken)
app.put("/api/notifications/preferences", requireUser(claimedFromBody("userId")), updatePreferences)
app.post("/api/notifications/send", admin, sendNotification)
app.get("/api/notifications/settings/:userId", requireUser(claimedFromParam("userId")), getSettings)
app.post("/api/notifications/test", requireUser(), testNotification)

// GET /api/notifications/preferences - redirect to proper endpoint
// This handles stray GET requests that should use /api/notifications/settings/:userId
app.get("/api/notifications/preferences", (_req, res) => {
  res.status(400).json({
    success: false,
    error: "userId is required. Use GET /api/notifications/settings/:userId instead.",
  })
})

// User Profile routes
app.get("/api/user-profile/:uid", requireUser(claimedFromParam("uid")), getUserProfile)
app.post("/api/user-profile", requireUser(claimedFromBody("firebaseUid")), upsertUserProfile)

// Image Generation routes (Gemini)
app.post("/api/image/generate", admin, generateCustom)
app.get("/api/image/onboarding/:slideId", getOnboardingImage)
app.get("/api/image/landing/:imageId", getLandingImage)
app.get("/api/image/achievement/:achievementId", getAchievementImage)
app.post("/api/image/batch/onboarding", admin, generateAllOnboarding)
app.get("/api/image/prompts", listPrompts)
app.get("/api/image/prompt/:category/:id", previewPrompt)

// Entries routes
app.use("/api/entries", signedIn, entriesRouter)

// Operator-only routes: hidden unless X-Admin-Secret matches ADMIN_SECRET
app.use("/api/test-users", admin, testUsersRouter)
app.use("/api/debug", admin, debugRouter)
app.use("/api/embeddings", admin, embeddingsRouter)

// Cron routes (called by Cloud Scheduler)
app.post("/api/cron/notifications", cronNotifications)
app.post("/api/cache/clean", admin, async (_req, res) => {
  try {
    await cleanExpiredCache()
    res.json({ success: true })
  } catch (error) {
    res.status(500).json({ success: false, error: String(error) })
  }
})

// Public pages: /api/public*, /api/public-profile and the /u/:handle link preview. Mounted before
// the static files so /u/:handle gets its preview tags instead of the bare index.html.
//
// Which index.html: where the site's files are served from somewhere else (S3 behind CloudFront), the
// copy built into this image names script files that may not exist there, so PUBLIC_INDEX_URL points
// at the live one (fetched at most once a minute). Without it, the copy next to this server is used.
let liveIndex: { html: string; at: number } | null = null
async function publicIndexHtml(): Promise<string> {
  const url = process.env.PUBLIC_INDEX_URL
  if (!url) return readFile(path.join(path.resolve(__dirname, ".."), "index.html"), "utf8")
  if (liveIndex && Date.now() - liveIndex.at < 60_000) return liveIndex.html
  const res = await fetch(url, { signal: AbortSignal.timeout(4000) })
  if (!res.ok) throw new Error(`index.html answered ${res.status}`)
  liveIndex = { html: await res.text(), at: Date.now() }
  return liveIndex.html
}

// Parked: the routes exist only when PUBLIC_PAGES=on, so nothing public is reachable until the owner ships it.
if (process.env.PUBLIC_PAGES === "on") {
  mountPublicProfile(app, {
    store: pgPublicProfileStore,
    signedIn: requireUser(),
    admin,
    indexHtml: publicIndexHtml,
    siteOrigin: () => process.env.PUBLIC_SITE_URL,
  })
}

// Serve static files in production
// __dirname is available in CommonJS modules
if (isProduction) {
  // In production, static files are in dist/ at the same level as dist/server/
  const clientPath = path.resolve(__dirname, "..")
  app.use(express.static(clientPath))

  // SPA fallback - serve index.html for non-API routes
  app.get("*", (_req, res) => {
    res.sendFile(path.join(clientPath, "index.html"))
  })
}

// Error handling middleware
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("[Server Error]", err)
  res.status(500).json({
    success: false,
    error: process.env.NODE_ENV === "production" ? "Internal server error" : err.message,
  })
})

// Start server
app.listen(PORT, () => {
  console.log(`[Server] Pratyaksha API running on port ${PORT}`)
  console.log(`[Server] Health check: http://localhost:${PORT}/health`)
  console.log(`[Server] Process entry: POST http://localhost:${PORT}/api/process-entry`)
  startEntrySweep()
})

export default app
