/** Plain text with every number in it set in the mono face, as Folio sets all numbers. */
export function MonoNumbers({ text }: { text: string }) {
  return (
    <>
      {text.split(/([+-]?\d+(?:[.,]\d+)*)/).map((part, i) =>
        i % 2 === 1 ? (
          <span key={i} className="font-mono tabular-nums">
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  )
}
