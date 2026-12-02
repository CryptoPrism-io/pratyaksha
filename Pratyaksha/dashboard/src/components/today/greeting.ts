/** The hello that opens Today and an empty writing page. */
export function greeting(now: Date): string {
  const h = now.getHours()
  return h < 5 ? "Good evening" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"
}
