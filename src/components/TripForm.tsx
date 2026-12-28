import { VEHICLE } from '../config/vehicle'
import { readAt, type CarSoc } from '../lib/nils'
import type { TripParams } from '../types'
import { Stepper } from './Stepper'

export interface TripInput extends TripParams {
  start: string
  destination: string
}

/** Leeres Startfeld bedeutet: aktueller Standort. */
interface Props {
  value: TripInput
  demo: boolean
  /** Ladestand aus dem Auto, nur in der Nils-App */
  car: CarSoc | null
  busy: boolean
  onChange: (value: TripInput) => void
  onSubmit: () => void
}

const field =
  'h-14 w-full rounded-lg border border-line bg-panel px-4 text-lg placeholder:text-ink-soft read-only:text-ink-soft'

export function TripForm({ value, demo, car, busy, onChange, onSubmit }: Props) {
  const set = (patch: Partial<TripInput>) => onChange({ ...value, ...patch })
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
    >
      <label className="flex flex-col gap-1">
        Start
        <input
          className={field}
          value={demo ? 'Köln' : value.start}
          readOnly={demo}
          placeholder="Mein Standort"
          autoComplete="off"
          enterKeyHint="next"
          onChange={(e) => set({ start: e.target.value })}
        />
      </label>
      <label className="flex flex-col gap-1">
        Ziel
        <input
          className={field}
          value={demo ? 'Hamburg' : value.destination}
          readOnly={demo}
          required
          placeholder="Ort oder Adresse"
          autoComplete="off"
          enterKeyHint="search"
          onChange={(e) => set({ destination: e.target.value })}
        />
      </label>

      <Stepper label="Akku jetzt" value={value.startSoc} min={5} max={100} onChange={(startSoc) => set({ startSoc })} />
      {car &&
        (value.startSoc === car.soc ? (
          <p className="-mt-3 text-base text-ink-soft">
            Aus dem Auto, {car.live ? 'live' : `gelesen ${readAt(car.at)}`}
          </p>
        ) : (
          <button
            type="button"
            onClick={() => set({ startSoc: car.soc })}
            className="-mt-3 min-h-12 self-start text-left text-base text-route underline underline-offset-4"
          >
            {car.soc} % aus dem Auto übernehmen ({car.live ? 'live' : `gelesen ${readAt(car.at)}`})
          </button>
        ))}
      <Stepper label="Mindestens am Stopp" value={value.minSoc} min={5} max={50} onChange={(minSoc) => set({ minSoc })} />
      <Stepper label="Laden bis" value={value.chargeToSoc} min={55} max={VEHICLE.maxDcSoc} onChange={(chargeToSoc) => set({ chargeToSoc })} />

      <fieldset>
        <legend className="mb-1">Verbrauch in kWh/100 km</legend>
        <div className="grid grid-cols-3 gap-2">
          {VEHICLE.consumptionPresets.map((p) => (
            <label
              key={p.value}
              className="flex h-14 cursor-pointer items-center justify-center gap-2 rounded-lg border border-line bg-panel has-checked:border-sign has-checked:bg-sign has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-route"
            >
              <input
                type="radio"
                name="consumption"
                className="sr-only"
                checked={value.consumption === p.value}
                onChange={() => set({ consumption: p.value })}
              />
              <span className="text-base">{p.label}</span>
              <strong>{p.value}</strong>
            </label>
          ))}
        </div>
      </fieldset>

      <button type="submit" disabled={busy} className="h-16 rounded-lg bg-sign text-xl font-bold text-white disabled:opacity-60">
        {busy ? 'Suche läuft …' : 'Ladestopps suchen'}
      </button>
    </form>
  )
}
