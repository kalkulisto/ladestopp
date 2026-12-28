import type { LatLng } from '../types'

export const isApple = (): boolean =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.userAgent.includes('Mac') && navigator.maxTouchPoints > 1)

export const googleMapsUrl = ({ lat, lng }: LatLng): string =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`

export const appleMapsUrl = ({ lat, lng }: LatLng): string =>
  `https://maps.apple.com/?daddr=${lat},${lng}&dirflg=d`
