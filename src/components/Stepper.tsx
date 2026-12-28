interface Props {
  label: string
  value: number
  min: number
  max: number
  step?: number
  onChange: (value: number) => void
}

/** Prozentwert mit großen Tasten, damit niemand am Handy einen Regler treffen muss. */
export function Stepper({ label, value, min, max, step = 5, onChange }: Props) {
  const set = (next: number) => onChange(Math.min(max, Math.max(min, next)))
  const button = 'size-14 shrink-0 text-3xl font-bold leading-none disabled:opacity-35'
  return (
    <div role="group" aria-label={label} className="flex items-center justify-between gap-3">
      <span>{label}</span>
      <div className="flex items-center rounded-lg border border-line bg-panel">
        <button type="button" className={button} disabled={value <= min} onClick={() => set(Math.ceil(value / step) * step - step)} aria-label={`${label} verringern`}>
          −
        </button>
        <output className="w-16 text-center text-xl font-bold tabular-nums">{value} %</output>
        <button type="button" className={button} disabled={value >= max} onClick={() => set(Math.floor(value / step) * step + step)} aria-label={`${label} erhöhen`}>
          +
        </button>
      </div>
    </div>
  )
}
