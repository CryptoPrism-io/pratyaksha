/**
 * Where the journey record lives: on this device, per account (or "demo" signed out). A simulated
 * journey, used only to walk the flow in preview, sits beside it and takes over while it is on.
 */
import { useSyncExternalStore } from "react"
import { EMPTY_JOURNEY, type JourneyRecord } from "./engine"

const realKey = (owner: string) => `becoming.journey.v1:${owner}`
export const SIM_KEY = "becoming.journey.sim.v1"

/** A simulated journey: a pretend clock and karma total, plus its own record. */
export interface Simulation {
  /** Days since the simulated journey began (day 1 is the first). */
  day: number
  earned: number
  startedAt: string
  record: JourneyRecord
}

const listeners = new Set<() => void>()
const cache = new Map<string, string | null>()

function read(key: string): string | null {
  if (!cache.has(key)) {
    try {
      cache.set(key, localStorage.getItem(key))
    } catch {
      cache.set(key, null)
    }
  }
  return cache.get(key) ?? null
}

function write(key: string, value: unknown) {
  const raw = value === null ? null : JSON.stringify(value)
  cache.set(key, raw)
  try {
    if (raw === null) localStorage.removeItem(key)
    else localStorage.setItem(key, raw)
  } catch {
    // Storage blocked: the journey still holds for this visit.
  }
  listeners.forEach((l) => l())
}

function parse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback
  try {
    return { ...fallback, ...JSON.parse(raw) } as T
  } catch {
    return fallback
  }
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useStoredJourney(owner: string): JourneyRecord {
  const raw = useSyncExternalStore(subscribe, () => read(realKey(owner)))
  return parse(raw, EMPTY_JOURNEY)
}

/** The record as stored right now, for updates that must not start from a stale render. */
export function currentJourney(owner: string): JourneyRecord {
  return parse(read(realKey(owner)), EMPTY_JOURNEY)
}

export function currentSimulation(): Simulation | null {
  const raw = read(SIM_KEY)
  return raw ? parse<Simulation | null>(raw, null) : null
}

export function saveJourney(owner: string, record: JourneyRecord) {
  write(realKey(owner), record)
}

export function useSimulation(): Simulation | null {
  const raw = useSyncExternalStore(subscribe, () => read(SIM_KEY))
  return raw ? parse<Simulation | null>(raw, null) : null
}

export function saveSimulation(sim: Simulation | null) {
  write(SIM_KEY, sim)
}
