import { SEARCH, VEHICLE } from '../config/vehicle'
import type { Candidate, ChargeStop, Route, Station, StationFinder, StopChoice, TripParams, TripPlan } from '../types'
import { MeasuredRoute } from './geo'

export class PlanError extends Error {}

/** Luftlinie zur Säule → geschätzte Straßenstrecke */
const ROAD_FACTOR = 1.3
/** Mit so viel Akku muss eine Säule am Start noch erreichbar sein. */
const BEFORE_START_RESERVE = 3
/** Ein Stopp muss mindestens so viele km Fortschritt bringen. */
const MIN_PROGRESS_KM = 5

export function kmPerPercent(consumption: number): number {
  return VEHICLE.batteryKwh / consumption
}

/**
 * Plant alle Ladestopps. Je Etappe:
 * 1. Punkt bestimmen, an dem der Akku auf minSoc gefallen ist.
 * 2. Im Umkreis suchen. Nur Säulen zählen, die inklusive Anfahrt mit mindestens minSoc erreichbar sind.
 * 3. Ohne Treffer schrittweise Richtung Start zurückgehen. Erst danach größere Umwege, dann andere Anbieter zulassen.
 * 4. Ab der gewählten Säule mit chargeToSoc weiterrechnen, bis das Ziel erreichbar ist.
 *
 * `choices[i]` legt Säule und Ladestand für Stopp i fest. Danach wird geprüft, wo höheres Laden einen Stopp spart.
 */
export async function planTrip(
  route: Route,
  params: TripParams,
  findStations: StationFinder,
  choices: StopChoice[] = [],
): Promise<TripPlan> {
  const plan = await buildPlan(route, params, findStations, choices)
  const perPct = kmPerPercent(params.consumption)

  // Der letzte Stopp hat keinen Nachfolger, den man einsparen könnte.
  for (let i = 0; i < plan.stops.length - 1; i++) {
    const { selected, chargeToSoc } = plan.stops[i]
    const afterNext = plan.stops[i + 2]?.selected
    const toKm = afterNext ? afterNext.routeKm + afterNext.detourKm / 2 : route.distanceKm
    const needed = (afterNext ? params.minSoc : params.minArrivalSoc) + (toKm - selected.routeKm + selected.detourKm / 2) / perPct
    if (needed > VEHICLE.maxDcSoc) continue
    const target = chargeStep(needed)
    if (target <= chargeToSoc) continue
    try {
      // Nachrechnen statt schätzen: Nur anbieten, was die Zahl der Stopps wirklich senkt.
      const shorter = await buildPlan(route, params, findStations, [...choicesUpTo(plan, i), { stationId: selected.station.id, chargeToSoc: target }])
      const savedStops = plan.stops.length - shorter.stops.length
      if (savedStops > 0) plan.stops[i].skip = { chargeToSoc: target, savedStops, arrivalSoc: shorter.arrivalSoc }
    } catch (e) {
      if (!(e instanceof PlanError)) throw e
    }
  }
  return plan
}

/** Nächster 5er-Schritt, höchstens das Maximum am Schnelllader */
const chargeStep = (soc: number): number => Math.min(VEHICLE.maxDcSoc, Math.ceil(soc / 5) * 5)

/** Hält die Stopps vor `index` so fest, wie sie im Plan stehen. */
export function choicesUpTo(plan: TripPlan, index: number): StopChoice[] {
  return plan.stops.slice(0, index).map((s) => ({ stationId: s.selected.station.id, chargeToSoc: s.chargeToSoc }))
}

async function buildPlan(
  route: Route,
  params: TripParams,
  findStations: StationFinder,
  choices: StopChoice[],
): Promise<TripPlan> {
  const { startSoc, minSoc, minArrivalSoc, consumption } = params
  if (params.chargeToSoc <= minSoc) {
    throw new PlanError('„Laden bis“ muss über dem Mindest-Akkustand liegen.')
  }

  const measured = new MeasuredRoute(route)
  const perPct = kmPerPercent(consumption)
  const stops: ChargeStop[] = []
  const profile = [{ km: 0, soc: startSoc }]
  let km = 0
  let soc = startSoc

  while (km + (soc - minArrivalSoc) * perPct < measured.length) {
    if (stops.length >= SEARCH.maxStops) {
      throw new PlanError(`Mehr als ${SEARCH.maxStops} Ladestopps nötig. Teile die Strecke auf.`)
    }
    const choice = choices[stops.length]
    const stop =
      (await findStop(measured, km, soc, params, findStations, choice?.stationId)) ??
      (stops.length ? null : await findStopBeforeStart(measured, soc, params, findStations, choice?.stationId))
    const last = stops.at(-1)
    if (!stop && last) {
      // Kein weiterer Stopp erreichbar: Reicht es, am letzten Stopp höher zu laden?
      const needed = minArrivalSoc + (measured.length - last.selected.routeKm + last.selected.detourKm / 2) / perPct
      if (needed <= VEHICLE.maxDcSoc && needed > last.chargeToSoc) {
        last.chargeToSoc = chargeStep(needed)
        soc = last.chargeToSoc - last.selected.detourKm / 2 / perPct
        profile[profile.length - 1].soc = last.chargeToSoc
        continue
      }
    }
    if (!stop) {
      if (startSoc < minSoc) {
        throw new PlanError(
          `Der Akku liegt unter „Mindestens am Stopp“, und im Umkreis von ${SEARCH.beforeStartKm} km ist kein passender Schnelllader erreichbar.`,
        )
      }
      if (!last && km + (soc - minSoc) * perPct >= measured.length) {
        throw new PlanError(
          `Für ${minArrivalSoc} % am Ziel ist unterwegs keine passende Säule erreichbar. ` +
            `Ohne Ladestopp kommst du mit ${Math.floor(soc - measured.length / perPct)} % an.`,
        )
      }
      throw new PlanError(
        stops.length
          ? `Nach Stopp ${stops.length} ist keine passende Säule erreichbar. Erhöhe „Laden bis“ oder senke „Mindestens am Stopp“ oder „Mindestens am Ziel“.`
          : `Mit ${startSoc} % ist auf den ersten ${Math.round((startSoc - minSoc) * perPct)} km keine passende Säule erreichbar. Starte voller oder senke den Mindest-Akkustand.`,
      )
    }
    const chargeToSoc = choice?.chargeToSoc ?? params.chargeToSoc
    stop.chargeToSoc = chargeToSoc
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
    stop.requiredSoc = (next ? minSoc : minArrivalSoc) + distance / perPct
  })
  profile.push({ km: measured.length, soc: arrivalSoc })
  return { stops, arrivalSoc, profile }
}

const isPreferred = (station: Station, { brands }: TripParams): boolean =>
  brands.length === 0 || (station.brand !== undefined && brands.includes(station.brand))

async function findStop(
  route: MeasuredRoute,
  fromKm: number,
  soc: number,
  params: TripParams,
  findStations: StationFinder,
  pick?: string,
): Promise<ChargeStop | null> {
  const perPct = kmPerPercent(params.consumption)
  // Mit hohem Wunsch-Akkustand am Ziel kann ein Stopp nötig sein, obwohl die Reichweite bis zum Ziel genügt.
  const limitKm = Math.min(route.length, fromKm + (soc - params.minSoc) * perPct)
  let wanted: Candidate[] = []
  let detour: Candidate[] = []
  let otherOperator: Candidate[] = []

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

    const preferred = candidates.filter((c) => isPreferred(c.station, params))
    const hits = preferred.filter((c) => !params.nearOnly || c.detourKm <= SEARCH.nearDetourKm)
    const isExtraStep = wanted.length > 0
    wanted = wanted.concat(hits.filter((h) => !wanted.some((w) => w.station.id === h.station.id)))
    // Nach dem ersten Treffer genügt ein weiterer Schritt, um Alternativen anzubieten.
    if (isExtraStep || wanted.length >= 3) break
    if (!detour.length) detour = preferred
    if (!otherOperator.length) otherOperator = candidates
  }
  if (wanted.length) return toStop(wanted, undefined, pick)
  if (detour.length) return toStop(detour, 'detour', pick)
  return otherOperator.length ? toStop(otherOperator, 'operator', pick) : null
}

/** Reicht der Akku nicht bis zur ersten Säule auf der Strecke: nächster Schnelllader rund um den Start. */
async function findStopBeforeStart(
  route: MeasuredRoute,
  soc: number,
  params: TripParams,
  findStations: StationFinder,
  pick?: string,
): Promise<ChargeStop | null> {
  const perPct = kmPerPercent(params.consumption)
  const candidates: Candidate[] = []
  for (const station of await findStations(route.points[0], SEARCH.beforeStartKm)) {
    const near = route.nearest(station, 0, SEARCH.beforeStartKm)
    const oneWayKm = near.distanceKm * ROAD_FACTOR
    const arrivalSoc = soc - (near.km + oneWayKm) / perPct
    if (arrivalSoc < BEFORE_START_RESERVE) continue
    candidates.push({ station, routeKm: near.km, detourKm: oneWayKm * 2, arrivalSoc })
  }
  // Kürzester Weg zuerst, also höchster Akkustand bei der Ankunft
  candidates.sort((a, b) => b.arrivalSoc - a.arrivalSoc)
  const preferred = candidates.filter((c) => isPreferred(c.station, params))
  const best = preferred.length ? preferred : candidates
  if (!best.length) return null
  return { ...toStop(best, preferred.length ? undefined : 'operator', pick), beforeStart: true }
}

function toStop(all: Candidate[], compromise: ChargeStop['compromise'], pick?: string): ChargeStop {
  const candidates = all.slice(0, SEARCH.maxCandidates)
  const selected = candidates.find((c) => c.station.id === pick) ?? candidates[0]
  // Die Ladestände trägt buildPlan ein, wenn der Rest der Strecke bekannt ist.
  return { candidates, selected, compromise, beforeStart: false, requiredSoc: 0, chargeToSoc: 0 }
}
