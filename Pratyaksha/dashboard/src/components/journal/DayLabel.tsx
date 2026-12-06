import { Moon } from "../soul/glyphs"
import { dayParts } from "./model"

interface DayLabelProps {
  date: string
  /** Entries written that day. With it the label carries the day's moon: one entry lights a third, three fill it. */
  count?: number
  /** A few words about the day, after the date: "3 entries, mostly steady". */
  note?: string
  className?: string
}

/** "Today 3 Dec": the spoken day in sans, the calendar date in mono, after the day's moon when a count is given. */
export function DayLabel({ date, count, note, className }: DayLabelProps) {
  const { word, date: calendar } = dayParts(date)
  return (
    <span className={className}>
      {count !== undefined && <Moon lit={Math.min(1, count / 3)} size={13} className="mr-1.5 inline-block align-[-2px]" />}
      {word}
      {calendar && <span className="ml-1.5 font-mono tabular-nums">{calendar}</span>}
      {note && <span className="ml-2 font-serif text-[0.8125rem] italic">{note}</span>}
    </span>
  )
}
