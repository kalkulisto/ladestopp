import { useMemo, useRef, useState } from 'react'
import { BatteryProfile } from './components/BatteryProfile'
import { RouteMap } from './components/RouteMap'
import { SettingsDialog } from './components/SettingsDialog'
import { StopList } from './components/StopList'
import { TripForm, type TripInput } from './components/TripForm'
import { DEFAULT_PARAMS, VEHICLE } from './config/vehicle'
import { PlanError, planTrip } from './lib/planner'
import { loadKeys, saveKeys } from './lib/settings'
import { createOcmFinder } from './services/chargers'
import { currentPosition, geocode } from './services/geocoding'
import { ServiceError } from './services/http'
import { DEMO_DESTINATION, DEMO_ROUTE, DEMO_START, findDemoStations } from './services/mock'
import { fetchRoute } from './services/routing'
import type { Route, TripParams, TripPlan } from './types'

interface Trip {
  from: string
  to: string
  route: Route
  params: TripParams
  /** null, wenn die Route steht, aber keine Ladeplanung möglich ist */
  plan: TripPlan | null
}

function message(error: unknown): string {
  if (error instanceof PlanError || error instanceof ServiceError) return error.message
  console.error(error)
  return 'Unerwarteter Fehler bei der Planung. Starte die Suche erneut.'
}

const duration = (min: number) => `${Math.floor(min / 60)} h ${String(Math.round(min) % 60).padStart(2, '0')} min`

export function App() {
  const [keys, setKeys] = useState(loadKeys)
  const [input, setInput] = useState<TripInput>({ start: '', destination: '', ...DEFAULT_PARAMS })
  const [trip, setTrip] = useState<Trip | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const results = useRef<HTMLDivElement>(null)

  const demo = !keys.ocm
  const findStations = useMemo(() => (keys.ocm ? createOcmFinder(keys.ocm) : findDemoStations), [keys.ocm])

  async function search() {
    setBusy(true)
    setError('')
    setTrip(null)
    try {
      const { start, destination, ...params } = input
      const from = demo ? DEMO_START : start.trim() ? await geocode(start.trim(), keys.ors) : await currentPosition()
      const to = demo ? DEMO_DESTINATION : await geocode(destination.trim(), keys.ors)
      const route = demo ? DEMO_ROUTE : await fetchRoute(from, to, keys.ors)
      const base = { from: from.label, to: to.label, route, params }
      // Die Route bleibt sichtbar, auch wenn die Ladeplanung scheitert.
      setTrip({ ...base, plan: null })
      setTrip({ ...base, plan: await planTrip(route, params, findStations) })
      requestAnimationFrame(() => results.current?.scrollIntoView({ block: 'start' }))
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }

  /** Andere Säule wählen: Stopps davor bleiben, alles danach wird neu geplant. */
  async function selectStation(stopIndex: number, stationId: string) {
    if (!trip?.plan || busy) return
    setBusy(true)
    setError('')
    try {
      const picks = trip.plan.stops.slice(0, stopIndex).map((s) => s.selected.station.id)
      const plan = await planTrip(trip.route, trip.params, findStations, [...picks, stationId])
      setTrip({ ...trip, plan })
    } catch (e) {
      setError(`Diese Säule geht nicht: ${message(e)}`)
    } finally {
      setBusy(false)
    }
  }

  const plan = trip?.plan
  return (
    <div className="lg:grid lg:h-dvh lg:grid-cols-[27rem_1fr]">
      <main className="mx-auto flex max-w-xl flex-col gap-6 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] lg:w-full lg:overflow-y-auto">
        <header className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-extrabold">Ladestopp</h1>
            <p className="text-base text-ink-soft">{VEHICLE.name}</p>
          </div>
          <button type="button" onClick={() => setSettingsOpen(true)} className="h-12 rounded-lg border border-line px-4 text-base font-bold">
            Einstellungen
          </button>
        </header>

        {demo && (
          <p className="border-l-4 border-stop pl-3 text-base">
            <strong>Demo mit erfundenen Ladestationen.</strong> Die Strecke Köln–Hamburg ist fest. Für echte Fahrten trage
            in den Einstellungen den Schlüssel von Open Charge Map ein.
          </p>
        )}

        <TripForm value={input} demo={demo} busy={busy} onChange={setInput} onSubmit={search} />

        <div aria-live="polite">
          {error && <p role="alert" className="rounded-lg border-2 border-stop bg-panel p-4">{error}</p>}
        </div>

        {trip && (
          <div ref={results} className="flex scroll-mt-3 flex-col gap-5">
            <section>
              <h2 className="text-2xl font-bold">{trip.from} nach {trip.to}</h2>
              <p className="text-ink-soft">
                {Math.round(trip.route.distanceKm)} km, {duration(trip.route.durationMin)} reine Fahrzeit
              </p>
              {plan && (
                <p className="mt-1">
                  <strong>
                    {plan.stops.length === 0 ? 'Kein Ladestopp nötig' : plan.stops.length === 1 ? '1 Ladestopp' : `${plan.stops.length} Ladestopps`}
                  </strong>
                  , Ankunft mit {Math.floor(plan.arrivalSoc)} %
                </p>
              )}
            </section>
            {plan && <BatteryProfile plan={plan} minSoc={trip.params.minSoc} />}
            <div className="-mx-4 h-[45dvh] lg:fixed lg:inset-y-0 lg:right-0 lg:left-[27rem] lg:mx-0 lg:h-auto">
              <RouteMap route={trip.route} plan={plan ?? null} onSelect={selectStation} />
            </div>
            {plan && <StopList plan={plan} busy={busy} onSelect={selectStation} />}
            {plan && plan.stops.length > 0 && (
              <p className="text-base text-ink-soft">
                Rechnung mit {trip.params.consumption} kWh/100 km, ohne Höhenprofil, Wind und Belegung der Säulen.
                {!demo && (
                  <>
                    {' '}Stationsdaten:{' '}
                    <a href="https://openchargemap.org" target="_blank" rel="noreferrer" className="underline">Open Charge Map</a>{' '}
                    und deren Datenlieferanten, <a href="https://creativecommons.org/licenses/by/4.0/deed.de" target="_blank" rel="noreferrer" className="underline">CC BY 4.0</a>.
                    {keys.ors ? ' Route: © openrouteservice.org by HeiGIT.' : ' Route: OSRM.'}
                  </>
                )}
              </p>
            )}
          </div>
        )}
      </main>

      {settingsOpen && (
        <SettingsDialog
          keys={keys}
          onClose={() => setSettingsOpen(false)}
          onSave={(next) => {
            const stored = saveKeys(next)
            setKeys(stored ? loadKeys() : next)
            setTrip(null)
            setError(stored ? '' : 'Der Browser speichert nichts. Die Schlüssel gelten nur bis zum Schließen der App.')
            setSettingsOpen(false)
          }}
        />
      )}
    </div>
  )
}
