/**
 * What an empty writing page says to the person before they write: one opening question, a few
 * lines that take the pressure off, what is true about who reads the entry, and a caption for the
 * flower. Pure functions; the layout is WriteInvitation.tsx.
 */

export interface WelcomeMoment {
  now: Date
  /** They have already saved an entry today. */
  wroteToday: boolean
  /** They have at least one entry in the journal. */
  hasEntries: boolean
}

/** The one question at the top of an empty page. A chosen prompt replaces it. */
export function openingLine({ now, wroteToday, hasEntries }: WelcomeMoment): string {
  if (!hasEntries) return "Where would you like to begin?"
  if (wroteToday) return "Anything else still with you?"
  const h = now.getHours()
  // The same hours as the greeting: before five it is still last night.
  if (h < 5) return "What is still with you tonight?"
  if (h < 12) return "What are you carrying into today?"
  if (h < 18) return "How is today sitting with you?"
  return "What stayed with you today?"
}

/** Short lines that say there is nothing to get right here. */
export function safetyLines(hasEntries: boolean): string[] {
  return hasEntries
    ? ["There is no right way to do this.", "Start anywhere.", "A few words are enough."]
    : ["This is your first page.", "There is no right way to fill it.", "A few words are enough."]
}

/**
 * Who can read what is written here. Entries are stored under the signed-in account and the server
 * only returns them to that account; a language model reads each entry to write the reflection.
 * Signed out, the page shows a demo journal and Save asks for an account.
 */
export function privacyLine(signedIn: boolean): string {
  return signedIn
    ? "Your journal is private to your account. An AI reads each entry to reflect it back to you."
    : "This is a demo journal. Saving asks you to sign in."
}

/** Where the streak stands, as the page has always said it. */
export function streakStatus(streak: number, loggedToday: boolean, hasEntries: boolean): string {
  if (!hasEntries) return "Your first entry starts here."
  if (loggedToday) return streak > 1 ? `Day ${streak} of your streak. You've written today.` : "You've written today."
  return streak > 0 ? `${streak} day streak. Write today to make it ${streak + 1}.` : "Write today to start a streak."
}

/** The words beside the faint flower: what it is drawn from and what the dashed outline means. */
export function flowerCaption(petalsThisWeek: number, hasEntries: boolean): string {
  if (!hasEntries) return "A closed bud. It opens with your first entry."
  if (petalsThisWeek === 0) return "This week's flower is still a bud. The dashed outline is where your next entry opens."
  const drawn = petalsThisWeek === 1 ? "1 petal, for the entry you wrote" : `${petalsThisWeek} petals, one for each entry`
  return `This week's flower: ${drawn}. The dashed outline is where the next one opens.`
}
