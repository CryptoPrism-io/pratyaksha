/**
 * Postgres storage for public pages: the public_profiles table and nothing else. It is kept apart
 * from lib/db.ts so that the public routes' storage has no path to the entries tables.
 */
import { eq } from "drizzle-orm"
import { db } from "./db"
import { publicProfiles } from "../db/drizzle-schema"
import type { PublicSnapshot } from "./publicSnapshot"
import type { PublicProfileRow, PublicProfileStore } from "../routes/publicProfile"

type Stored = typeof publicProfiles.$inferSelect

const toRow = (r: Stored): PublicProfileRow => ({
  handle: r.handle,
  userId: r.userId,
  snapshot: r.snapshot as PublicSnapshot,
  onWall: r.onWall,
  hidden: r.hidden,
})

/** Postgres reports a broken unique rule (here: someone else's handle) as 23505. */
function isUniqueViolation(error: unknown): boolean {
  const e = error as { code?: unknown; cause?: { code?: unknown } } | null
  return e?.code === "23505" || e?.cause?.code === "23505"
}

export const pgPublicProfileStore: PublicProfileStore = {
  async byHandle(handle) {
    const [row] = await db.select().from(publicProfiles).where(eq(publicProfiles.handle, handle)).limit(1)
    return row ? toRow(row) : null
  },

  async byUser(userId) {
    const [row] = await db.select().from(publicProfiles).where(eq(publicProfiles.userId, userId)).limit(1)
    return row ? toRow(row) : null
  },

  // One statement: a person's row is found by user_id, so a new handle renames the page, and the
  // primary key on handle refuses a handle that became someone else's between the check and here.
  // `hidden` is left alone, so renaming or republishing does not undo an admin's hide.
  async save(userId, snapshot) {
    try {
      await db
        .insert(publicProfiles)
        .values({ handle: snapshot.handle, userId, snapshot, onWall: snapshot.onWall })
        .onConflictDoUpdate({
          target: publicProfiles.userId,
          set: { handle: snapshot.handle, snapshot, onWall: snapshot.onWall, updatedAt: new Date() },
        })
      return "saved"
    } catch (error) {
      if (isUniqueViolation(error)) return "taken"
      throw error
    }
  },

  async remove(userId) {
    const removed = await db.delete(publicProfiles).where(eq(publicProfiles.userId, userId)).returning({ handle: publicProfiles.handle })
    return removed.length > 0
  },

  async setHidden(handle, hidden) {
    const changed = await db
      .update(publicProfiles)
      .set({ hidden, updatedAt: new Date() })
      .where(eq(publicProfiles.handle, handle))
      .returning({ handle: publicProfiles.handle })
    return changed.length > 0
  },
}
