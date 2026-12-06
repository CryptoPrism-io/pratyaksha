/**
 * A share card as a drawing: paper, the art, the win in a few words, the person's own line, the wordmark and the
 * app's address. Pure: a card goes in, an SVG string comes out. It is given only a ShareCard, so it cannot carry
 * anything from an entry. The picture file is made from the same model in cardPng.ts.
 */
import { BADGES } from "./badges"
import { CARD_LINE_MAX, HANDLE_RULE, type BadgeId, type PublicTone, type ShareCard } from "./types"

export type CardFormat = "feed" | "story"

export const CARD_SIZE: Record<CardFormat, { width: number; height: number }> = {
  feed: { width: 1080, height: 1350 },
  story: { width: 1080, height: 1920 },
}

export const APP_ADDRESS = "ai-becoming.web.app"

/** The address printed on a card: the person's public page when they have one, else the app. */
export function cardAddress(handle?: string | null): string {
  return handle && HANDLE_RULE.test(handle) ? `${APP_ADDRESS}/u/${handle}` : APP_ADDRESS
}

/** The light Folio palette, written out: a picture file cannot read the page's theme. */
export const CARD_COLOURS = {
  paper: "hsl(42, 35%, 93%)",
  ink: "hsl(45, 8%, 10%)",
  muted: "hsl(48, 11%, 34%)",
  rule: "hsl(44, 24%, 76%)",
  green: "hsl(159, 71%, 24%)",
  clay: "hsl(4, 59%, 41%)",
  stone: "hsl(44, 11%, 59%)",
  ochre: "hsl(41, 79%, 26%)",
} as const

const TOKEN_COLOUR: Record<string, string> = {
  foreground: "45, 8%, 10%",
  "muted-foreground": "48, 11%, 34%",
  background: "42, 35%, 93%",
  border: "44, 24%, 76%",
  primary: "159, 71%, 24%",
  positive: "159, 71%, 24%",
  negative: "4, 59%, 41%",
  neutral: "44, 11%, 59%",
  "chart-5": "41, 79%, 26%",
}

/** A badge's drawing as markup, lifted from BadgeMark by the dialog: the inside of its svg and its viewBox. */
export interface BadgeArt {
  viewBox: string
  body: string
}

export interface CardOptions {
  /** The person's public handle, when they have a public page. */
  handle?: string | null
  format?: CardFormat
  badgeArt?: BadgeArt | null
}

export type CardFont = "serif" | "sans" | "mono"

export interface CardText {
  text: string
  x: number
  /** The baseline. */
  y: number
  size: number
  font: CardFont
  weight: 400 | 500
  fill: string
  anchor: "start" | "end"
}

/** Everything needed to draw one card, as an SVG or onto a canvas. */
export interface CardModel {
  width: number
  height: number
  /** The background, rules and art, with no words in it. */
  art: string
  texts: CardText[]
  /** The card in words, for people who cannot see it. */
  label: string
}

export const FONT_STACK: Record<CardFont, string> = {
  serif: "Newsreader, Georgia, serif",
  sans: "Inter, system-ui, sans-serif",
  mono: "'IBM Plex Mono', ui-monospace, monospace",
}

/** What a badge says on a card, in the first person: the person posts it as their own words. */
const BADGE_TITLE: Record<BadgeId, string> = {
  "first-entry": "My first page",
  "streak-7": "Seven days in a row",
  "streak-14": "Fourteen days in a row",
  "streak-30": "Thirty days in a row",
  "entries-25": "Twenty-five entries written",
  "entries-100": "A hundred entries written",
  "weeks-4": "Four weeks of writing",
  "stage-deep": "Going deeper",
  "stage-core": "Into the cocoon",
  "stage-whole": "Every question answered",
  "first-share": "Sharing a win",
  "first-invite": "A friend started writing",
}

type Stage = "caterpillar" | "cocoon" | "moth"
type BadgeFallback = { flower: number } | { stage: Stage }

/** The main art of a badge card: a flower with as many petals as the count it marks, or the stage reached. */
const BADGE_ART: Record<BadgeId, BadgeFallback> = {
  "first-entry": { flower: 1 },
  "streak-7": { flower: 7 },
  "streak-14": { flower: 14 },
  "streak-30": { flower: 30 },
  "entries-25": { flower: 25 },
  "entries-100": { flower: 34 },
  "weeks-4": { flower: 4 },
  "stage-deep": { stage: "caterpillar" },
  "stage-core": { stage: "cocoon" },
  "stage-whole": { stage: "moth" },
  "first-share": { stage: "moth" },
  "first-invite": { stage: "moth" },
}

export function cardTitle(card: ShareCard): string {
  return card.kind === "badge" ? BADGE_TITLE[card.badge] : card.title
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

function eyebrow(card: ShareCard): string {
  if (card.kind === "badge") return `Badge: ${BADGES[card.badge].name}`
  if (card.kind === "high") return "A high"
  const [, m, d] = card.week.start.split("-").map(Number)
  return MONTHS[m - 1] ? `The week of ${d} ${MONTHS[m - 1]}` : "A week"
}

const escapeXml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;")

/** The person's line as it may appear: one line of plain text, no longer than the limit. */
export function cleanLine(line: string | undefined): string {
  if (!line) return ""
  // eslint-disable-next-line no-control-regex
  const plain = line.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim()
  return [...plain].slice(0, CARD_LINE_MAX).join("")
}

/** A rough width for one character, in units of an average lower-case letter. Wrapping has no font to measure. */
function charUnits(ch: string): number {
  if (/[iljtf.,;:'!|\s]/.test(ch)) return 0.6
  if (/[MW@%]/.test(ch)) return 2
  if (/[A-Z0-9]/.test(ch)) return 1.3
  if (ch.codePointAt(0)! > 0x2e7f) return 2.1
  return 1
}

const unitsOf = (s: string) => [...s].reduce((sum, ch) => sum + charUnits(ch), 0)

/** Breaks text into lines of at most `limit` units, at spaces where it can; a word too long for a line is cut. */
export function wrapText(text: string, limit: number): string[] {
  const lines: string[] = []
  let current = ""
  const push = () => {
    if (current) lines.push(current)
    current = ""
  }
  for (const word of text.split(" ").filter(Boolean)) {
    if (unitsOf(word) > limit) {
      push()
      for (const ch of word) {
        if (unitsOf(current + ch) > limit) push()
        current += ch
      }
      continue
    }
    const joined = current ? `${current} ${word}` : word
    if (unitsOf(joined) > limit) {
      push()
      current = word
    } else {
      current = joined
    }
  }
  push()
  return lines
}

// ---- The art. The flower is Bloom.tsx's geometry; the stages are MothStages.tsx's. ----

const BLOOM = { width: 260, height: 236, cx: 130, cy: 112, turn: 137.5 }
const MAX_PETALS = 34
/** A card knows how much was written, not how it went, so every petal has the same middling length. */
const CALM_ENERGY = 0.5

const TONE_FILL: Record<PublicTone, string> = { positive: CARD_COLOURS.green, neutral: CARD_COLOURS.stone, negative: CARD_COLOURS.clay }

const round = (n: number) => Math.round(n * 100) / 100

function petalPath(index: number): string {
  const len = 40 + 30 * CALM_ENERGY + 2.2 * Math.min(index, 16)
  const wid = 11 + 5 * CALM_ENERGY
  return `M0 0 C ${wid} ${round(-len * 0.3)} ${wid} ${round(-len * 0.78)} 0 ${round(-len)} C ${-wid} ${round(-len * 0.78)} ${-wid} ${round(-len * 0.3)} 0 0 Z`
}

/** A week's flower in its own 260x236 box. With no tones every petal is the one calm green. */
export function flowerArt(petals: number, tones?: readonly PublicTone[]): string {
  const { ink, green, ochre } = CARD_COLOURS
  const count = Math.max(0, Math.min(MAX_PETALS, Math.floor(petals)))
  const coloured = tones && tones.length >= count ? tones.slice(-count) : null
  const parts = [
    `<path d="M130 232 C 126 196 134 168 130 124" fill="none" stroke="${ink}" stroke-width="1.2" stroke-linecap="round"/>`,
    `<path d="M129 196 C 108 190 98 176 96 164 C 112 166 124 178 129 196 Z" fill="${green}" fill-opacity="0.16" stroke="${ink}" stroke-width="0.9"/>`,
    `<path d="M131 176 C 150 168 160 156 162 144 C 147 147 135 158 131 176 Z" fill="${green}" fill-opacity="0.16" stroke="${ink}" stroke-width="0.9"/>`,
  ]
  if (count === 0) {
    parts.push(`<path d="M130 124 C 142 112 142 92 130 78 C 118 92 118 112 130 124 Z" fill="${green}" fill-opacity="0.2" stroke="${ink}" stroke-width="1"/>`)
    return parts.join("")
  }
  for (let i = count - 1; i >= 0; i--) {
    const tone = coloured ? coloured[i] : "positive"
    parts.push(
      `<path data-petal="${tone}" transform="translate(${BLOOM.cx} ${BLOOM.cy}) rotate(${round(i * BLOOM.turn)})" d="${petalPath(i)}" fill="${TONE_FILL[tone]}" fill-opacity="${tone === "neutral" ? 0.34 : 0.42}" stroke="${ink}" stroke-width="0.8" stroke-opacity="0.75"/>`,
    )
  }
  parts.push(`<circle cx="${BLOOM.cx}" cy="${BLOOM.cy}" r="5.5" fill="${ochre}" stroke="${ink}" stroke-width="0.8"/>`)
  return parts.join("")
}

const STAGE_BOX = { width: 48, height: 40 }

/** One stage of the moth's life in its own 48x40 box, drawn with a finer line because it is shown large. */
export function stageArt(stage: Stage): string {
  const { ink, green, ochre } = CARD_COLOURS
  const line = `stroke="${ink}" stroke-width="0.45" stroke-linecap="round" stroke-linejoin="round"`
  if (stage === "caterpillar") {
    const body = [0, 1, 2, 3, 4].map((i) => `<circle cx="${10 + i * 7}" cy="${26 - (i % 2) * 3}" r="4" fill="${green}" fill-opacity="0.3" ${line}/>`).join("")
    return `${body}<path d="M40 20 C 42 15 44 13 46 12" fill="none" ${line}/>`
  }
  if (stage === "cocoon") {
    return (
      `<path d="M8 6 L40 6 M24 6 L24 12" fill="none" ${line}/>` +
      `<path d="M24 12 C 32 16 32 30 24 36 C 16 30 16 16 24 12 Z" fill="${ochre}" fill-opacity="0.3" ${line}/>` +
      `<path d="M19 20 L29 20 M18.5 26 L29.5 26" fill="none" ${line}/>`
    )
  }
  return (
    `<path d="M24 20 C 30 6 42 6 45 14 C 42 22 32 24 24 22 Z" fill="${green}" fill-opacity="0.25" ${line}/>` +
    `<path d="M24 20 C 18 6 6 6 3 14 C 6 22 16 24 24 22 Z" fill="${green}" fill-opacity="0.25" ${line}/>` +
    `<path d="M24 22 C 30 26 34 32 31 36 C 27 34 25 28 24 24 M24 22 C 18 26 14 32 17 36 C 21 34 23 28 24 24" fill="${ochre}" fill-opacity="0.18" ${line}/>` +
    `<path d="M24 16 L24 30" fill="none" stroke="${ink}" stroke-width="0.9" stroke-linecap="round"/>`
  )
}

/** A drawing made for the page reads the theme through CSS; a picture file needs the colours themselves. */
export function fixColours(markup: string): string {
  return markup
    .replace(/hsl\(var\(--([a-z0-9-]+)\)(?:\s*\/\s*([0-9.]+%?))?\)/g, (_all, token: string, alpha?: string) => {
      const colour = TOKEN_COLOUR[token] ?? TOKEN_COLOUR.foreground
      return alpha ? `hsla(${colour}, ${alpha})` : `hsl(${colour})`
    })
    .replace(/currentColor/gi, CARD_COLOURS.ink)
}

/** A drawing with nothing in it (BadgeMark before its package lands) is left off the card. */
function hasDrawing(art: BadgeArt | null | undefined): art is BadgeArt {
  return Boolean(art && /<(path|circle|ellipse|rect|line|polyline|polygon|g|use)\b/.test(art.body))
}

interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** Places a drawing with its own box inside `into`, as large as fits, centred. */
function fit(inner: string, own: { width: number; height: number }, into: Box, most: number): string {
  const scale = Math.min(most, into.width / own.width, into.height / own.height)
  const x = into.x + (into.width - own.width * scale) / 2
  const y = into.y + (into.height - own.height * scale) / 2
  return `<g transform="translate(${round(x)} ${round(y)}) scale(${round(scale)})">${inner}</g>`
}

function mainArt(card: ShareCard, into: Box): string {
  if (card.kind === "week") return fit(flowerArt(card.week.petals, card.week.tones), BLOOM, into, 3.3)
  if (card.kind === "high") return fit(stageArt("moth"), STAGE_BOX, into, 13)
  const art = BADGE_ART[card.badge]
  return "flower" in art ? fit(flowerArt(art.flower), BLOOM, into, 3.3) : fit(stageArt(art.stage), STAGE_BOX, into, 13)
}

/** The badge's own drawing as a seal at the lower right of the art. */
function seal(art: BadgeArt, into: Box): string {
  const size = 168
  const cx = into.x + into.width - size / 2
  const cy = into.y + into.height - size / 2
  const { paper, ink } = CARD_COLOURS
  return (
    `<circle cx="${cx}" cy="${cy}" r="${size / 2}" fill="${paper}" stroke="${ink}" stroke-width="2"/>` +
    `<svg x="${cx - 56}" y="${cy - 56}" width="112" height="112" viewBox="${escapeXml(art.viewBox)}" color="${ink}">${fixColours(art.body)}</svg>`
  )
}

const MARGIN = 96
const TITLE = { size: 84, lead: 94, units: 19 }
const LINE = { size: 42, lead: 58, units: 38 }

/** Lays one card out. The words hang from the foot of the card; the art takes the room above them. */
export function buildCard(card: ShareCard, options: CardOptions = {}): CardModel {
  const format = options.format ?? "feed"
  const { width, height } = CARD_SIZE[format]
  const { paper, ink, muted, rule, green } = CARD_COLOURS
  const right = width - MARGIN
  const top = format === "story" ? 220 : MARGIN
  const footRule = height - (format === "story" ? 280 : 150)

  const title = cardTitle(card)
  const titleLines = wrapText(title, TITLE.units).slice(0, 3)
  const own = cleanLine(card.line)
  const ownLines = wrapText(own, LINE.units).slice(0, 4)

  const texts: CardText[] = [
    { text: "Becoming", x: MARGIN, y: top + 58, size: 42, font: "serif", weight: 500, fill: ink, anchor: "start" },
    { text: eyebrow(card), x: right, y: top + 56, size: 26, font: "sans", weight: 400, fill: muted, anchor: "end" },
    { text: cardAddress(options.handle), x: MARGIN, y: footRule + 62, size: 28, font: "mono", weight: 400, fill: green, anchor: "start" },
  ]

  const lastBaseline = footRule - 64
  const ownTop = lastBaseline - (ownLines.length - 1) * LINE.lead
  ownLines.forEach((text, i) => texts.push({ text, x: MARGIN, y: ownTop + i * LINE.lead, size: LINE.size, font: "serif", weight: 400, fill: muted, anchor: "start" }))
  const titleLast = ownLines.length > 0 ? ownTop - LINE.lead - 26 : lastBaseline
  const titleTop = titleLast - (titleLines.length - 1) * TITLE.lead
  titleLines.forEach((text, i) => texts.push({ text, x: MARGIN, y: titleTop + i * TITLE.lead, size: TITLE.size, font: "serif", weight: 500, fill: ink, anchor: "start" }))

  const artBox: Box = { x: MARGIN, y: top + 110, width: width - 2 * MARGIN, height: titleTop - TITLE.size - 40 - (top + 110) }
  const art =
    `<rect width="${width}" height="${height}" fill="${paper}"/>` +
    `<rect x="${MARGIN}" y="${top}" width="${width - 2 * MARGIN}" height="3" fill="${ink}"/>` +
    `<rect x="${MARGIN}" y="${footRule}" width="${width - 2 * MARGIN}" height="1.5" fill="${rule}"/>` +
    mainArt(card, artBox) +
    (card.kind === "badge" && hasDrawing(options.badgeArt) ? seal(options.badgeArt, artBox) : "")

  const label = [`A share card: ${title}.`, own && `It says: ${own}.`, `Becoming, ${cardAddress(options.handle)}.`].filter(Boolean).join(" ")
  return { width, height, art, texts, label }
}

function textMarkup(t: CardText): string {
  return `<text x="${t.x}" y="${t.y}" font-family="${FONT_STACK[t.font]}" font-size="${t.size}" font-weight="${t.weight}" fill="${t.fill}" text-anchor="${t.anchor}">${escapeXml(t.text)}</text>`
}

/** The card as one SVG. Without words it is the layer the picture file draws its text over. */
export function cardSvg(model: CardModel, { words = true }: { words?: boolean } = {}): string {
  const { width, height } = model
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"${words ? ` role="img" aria-label="${escapeXml(model.label)}"` : ""}>` +
    model.art +
    (words ? model.texts.map(textMarkup).join("") : "") +
    `</svg>`
  )
}
