import { useEffect, useState } from 'react'

export const IN_NILS = import.meta.env.MODE === 'nils'

/** Ladestand aus dem Auto, von der Nils-App per postMessage geliefert */
export interface CarSoc {
  soc: number
  /** Zeitpunkt des Lesens in ms */
  at: number
  live: boolean
}

/** Älter gilt der Wert nicht mehr als aktuell: Seitdem kann gefahren oder geladen worden sein. */
const FRESH_MS = 30 * 60_000

export const isFresh = (car: CarSoc, now = Date.now()): boolean => car.live || now - car.at < FRESH_MS

export function parseCarSoc(data: unknown): CarSoc | null {
  if (typeof data !== 'object' || data === null) return null
  const { type, soc, at, live } = data as Record<string, unknown>
  if (type !== 'nils-soc' || typeof soc !== 'number' || typeof at !== 'number') return null
  if (!(soc >= 0 && soc <= 100) || !(at > 0)) return null
  return { soc: Math.floor(soc), at, live: live === true }
}

/** Meldet sich bei Nils an und hält den letzten Ladestand vor. Außerhalb von Nils immer null. */
export function useCarSoc(): CarSoc | null {
  const [car, setCar] = useState<CarSoc | null>(null)
  useEffect(() => {
    if (!IN_NILS || window.parent === window) return
    const onMessage = (e: MessageEvent) => {
      if (e.source !== window.parent || e.origin !== location.origin) return
      const next = parseCarSoc(e.data)
      if (next) setCar(next)
    }
    window.addEventListener('message', onMessage)
    window.parent.postMessage({ type: 'nils-route-ready' }, location.origin)
    return () => window.removeEventListener('message', onMessage)
  }, [])
  return car
}

export function readAt(at: number, now = new Date()): string {
  const d = new Date(at)
  const time = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
  return d.toDateString() === now.toDateString()
    ? `heute ${time}`
    : `${d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })} ${time}`
}
