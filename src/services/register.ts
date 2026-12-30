import { PREFERRED_OPERATORS, SEARCH } from '../config/vehicle'
import { haversineKm } from '../lib/geo'
import type { LatLng, Station, StationFinder } from '../types'
import { ServiceError } from './http'

/** [Breite, Länge, Anzeigename, [Standort, Adresse], kW, CCS-Anschlüsse, Betreiber], siehe scripts/register.mjs */
export type SiteRow = [number, number, string, [string, string], number, number, string]

export interface Register {
  date: string
  stations: Station[]
}

export function siteToStation([lat, lng, display, [place, address], powerKw, connectors, legalName]: SiteRow): Station {
  const match = PREFERRED_OPERATORS.find((o) => o.pattern.test(`${display} ${legalName}`))
  return {
    id: `${lat},${lng},${legalName}`,
    lat,
    lng,
    operator: match?.label ?? display,
    name: place || address,
    address: place ? address : '',
    powerKw,
    connectors,
    preferred: Boolean(match),
    note: match?.label === 'Tesla' ? 'Vorher in der Tesla-App prüfen, ob der Standort für andere Marken offen ist.' : undefined,
  }
}

/** Nils hat keine eigene Kopie und holt die Daten von der Ladestopp-Seite. */
const STATIONS_URL = import.meta.env.MODE === 'nils' ? 'https://kalkulisto.github.io/ladestopp/stations.json' : './stations.json'

/** null, wenn die Datei fehlt (lokale Entwicklung ohne `npm run stations`). Dann läuft die Demo. */
export async function loadRegister(): Promise<Register | null> {
  let res: Response
  try {
    res = await fetch(STATIONS_URL)
  } catch {
    throw new ServiceError('Die Ladestationen konnten nicht geladen werden. Prüfe die Internetverbindung und versuche es erneut.')
  }
  if (res.status !== 404 && !res.ok) throw new ServiceError(`Die Ladestationen konnten nicht geladen werden (${res.status}).`)
  // Der lokale Entwicklungsserver liefert für fehlende Dateien HTML statt 404.
  if (!res.ok || !res.headers.get('content-type')?.includes('json')) return null
  const data = (await res.json()) as { date: string; sites: SiteRow[] }
  return { date: data.date, stations: data.sites.map(siteToStation) }
}

/** Ab dieser Entfernung zur nächsten deutschen Säule gilt ein Punkt als Ausland. */
const ABROAD_KM = 25

/** Sucht im Register. Im Ausland übernimmt `abroad`, falls vorhanden. */
export function createRegisterFinder(stations: Station[], abroad?: StationFinder): StationFinder {
  return async (center: LatLng, radiusKm = SEARCH.radiusKm) => {
    let nearest = Infinity
    const hits = stations.filter((s) => {
      const d = haversineKm(center, s)
      nearest = Math.min(nearest, d)
      return d <= radiusKm
    })
    return abroad && nearest > ABROAD_KM ? abroad(center, radiusKm) : hits
  }
}
