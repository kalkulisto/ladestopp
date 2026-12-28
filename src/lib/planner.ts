import { SEARCH, VEHICLE } from '../config/vehicle'
import type { Candidate, ChargeStop, Route, StationFinder, TripParams, TripPlan } from '../types'
import { MeasuredRoute } from './geo'

export class PlanError extends Error {}

/** Luftlinie zur Säule → geschätzte Straßenstrecke */
const ROAD_FACTOR = 1.3
/** Ein Stopp muss mindestens so viele km Fortschritt bringen. */
const MIN_PROGRESS_KM = 5

export function kmPerPercent(consumption: number): number {
  return VEHICLE.batteryKwh / consumption
}

/**
 * Plant alle Ladestopps. Je Etappe:
 * 1. Punkt bestimmen, an dem der Akku auf minSoc gefallen ist.
 * 2. Im Umkreis suchen. Nur Säulen zählen, die inklusive Anfahrt mit mindestens minSoc erreichbar sind.
 * 3. Ohne Treffer schrittweise Richtung Start zurückgehen.
 * 4. Ab der gewählten Säule mit chargeToSoc weiterrechnen, bis das Ziel erreichbar ist.
 *
 * `picks[i]` überschreibt die automatische Wahl für Stopp i.
 */
export async function planTrip(
  route: Route,
  params: TripParams,
  findStations: StationFinder,
  picks: string[] = [],
): Promise<TripPlan> {
  const { startSoc, minSoc, chargeToSoc, consumption } = params
  if (startSoc < minSoc) {
    throw new PlanError('Der aktuelle Akkustand liegt unter dem Mindest-Akkustand. Lade zuerst am Start.')
  }
  if (chargeToSoc <= minSoc) {
    throw new PlanError('„Laden bis“ muss über dem Mindest-Akkustand liegen.')
  }

  const measured = new MeasuredRoute(route)
  const perPct = kmPerPercent(consumption)
  const stops: ChargeStop[] = []
  const profile = [{ km: 0, soc: startSoc }]
  let km = 0
  let soc = startSoc

  while (km + (soc - minSoc) * perPct < measured.length) {
    if (stops.length >= SEARCH.maxStops) {
      throw new PlanError(`Mehr als ${SEARCH.maxStops} Ladestopps nötig. Teile die Strecke auf.`)
    }
    const stop = await findStop(measured, km, soc, params, findStations, picks[stops.length])
    if (!stop) {
      throw new PlanError(
        stops.length
          ? `Nach Stopp ${stops.length} ist keine passende Säule erreichbar. Erhöhe „Laden bis“ oder senke den Mindest-Akkustand.`
          : `Mit ${startSoc} % ist auf den ersten ${Math.round((startSoc - minSoc) * perPct)} km keine passende Säule erreichbar. Starte voller oder senke den Mindest-Akkustand.`,
      )
    }
    stops.push(stop)
    const { selected } = stop
    km = selected.routeKm
    // Der Rückweg zur Route geht von der frischen Ladung ab.
    soc = chargeToSoc - selected.detourKm / 2 / perPct
    profile.push({ km, soc: selected.arrivalSoc }, { km, soc: chargeToSoc })
  }

  const arrivalSoc = soc - (measured.length - km) / perPct
  stops.forEach((stop, i) => {
    const next = stops[i + 1]?.selected
    const toKm = next ? next.routeKm + next.detourKm / 2 : measured.length
    const distance = toKm - stop.selected.routeKm + stop.selected.detourKm / 2
    stop.requiredSoc = minSoc + distance / perPct
  })
  profile.push({ km: measured.length, soc: arrivalSoc })
  return { stops, arrivalSoc, profile }
}

async function findStop(
  route: MeasuredRoute,
  fromKm: number,
  soc: number,
  params: TripParams,
  findStations: StationFinder,
  pick?: string,
): Promise<ChargeStop | null> {
  const perPct = kmPerPercent(params.consumption)
  const limitKm = fromKm + (soc - params.minSoc) * perPct
  let preferred: Candidate[] = []
  let fallback: Candidate[] = []

  for (let step = 0; step < SEARCH.maxSteps; step++) {
    const centerKm = limitKm - step * SEARCH.stepBackKm
    if (centerKm < fromKm + MIN_PROGRESS_KM) break

    const candidates: Candidate[] = []
    for (const station of await findStations(route.pointAt(centerKm))) {
      const near = route.nearest(station, centerKm - 15, centerKm + 15)
      const oneWayKm = near.distanceKm * ROAD_FACTOR
      const arrivalSoc = soc - (near.km - fromKm + oneWayKm) / perPct
      if (arrivalSoc < params.minSoc || near.km < fromKm + MIN_PROGRESS_KM) continue
      candidates.push({ station, routeKm: near.km, detourKm: oneWayKm * 2, arrivalSoc })
    }
    // Kleinster Umweg zuerst. Bei praktisch gleichem Umweg gewinnt die weiter entfernte Säule.
    candidates.sort(
      (a, b) => Math.round(a.detourKm) - Math.round(b.detourKm) || b.routeKm - a.routeKm,
    )

    const hits = candidates.filter((c) => c.station.preferred)
    const isExtraStep = preferred.length > 0
    preferred = preferred.concat(hits.filter((h) => !preferred.some((p) => p.station.id === h.station.id)))
    // Nach dem ersten Treffer genügt ein weiterer Schritt, um Alternativen anzubieten.
    if (isExtraStep || preferred.length >= 3) break
    if (!fallback.length) fallback = candidates
  }
  if (preferred.length) return toStop(preferred, false, pick)
  return fallback.length ? toStop(fallback, true, pick) : null
}

function toStop(all: Candidate[], fallback: boolean, pick?: string): ChargeStop {
  const candidates = all.slice(0, SEARCH.maxCandidates)
  const selected = candidates.find((c) => c.station.id === pick) ?? candidates[0]
  // requiredSoc steht erst fest, wenn der nächste Stopp bekannt ist.
  return { candidates, selected, fallback, requiredSoc: 0 }
}
