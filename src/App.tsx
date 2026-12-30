import { useEffect, useMemo, useRef, useState } from 'react'
import { AboutDialog } from './components/AboutDialog'
import { BatteryProfile } from './components/BatteryProfile'
import { NearbyList } from './components/NearbyList'
import { RouteMap } from './components/RouteMap'
import { SettingsDialog } from './components/SettingsDialog'
import { StopList } from './components/StopList'
import { TripForm, type TripInput } from './components/TripForm'
import { DEFAULT_PARAMS, VEHICLE } from './config/vehicle'
import { IN_NILS, isFresh, useCarSoc } from './lib/nils'
import { googleMapsRouteUrl, MAX_WAYPOINTS } from './lib/nav'
import { findNearby, type NearbyStation } from './lib/nearby'
import { choicesUpTo, PlanError, planTrip } from './lib/planner'
import { loadBrands, loadKeys, saveBrands, saveKeys } from './lib/settings'
import { createOcmFinder } from './services/chargers'
import { currentPosition, geocode } from './services/geocoding'
import { ServiceError } from './services/http'
import { DEMO_DESTINATION, DEMO_ROUTE, DEMO_START, findDemoStations } from './services/mock'
import { createRegisterFinder, loadRegister, type Register } from './services/register'
import { fetchRoute } from './services/routing'
import type { Place, Route, StopChoice, TripParams, TripPlan } from './types'

interface Trip {
  from: string
  to: Place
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
  const [input, setInput] = useState<TripInput>(() => ({ start: '', destination: '', ...DEFAULT_PARAMS, brands: loadBrands() }))
  const [trip, setTrip] = useState<Trip | null>(null)
  const [nearby, setNearby] = useState<{ place: string; items: NearbyStation[] } | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)
  /** undefined: noch nicht geladen, null: nicht vorhanden, dann Demo */
  const [register, setRegister] = useState<Register | null>()
  const results = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // Ein Netzfehler wird erst gemeldet, wenn die Suche es erneut versucht.
    loadRegister().then(setRegister, () => {})
  }, [])

  const demo = register === null

  // Frische Werte aus dem Auto gelten so lange, bis der Akkustand von Hand geändert wird.
  const car = useCarSoc()
  const socTouched = useRef(false)
  useEffect(() => {
    if (car && isFresh(car) && !socTouched.current) setInput((v) => ({ ...v, startSoc: car.soc }))
  }, [car])
  function changeInput(next: TripInput) {
    if (next.startSoc !== input.startSoc) socTouched.current = next.startSoc !== car?.soc
    if (next.brands !== input.brands) saveBrands(next.brands)
    setInput(next)
  }

  const brandCounts = useMemo(() => {
    if (!register) return undefined
    const counts = new Map<string, number>()
    for (const { brand } of register.stations) if (brand) counts.set(brand, (counts.get(brand) ?? 0) + 1)
    return counts
  }, [register])

  const abroad = useMemo(() => (keys.ocm ? createOcmFinder(keys.ocm) : undefined), [keys.ocm])
  const finderFor = (r: Register | null) => (r ? createRegisterFinder(r.stations, abroad) : findDemoStations)

  function begin() {
    setBusy(true)
    setError('')
    setTrip(null)
    setNearby(null)
  }

  async function ensureRegister(): Promise<Register | null> {
    const loaded = register === undefined ? await loadRegister() : register
    setRegister(loaded)
    return loaded
  }

  /** Startfeld, sonst der aktuelle Standort */
  async function startPlace(demo: boolean): Promise<Place> {
    const start = input.start.trim()
    return demo ? DEMO_START : start ? geocode(start, keys.ors) : currentPosition()
  }

  const showResults = () => requestAnimationFrame(() => results.current?.scrollIntoView({ block: 'start' }))

  async function searchNearby() {
    begin()
    try {
      const loaded = await ensureRegister()
      const place = await startPlace(loaded === null)
      setNearby({
        place: place.label === 'Mein Standort' ? 'deinen Standort' : place.label,
        items: await findNearby(place, finderFor(loaded)),
      })
      showResults()
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }

  async function search() {
    begin()
    try {
      const loaded = await ensureRegister()
      const demo = loaded === null
      const { start: _start, destination, ...params } = input
      const from = await startPlace(demo)
      const to = demo ? DEMO_DESTINATION : await geocode(destination.trim(), keys.ors)
      const route = demo ? DEMO_ROUTE : await fetchRoute(from, to, keys.ors)
      const base = { from: from.label, to, route, params }
      // Die Route bleibt sichtbar, auch wenn die Ladeplanung scheitert.
      setTrip({ ...base, plan: null })
      setTrip({ ...base, plan: await planTrip(route, params, finderFor(loaded)) })
      showResults()
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }

  /** Säule oder Ladestand ändern: Stopps davor bleiben, alles danach wird neu geplant. */
  async function changeStop(stopIndex: number, choice: StopChoice) {
    if (!trip?.plan || busy) return
    setBusy(true)
    setError('')
    try {
      const plan = await planTrip(trip.route, trip.params, finderFor(register ?? null), [
        ...choicesUpTo(trip.plan, stopIndex),
        choice,
      ])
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
            <h1 className="text-3xl font-extrabold">{IN_NILS ? 'Route' : 'Ladestopp'}</h1>
            <p className="text-base text-ink-soft">{IN_NILS ? 'Ladestopps planen' : VEHICLE.name}</p>
          </div>
          <button type="button" onClick={() => setSettingsOpen(true)} className="h-12 rounded-lg border border-line px-4 text-base font-bold">
            Einstellungen
          </button>
        </header>

        {demo && (
          <p className="border-l-4 border-stop pl-3 text-base">
            <strong>Demo mit erfundenen Ladestationen.</strong> Die Strecke Köln–Hamburg ist fest. Für echte Fahrten
            lade zuerst mit „npm run stations“ das Ladesäulenregister.
          </p>
        )}

        <TripForm value={input} demo={demo} car={car} busy={busy} brandCounts={brandCounts} onChange={changeInput} onSubmit={search} onNearby={searchNearby} />

        <div aria-live="polite">
          {error && <p role="alert" className="rounded-lg border-2 border-stop bg-panel p-4">{error}</p>}
        </div>

        {nearby && (
          <div ref={results} className="scroll-mt-3">
            <NearbyList {...nearby} />
          </div>
        )}

        {trip && (
          <div ref={results} className="flex scroll-mt-3 flex-col gap-5">
            <section>
              <h2 className="text-2xl font-bold">{trip.from} nach {trip.to.label}</h2>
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
              <RouteMap route={trip.route} plan={plan ?? null} onSelect={(i, stationId) => changeStop(i, { stationId })} />
            </div>
            {plan && plan.stops.length > 0 && plan.stops.length <= MAX_WAYPOINTS && (
              <div>
                <a
                  href={googleMapsRouteUrl(plan.stops.map((s) => s.selected.station), trip.to)}
                  target="_blank"
                  rel="noreferrer"
                  className="flex h-16 items-center justify-center rounded-lg border-2 border-route text-xl font-bold"
                >
                  Ganze Route in Google Maps
                </a>
                <p className="mt-1 text-base text-ink-soft">
                  Ab deinem Standort, mit {plan.stops.length === 1 ? 'dem Ladestopp' : `${plan.stops.length === 2 ? 'beiden' : `allen ${plan.stops.length}`} Ladestopps`} als{' '}
                  {plan.stops.length === 1 ? 'Zwischenziel' : 'Zwischenzielen'}. Prüfe die Stopps kurz und tippe dort auf „Starten“.
                </p>
              </div>
            )}
            {plan && <StopList plan={plan} busy={busy} onChange={changeStop} />}
            {plan && plan.stops.length > 0 && (
              <p className="text-base text-ink-soft">
                Rechnung mit {trip.params.consumption} kWh/100 km, ohne Höhenprofil, Wind und Belegung der Säulen.
                {register && (
                  <>
                    {' '}Ladestationen:{' '}
                    <a href="https://www.bundesnetzagentur.de/ladesaeulenkarte" target="_blank" rel="noreferrer" className="underline">Bundesnetzagentur.de</a>
                    {register.date && `, Stand ${new Date(register.date).toLocaleDateString('de-DE')}`}, bearbeitet,{' '}
                    <a href="https://creativecommons.org/licenses/by/4.0/deed.de" target="_blank" rel="noreferrer" className="underline">CC BY 4.0</a>
                    {keys.ocm && ', im Ausland Open Charge Map und deren Datenlieferanten'}.
                    {keys.ors ? ' Route: © openrouteservice.org by HeiGIT.' : ' Route: OSRM, Daten © OpenStreetMap-Mitwirkende (ODbL).'}
                  </>
                )}
              </p>
            )}
          </div>
        )}

        {!IN_NILS && (
          <footer className="border-t border-line pt-4 text-base text-ink-soft">
            Privates Hobbyprojekt in der Testphase, ohne Gewähr. Prüfe Säulen vor der Fahrt.{' '}
            <button type="button" onClick={() => setAboutOpen(true)} className="min-h-12 text-route underline underline-offset-4">
              Hinweise und Datenschutz
            </button>
          </footer>
        )}
      </main>

      {aboutOpen && <AboutDialog onClose={() => setAboutOpen(false)} />}

      {settingsOpen && (
        <SettingsDialog
          keys={keys}
          onClose={() => setSettingsOpen(false)}
          onSave={(next) => {
            const stored = saveKeys(next)
            setKeys(stored ? loadKeys() : next)
            setTrip(null)
            setNearby(null)
            setError(stored ? '' : 'Der Browser speichert nichts. Die Schlüssel gelten nur bis zum Schließen der App.')
            setSettingsOpen(false)
          }}
        />
      )}
    </div>
  )
}
