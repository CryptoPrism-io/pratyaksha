import { dayParts } from "./model"

/** "Today 3 Dec": the spoken day in sans, the calendar date in mono. */
export function DayLabel({ date, className }: { date: string; className?: string }) {
  const { word, date: calendar } = dayParts(date)
  return (
    <span className={className}>
      {word}
      {calendar && <span className="ml-1.5 font-mono tabular-nums">{calendar}</span>}
    </span>
  )
}
