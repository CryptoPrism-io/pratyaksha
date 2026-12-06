/**
 * A share card as a picture file. The art is drawn from the SVG; the words are drawn on the canvas after the
 * app's fonts have loaded, because an SVG used as an image cannot see fonts the page loaded from the web.
 */
import { cardSvg, FONT_STACK, type CardModel, type CardText } from "./cardSvg"

export const CARD_FILE_NAME = "becoming-win.png"

const fontOf = (t: CardText) => `${t.weight} ${t.size}px ${FONT_STACK[t.font]}`

/** A font that will not load (offline, blocked) must not hold the card back: the fallback face is used. */
const FONT_WAIT_MS = 3000

async function fontsReady(texts: readonly CardText[]): Promise<void> {
  if (!document.fonts) return
  const loads = Promise.all(texts.map((t) => document.fonts.load(fontOf(t), t.text).catch(() => [])))
  await Promise.race([loads, new Promise((resolve) => setTimeout(resolve, FONT_WAIT_MS))])
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error("The card's art could not be drawn."))
    img.src = src
  })
}

export async function cardPng(model: CardModel): Promise<Blob> {
  const canvas = document.createElement("canvas")
  canvas.width = model.width
  canvas.height = model.height
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("This browser cannot draw the card.")

  const art = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cardSvg(model, { words: false }))}`
  const [img] = await Promise.all([loadImage(art), fontsReady(model.texts)])
  ctx.drawImage(img, 0, 0, model.width, model.height)

  ctx.textBaseline = "alphabetic"
  for (const t of model.texts) {
    ctx.font = fontOf(t)
    ctx.fillStyle = t.fill
    ctx.textAlign = t.anchor
    // The wrap is an estimate; the width limit keeps an unusually wide line inside the margins.
    ctx.fillText(t.text, t.x, t.y, model.width - 2 * 96)
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The card could not be saved as a picture."))), "image/png")
  })
}

export const cardFile = (blob: Blob) => new File([blob], CARD_FILE_NAME, { type: "image/png" })

/** Whether this browser can hand a picture file to the system share sheet. */
export function canShareFiles(): boolean {
  try {
    return typeof navigator.share === "function" && typeof navigator.canShare === "function" && navigator.canShare({ files: [cardFile(new Blob([], { type: "image/png" }))] })
  } catch {
    return false
  }
}

export type SendResult = "sent" | "cancelled"

/** Opens the system share sheet with the picture. Closing the sheet without choosing is not an error. */
export async function shareCard(blob: Blob): Promise<SendResult> {
  try {
    await navigator.share({ files: [cardFile(blob)], title: "Becoming" })
    return "sent"
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return "cancelled"
    throw error
  }
}

export function saveCard(blob: Blob): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = CARD_FILE_NAME
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
