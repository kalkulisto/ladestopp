import type { TripPlan } from '../types'

const W = 360
const H = 150
const PAD = { left: 44, right: 12, top: 26, bottom: 24 }

/** Akkustand über die Strecke: fällt beim Fahren, springt am Ladestopp. */
export function BatteryProfile({ plan, minSoc }: { plan: TripPlan; minSoc: number }) {
  const total = plan.profile[plan.profile.length - 1].km
  const x = (km: number) => PAD.left + (km / total) * (W - PAD.left - PAD.right)
  const y = (soc: number) => PAD.top + (1 - soc / 100) * (H - PAD.top - PAD.bottom)
  const line = plan.profile.map((p) => `${x(p.km).toFixed(1)},${y(p.soc).toFixed(1)}`).join(' ')
  const summary = plan.stops
    .map((s, i) => `Stopp ${i + 1} bei Kilometer ${Math.round(s.selected.routeKm)} mit ${Math.floor(s.selected.arrivalSoc)} %`)
    .join(', ')

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full"
      role="img"
      aria-label={`Akkuverlauf. ${summary || 'Kein Stopp'}. Ankunft mit ${Math.floor(plan.arrivalSoc)} %.`}
    >
      <polygon points={`${x(0)},${y(0)} ${line} ${x(total)},${y(0)}`} className="fill-route/20" />
      <line x1={x(0)} x2={x(total)} y1={y(minSoc)} y2={y(minSoc)} className="stroke-ink-soft" strokeDasharray="4 4" />
      <polyline points={line} fill="none" className="stroke-route" strokeWidth="3" strokeLinejoin="round" />
      <g className="fill-ink-soft" fontSize="12">
        <text x={PAD.left - 6} y={y(minSoc) + 4} textAnchor="end">{minSoc} %</text>
        <text x={PAD.left - 6} y={y(100) + 4} textAnchor="end">100 %</text>
        <text x={x(0)} y={H - 6}>0 km</text>
        <text x={x(total)} y={H - 6} textAnchor="end">{Math.round(total)} km</text>
      </g>
      {plan.stops.map((s, i) => (
        <g key={s.selected.station.id} transform={`translate(${x(s.selected.routeKm)} ${PAD.top - 11})`}>
          <circle r="11" className="fill-stop" />
          <text y="5" textAnchor="middle" fontSize="13" fontWeight="800" fill="#16202c">{i + 1}</text>
        </g>
      ))}
    </svg>
  )
}
