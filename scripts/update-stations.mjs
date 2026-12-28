/** Erzeugt public/stations.json aus dem aktuellen Ladesäulenregister. Aufruf: npm run stations [datei.csv] */
import { readFile, writeFile } from 'node:fs/promises'
import { toSites } from './register.mjs'

const PAGE =
  'https://www.bundesnetzagentur.de/DE/Fachthemen/ElektrizitaetundGas/E-Mobilitaet/Ladesaeulenkarte/start.html'
/** Deutlich weniger Standorte heißt: Format geändert oder Datei unvollständig. Dann nichts veröffentlichen. */
const MIN_SITES = 3000

async function get(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(180_000) })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return Buffer.from(await res.arrayBuffer())
    } catch (e) {
      if (attempt === 3) throw new Error(`${url} nicht ladbar: ${e.message}`)
      await new Promise((r) => setTimeout(r, attempt * 5000))
    }
  }
}

function decode(buffer) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer)
  } catch {
    return new TextDecoder('windows-1252').decode(buffer)
  }
}

let source = process.argv[2]
let raw
if (source) raw = await readFile(source)
else {
  const html = (await get(PAGE)).toString('utf8')
  source = html.match(/https:\/\/data\.bundesnetzagentur\.de\/[^"'\s]*Ladesaeulenregister[^"'\s]*\.csv/)?.[0]
  if (!source) throw new Error('Kein CSV-Link auf der Seite der Bundesnetzagentur gefunden')
  raw = await get(source)
}

const sites = toSites(decode(raw))
const count = (pattern) => sites.filter((s) => pattern.test(`${s[2]} ${s[6]}`)).length
console.log(`${source}: ${sites.length} Standorte, EnBW ${count(/enbw/i)}, Tesla ${count(/tesla/i)}, EWE ${count(/\bewe\b/i)}`)
if (!process.argv[2] && (sites.length < MIN_SITES || !count(/enbw/i) || !count(/tesla/i) || !count(/\bewe\b/i))) {
  throw new Error('Daten wirken unvollständig, Abbruch')
}
const date = source.match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? ''
await writeFile(new URL('../public/stations.json', import.meta.url), JSON.stringify({ date, sites }))
