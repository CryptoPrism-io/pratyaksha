/** Warm, plain lines about the person. Never about the app, never an exclamation. */
export function streakLine(streakDays: number, wroteToday: boolean): string {
  if (streakDays >= 2) return `You came back ${streakDays} days in a row.`
  if (wroteToday) return "You came back today."
  return "A blank page is a good place to begin."
}
