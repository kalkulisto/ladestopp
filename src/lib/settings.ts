import { BRANDS, DEFAULT_PARAMS } from '../config/vehicle'

export interface ApiKeys {
  ocm: string
  ors: string
}

const STORAGE_KEY = 'ladestopp.keys'

/** In der App eingetragene Schlüssel haben Vorrang vor .env.local. */
export function loadKeys(): ApiKeys {
  let stored: Partial<ApiKeys> = {}
  try {
    stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') ?? {}
  } catch {
    // Speicher gesperrt oder unlesbar: weiter mit .env.local
  }
  return {
    ocm: stored.ocm || import.meta.env.VITE_OCM_API_KEY || '',
    ors: stored.ors || import.meta.env.VITE_ORS_API_KEY || '',
  }
}

/** Liefert false, wenn der Browser das Speichern verweigert. */
export function saveKeys(keys: ApiKeys): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(keys))
    return true
  } catch {
    return false
  }
}

const BRANDS_KEY = 'ladestopp.brands'

export function loadBrands(): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(BRANDS_KEY) ?? 'null')
    if (Array.isArray(stored)) return BRANDS.map((b) => b.label).filter((label) => stored.includes(label))
  } catch {
    // Speicher gesperrt oder unlesbar: Standardauswahl
  }
  return DEFAULT_PARAMS.brands
}

export function saveBrands(brands: string[]): void {
  try {
    localStorage.setItem(BRANDS_KEY, JSON.stringify(brands))
  } catch {
    // Dann gilt die Auswahl nur bis zum Schließen der App.
  }
}
