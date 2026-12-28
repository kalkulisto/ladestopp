import L from 'leaflet'
import { useEffect, useRef } from 'react'
import type { Route, TripPlan } from '../types'

interface Props {
  route: Route
  plan: TripPlan | null
  onSelect: (stopIndex: number, stationId: string) => void
}

export function RouteMap({ route, plan, onSelect }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const select = useRef(onSelect)

  useEffect(() => {
    select.current = onSelect
  })

  useEffect(() => {
    const m = L.map(box.current!, { zoomSnap: 0.5, zoomAnimation: !matchMedia('(prefers-reduced-motion: reduce)').matches })
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende',
    }).addTo(m)
    m.setView([51.2, 10.4], 6, { animate: false })
    map.current = m
    const resize = new ResizeObserver(() => m.invalidateSize({ animate: false }))
    resize.observe(box.current!)
    return () => {
      resize.disconnect()
      m.stop()
      m.remove()
      map.current = null
    }
  }, [])

  useEffect(() => {
    const m = map.current!
    const line = route.points.map((p) => [p.lat, p.lng] as L.LatLngTuple)
    const layer = L.layerGroup([
      L.polyline(line, { color: '#fff', weight: 9 }),
      L.polyline(line, { color: '#1c5cb8', weight: 5 }),
    ]).addTo(m)
    m.fitBounds(L.latLngBounds(line), { padding: [28, 28], animate: false })
    return () => void layer.remove()
  }, [route])

  useEffect(() => {
    const layer = L.layerGroup().addTo(map.current!)
    plan?.stops.forEach((stop, i) => {
      for (const { station } of stop.candidates) {
        const chosen = station.id === stop.selected.station.id
        const size = chosen ? 34 : 20
        const label = `Stopp ${i + 1}: ${station.operator}, ${station.name}`
        L.marker([station.lat, station.lng], {
          icon: L.divIcon({
            className: chosen ? 'stop-pin' : 'alt-pin',
            html: chosen ? String(i + 1) : '',
            iconSize: [size, size],
          }),
          title: label,
          alt: label,
          zIndexOffset: chosen ? 1000 : 0,
        })
          .on('click', () => {
            if (!chosen) select.current(i, station.id)
            document.getElementById(`stopp-${i + 1}`)?.scrollIntoView({ block: 'center' })
          })
          .addTo(layer)
      }
    })
    return () => void layer.remove()
  }, [plan])

  // isolate: Leaflet nutzt hohe z-index-Werte, die sonst über dem Einstellungsdialog lägen.
  return <div ref={box} className="isolate h-full w-full" aria-label="Karte mit Route und Ladestopps" />
}
