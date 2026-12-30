import { appleMapsUrl, googleMapsUrl, isApple } from '../lib/nav'
import type { Station } from '../types'

/** Übergibt eine Säule an die Navigation, auf Apple-Geräten zusätzlich mit Google Maps zur Wahl. */
export function NavLink({ station }: { station: Station }) {
  const apple = isApple()
  return (
    <>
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
    </>
  )
}
