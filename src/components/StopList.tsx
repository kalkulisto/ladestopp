import { appleMapsUrl, googleMapsUrl, isApple } from '../lib/nav'
import type { ChargeStop, StopChoice, TripPlan } from '../types'

interface Props {
  plan: TripPlan
  busy: boolean
  onChange: (stopIndex: number, choice: StopChoice) => void
}

const num = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 0 })
const detour = (km: number) => (km < 1 ? 'kaum Umweg' : `${num(km)} km Umweg`)

export function StopList({ plan, busy, onChange }: Props) {
  return (
    <ol className="flex flex-col gap-8">
      {plan.stops.map((stop, i) => (
        <li key={i} id={`stopp-${i + 1}`}>
          <h3 className="mb-2 flex items-center gap-3 text-xl font-bold">
            <span className="grid size-9 place-items-center rounded-full bg-stop text-[#16202c]">{i + 1}</span>
            Bei Kilometer {num(stop.selected.routeKm)}
          </h3>
          {stop.compromise === 'detour' && (
            <p className="mb-2 border-l-4 border-stop pl-3">
              Autobahnnah ist hier nichts Passendes erreichbar. Diese Säule bedeutet etwa {num(stop.selected.detourKm)} km Umweg.
            </p>
          )}
          {stop.compromise === 'operator' && (
            <p className="mb-2 border-l-4 border-stop pl-3">
              Hier ist keiner deiner bevorzugten Anbieter erreichbar. Vorschlag mit anderem Anbieter:
            </p>
          )}
          <Selected stop={stop} busy={busy} onChange={(choice) => onChange(i, choice)} />
          {stop.candidates.length > 1 && (
            <details className="mt-1">
              <summary className="flex min-h-12 cursor-pointer items-center text-route underline underline-offset-4">
                {stop.candidates.length === 2 ? '1 Alternative' : `${stop.candidates.length - 1} Alternativen`}
              </summary>
              <ul className="divide-y divide-line border-y border-line">
                {stop.candidates
                  .filter((c) => c !== stop.selected)
                  .map((c) => (
                    <li key={c.station.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="font-bold">{c.station.operator}, {num(c.station.powerKw)} kW</p>
                        <p className="text-base text-ink-soft">
                          Kilometer {num(c.routeKm)}, Ankunft {Math.floor(c.arrivalSoc)} %, {detour(c.detourKm)}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onChange(i, { stationId: c.station.id })}
                        aria-label={`${c.station.name} für Stopp ${i + 1} wählen`}
                        className="h-12 shrink-0 rounded-lg border border-line px-4 font-bold disabled:opacity-60"
                      >
                        Wählen
                      </button>
                    </li>
                  ))}
              </ul>
            </details>
          )}
        </li>
      ))}
    </ol>
  )
}

interface SelectedProps {
  stop: ChargeStop
  busy: boolean
  onChange: (choice: StopChoice) => void
}

function Selected({ stop, busy, onChange }: SelectedProps) {
  const { selected: candidate, requiredSoc, chargeToSoc, skip } = stop
  const { station } = candidate
  const apple = isApple()
  const facts = [
    ['Ankunft', `${Math.floor(candidate.arrivalSoc)} %`],
    ['Leistung', `${num(station.powerKw)} kW`],
    ['CCS-Stecker', station.connectors ? String(station.connectors) : 'unbekannt'],
  ]
  return (
    <div className="rounded-lg bg-panel p-4">
      <p className="text-xl font-bold">{station.operator}</p>
      <p>{station.name}</p>
      {station.address && <p className="text-base text-ink-soft">{station.address}</p>}
      <dl className="my-3 grid grid-cols-3 gap-2">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-base text-ink-soft">{label}</dt>
            <dd className="font-bold">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-base text-ink-soft">{candidate.detourKm < 1 ? 'Liegt praktisch an der Route.' : `Etwa ${num(candidate.detourKm)} km Umweg.`}</p>
      <p className="mt-2">Für die Weiterfahrt mindestens bis <strong>{Math.ceil(requiredSoc)} %</strong> laden. Geplant sind {chargeToSoc} %.</p>
      {skip && (
        <div className="mt-3 border-l-4 border-stop pl-3">
          <p>
            Lade hier bis <strong>{skip.chargeToSoc} %</strong>, dann{' '}
            {skip.savedStops === 1 ? 'entfällt ein späterer Stopp' : `entfallen ${skip.savedStops} spätere Stopps`}. Ankunft am Ziel
            mit {Math.floor(skip.arrivalSoc)} %.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => onChange({ stationId: station.id, chargeToSoc: skip.chargeToSoc })}
            className="mt-2 h-12 rounded-lg border border-line px-4 font-bold disabled:opacity-60"
          >
            Bis {skip.chargeToSoc} % planen
          </button>
        </div>
      )}
      {station.note && <p className="mt-2 text-base">{station.note}</p>}
      <a
        href={apple ? appleMapsUrl(station) : googleMapsUrl(station)}
        target="_blank"
        rel="noreferrer"
        className="mt-4 flex h-16 items-center justify-center rounded-lg bg-sign text-xl font-bold text-white"
      >
        In Navi öffnen
      </a>
      {apple && (
        <a href={googleMapsUrl(station)} target="_blank" rel="noreferrer" className="mt-1 flex min-h-12 items-center justify-center text-route underline underline-offset-4">
          Stattdessen Google Maps
        </a>
      )}
    </div>
  )
}
