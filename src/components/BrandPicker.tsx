import { BRANDS } from '../config/vehicle'

interface Props {
  value: string[]
  /** Standorte je Anbieter, undefined solange das Register lädt */
  counts?: Map<string, number>
  onChange: (brands: string[]) => void
}

export function BrandPicker({ value, counts, onChange }: Props) {
  // Gewählte Anbieter bleiben sichtbar, damit man sie auch wieder abwählen kann.
  const shown = BRANDS.filter((b) => value.includes(b.label) || !counts || counts.has(b.label))
  const toggle = (label: string) =>
    onChange(BRANDS.map((b) => b.label).filter((l) => (l === label ? !value.includes(l) : value.includes(l))))
  return (
    <details>
      <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-3">
        <span>
          Bevorzugte Anbieter
          <span className="block text-base text-ink-soft">{value.length ? value.join(', ') : 'alle gleichwertig'}</span>
        </span>
        <span className="shrink-0 text-base text-route underline underline-offset-4">Ändern</span>
      </summary>
      <div className="mt-2 flex flex-wrap gap-2">
        {shown.map(({ label }) => (
          <label
            key={label}
            className="flex min-h-12 cursor-pointer items-center gap-2 rounded-lg border border-line bg-panel px-4 has-checked:border-sign has-checked:bg-sign has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-route"
          >
            <input type="checkbox" className="sr-only" checked={value.includes(label)} onChange={() => toggle(label)} />
            {label}
          </label>
        ))}
      </div>
      <p className="mt-2 text-base text-ink-soft">
        Ohne Auswahl sind alle Anbieter gleichwertig. Sonst kommen andere nur, wenn kein bevorzugter erreichbar ist.
      </p>
    </details>
  )
}
