import { SEARCH } from '../config/vehicle'
import type { NearbyStation } from '../lib/nearby'
import { NavLink } from './NavLink'

const km = (n: number) => n.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

export function NearbyList({ place, items }: { place: string; items: NearbyStation[] }) {
  return (
    <section>
      <h2 className="text-2xl font-bold">Schnelllader in der Nähe</h2>
      <p className="mb-4 text-ink-soft">Um {place}, CCS ab 100 kW, Entfernung als Luftlinie</p>
      {items.length === 0 && <p>Im Umkreis von {SEARCH.nearbyKm} km ist kein passender Schnelllader bekannt.</p>}
      <ol className="flex flex-col gap-4">
        {items.map(({ station, distanceKm }) => (
          <li key={station.id} className="rounded-lg bg-panel p-4">
            <p className="flex items-baseline justify-between gap-3">
              <strong className="text-xl">{station.operator}</strong>
              <span className="shrink-0 font-bold">{km(distanceKm)} km</span>
            </p>
            <p>{station.name}</p>
            {station.address && <p className="text-base text-ink-soft">{station.address}</p>}
            <p className="mt-2 text-base text-ink-soft">
              {Math.round(station.powerKw)} kW
              {station.connectors ? `, ${station.connectors} CCS-Stecker` : ''}
            </p>
            {station.note && <p className="mt-2 text-base">{station.note}</p>}
            <NavLink station={station} />
          </li>
        ))}
      </ol>
    </section>
  )
}
