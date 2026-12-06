/**
 * Link previews for a public page: the preview picture (an SVG of the garden) and the tags added
 * to index.html. Both are drawn only from a stored snapshot, with no dependencies, and every value
 * that reaches markup is escaped even though the snapshot's strings are already allow-listed.
 */
import { describeSnapshot, sinceWords, type PublicSnapshot, type PublicWeek, type Tone } from "./publicSnapshot"

export function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;")
}

// The Folio light palette (src/index.css), as plain colours: a preview image cannot read CSS variables.
const PAPER = "#F3F0E7"
const INK = "#1C1B17"
const MUTED = "#605C4D"
const RULE = "#DCD6C6"
const GREEN = "#12694A"
const OCHRE = "#77560E"
const TONE_FILL: Record<Tone, string> = { positive: GREEN, neutral: "#A29C8B", negative: "#A6332B" }

/** The golden angle, as in the app's flower: each petal turns this far from the last. */
const TURN = 137.5

/** One week's flower in the app's 260x236 drawing space: a bud with no petals, else one petal per entry. */
function flower(week: PublicWeek): string {
  const stem =
    `<path d="M130 232 C 126 196 134 168 130 124" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>` +
    `<path d="M129 196 C 108 190 98 176 96 164 C 112 166 124 178 129 196 Z" fill="${GREEN}" fill-opacity="0.16" stroke="${INK}" stroke-width="1.2"/>` +
    `<path d="M131 176 C 150 168 160 156 162 144 C 147 147 135 158 131 176 Z" fill="${GREEN}" fill-opacity="0.16" stroke="${INK}" stroke-width="1.2"/>`
  if (week.petals === 0) {
    return `${stem}<path d="M130 124 C 142 112 142 92 130 78 C 118 92 118 112 130 124 Z" fill="${GREEN}" fill-opacity="0.2" stroke="${INK}" stroke-width="1.3"/>`
  }
  let petals = ""
  for (let i = week.petals - 1; i >= 0; i--) {
    const len = 55 + 2.2 * Math.min(i, 16)
    const wid = 13.5
    const tone = week.tones?.[i]
    const fill = tone ? TONE_FILL[tone] : GREEN
    const turn = ((i * TURN) % 360).toFixed(1)
    petals +=
      `<path transform="translate(130 112) rotate(${turn})" d="M0 0 C ${wid} ${(-len * 0.3).toFixed(1)} ${wid} ${(-len * 0.78).toFixed(1)} 0 ${(-len).toFixed(1)} ` +
      `C ${-wid} ${(-len * 0.78).toFixed(1)} ${-wid} ${(-len * 0.3).toFixed(1)} 0 0 Z" fill="${fill}" fill-opacity="0.42" stroke="${INK}" stroke-width="1.1" stroke-opacity="0.75"/>`
  }
  return `${stem}${petals}<circle cx="130" cy="112" r="5.5" fill="${OCHRE}" stroke="${INK}" stroke-width="1.1"/>`
}

/** The 1200x630 preview picture: the handle, the garden of weeks, and where the page lives. */
export function cardSvg(s: PublicSnapshot): string {
  const handle = escapeHtml(s.handle)
  const weeks = s.weeks && s.weeks.length > 0 ? s.weeks : [{ start: "", petals: 0 }]
  // Up to six flowers to a row, sized to fill the band between the handle and the foot (y 215 to 505).
  const perRow = Math.min(6, weeks.length)
  const rows = Math.ceil(weeks.length / perRow)
  const cell = Math.min(1040 / perRow, ((290 / rows) * 260) / 236)
  const scale = cell / 260
  const left = (1200 - cell * perRow) / 2
  const top = 215 + (290 - rows * 236 * scale) / 2
  const garden = weeks
    .map((w, i) => {
      const x = left + (i % perRow) * cell
      const y = top + Math.floor(i / perRow) * 236 * scale
      return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${scale.toFixed(4)})">${flower(w)}</g>`
    })
    .join("")
  const foot = escapeHtml(s.since ? `Writing since ${sinceWords(s.since)}` : "A journey on Becoming")
  const title = escapeHtml(`${s.handle} on Becoming`)
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630" role="img" aria-label="${title}">` +
    `<title>${title}</title>` +
    `<rect width="1200" height="630" fill="${PAPER}"/>` +
    `<rect x="80" y="64" width="1040" height="3" fill="${INK}"/>` +
    `<text x="80" y="150" font-family="Georgia, 'Times New Roman', serif" font-size="68" fill="${INK}">${handle}</text>` +
    `<text x="80" y="196" font-family="Helvetica, Arial, sans-serif" font-size="26" fill="${MUTED}">on Becoming</text>` +
    garden +
    `<rect x="80" y="520" width="1040" height="1" fill="${RULE}"/>` +
    `<text x="80" y="568" font-family="Georgia, 'Times New Roman', serif" font-size="30" fill="${INK}">${foot}</text>` +
    `<text x="1120" y="568" text-anchor="end" font-family="Helvetica, Arial, sans-serif" font-size="24" fill="${MUTED}">One flower for each week</text>` +
    `</svg>`
  )
}

/** The page's own tags that the preview replaces, so a crawler never sees two titles. */
const OWN_TAGS = [
  /<title>[\s\S]*?<\/title>\s*/gi,
  /<meta\s+name=["'](?:title|description|robots)["'][^>]*>\s*/gi,
  /<meta\s+(?:property|name)=["'](?:og|twitter):[^"']*["'][^>]*>\s*/gi,
]

/**
 * index.html with Open Graph and Twitter tags for one public page. `origin` is the site's own
 * address (https://host, no trailing slash); the picture must be an absolute URL for crawlers.
 * Pages are link-only unless the person chose the wall, so search engines are asked not to list them.
 */
export function previewHtml(indexHtml: string, s: PublicSnapshot, origin: string): string {
  const title = escapeHtml(`${s.handle} on Becoming`)
  const description = escapeHtml(describeSnapshot(s))
  const page = escapeHtml(`${origin}/u/${encodeURIComponent(s.handle)}`)
  const image = escapeHtml(`${origin}/api/public/${encodeURIComponent(s.handle)}/card.svg`)
  const tags = [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    `<meta name="robots" content="noindex" />`,
    `<meta property="og:type" content="profile" />`,
    `<meta property="og:site_name" content="Becoming" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:url" content="${page}" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta property="og:image:type" content="image/svg+xml" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${title}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${description}" />`,
    `<meta name="twitter:image" content="${image}" />`,
  ].join("\n    ")
  let html = indexHtml
  for (const tag of OWN_TAGS) html = html.replace(tag, "")
  // A function, not a string: "$&" and friends in a replacement string would be read as patterns.
  return /<\/head>/i.test(html) ? html.replace(/<\/head>/i, () => `    ${tags}\n  </head>`) : html
}
