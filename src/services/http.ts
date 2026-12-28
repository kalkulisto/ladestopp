export class ServiceError extends Error {}

export async function fetchJson<T>(service: string, url: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(url, { ...init, signal: AbortSignal.timeout(20_000) })
  } catch {
    throw new ServiceError(`${service} ist nicht erreichbar. Prüfe die Internetverbindung und versuche es erneut.`)
  }
  if (res.status === 401 || res.status === 403) {
    throw new ServiceError(`${service} lehnt den API-Schlüssel ab. Prüfe ihn in den Einstellungen.`)
  }
  if (res.status === 429) {
    throw new ServiceError(`Das Anfragelimit von ${service} ist erreicht. Versuche es später erneut.`)
  }
  if (!res.ok) throw new ServiceError(`${service} meldet einen Fehler (${res.status}).`)
  try {
    return (await res.json()) as T
  } catch {
    throw new ServiceError(`${service} hat eine unlesbare Antwort geschickt.`)
  }
}
