/** Liest das Ladesäulenregister der Bundesnetzagentur und reduziert es auf Schnelllader-Standorte. */

export const MIN_KW = 100

/** CSV mit Semikolon, Anführungszeichen und Zeilenumbrüchen in Feldern */
export function parseCsv(text) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c !== '"') field += c
      else if (text[i + 1] === '"') field += text[++i]
      else quoted = false
    } else if (c === '"' && field === '') quoted = true
    else if (c === ';') {
      row.push(field)
      field = ''
    } else if (c === '\n') {
      row.push(field.replace(/\r$/, ''))
      rows.push(row)
      row = []
      field = ''
    } else field += c
  }
  if (field || row.length) rows.push([...row, field])
  return rows
}

const toNumber = (s) => Number.parseFloat(String(s ?? '').trim().replace(',', '.'))

/** Höchste Zahl in Feldern wie "300", "22,08" oder "150; 50" */
const maxNumber = (s) => Math.max(0, ...(String(s ?? '').match(/\d+(?:[.,]\d+)?/g) ?? []).map(toNumber))

/** Interne Kennungen wie "007250S01" sagen beim Fahren nichts. */
const isCode = (s) => /^\S*\d\S*$/.test(s) && !/[a-zäöüß]{3}/.test(s)

/** Abstand in km, für kurze Strecken genau genug */
const distanceKm = (a, lat, lng) => Math.hypot((a[0] - lat) * 111.2, (a[1] - lng) * 111.2 * Math.cos((lat * Math.PI) / 180))

/** Mehrere Säulen desselben Betreibers in diesem Abstand sind ein Standort. */
const SAME_SITE_KM = 0.15

export function toSites(text) {
  const rows = parseCsv(text)
  const headerAt = rows.findIndex((r) => r.some((c) => c.trim() === 'Betreiber') && r.some((c) => c.trim() === 'Breitengrad'))
  if (headerAt < 0) throw new Error('Kopfzeile mit „Betreiber“ und „Breitengrad“ nicht gefunden')
  const header = rows[headerAt].map((c) => c.trim())
  const col = (name) => header.indexOf(name)
  const need = (name) => {
    const i = col(name)
    if (i < 0) throw new Error(`Spalte „${name}“ fehlt. Vorhanden: ${header.join(' | ')}`)
    return i
  }
  const c = {
    operator: need('Betreiber'),
    lat: need('Breitengrad'),
    lng: need('Längengrad'),
    town: need('Ort'),
    street: need('Straße'),
    display: col('Anzeigename (Karte)'),
    status: col('Status'),
    place: col('Standortbezeichnung'),
    house: col('Hausnummer'),
    zip: col('Postleitzahl'),
  }
  const plugs = []
  for (let n = 1; col(`Steckertypen${n}`) >= 0; n++) plugs.push([col(`Steckertypen${n}`), need(`Nennleistung Stecker${n}`)])
  if (!plugs.length) throw new Error(`Steckerspalten fehlen. Vorhanden: ${header.join(' | ')}`)

  const byOperator = new Map()
  for (const r of rows.slice(headerAt + 1)) {
    const get = (i) => (i >= 0 ? (r[i] ?? '').trim() : '')
    if (get(c.status) && !/in betrieb/i.test(get(c.status))) continue
    const powers = plugs
      .filter(([type]) => /ccs|combo/i.test(get(type)))
      .map(([, power]) => maxNumber(get(power)))
      .filter((kw) => kw >= MIN_KW)
    if (!powers.length) continue
    const lat = toNumber(get(c.lat))
    const lng = toNumber(get(c.lng))
    if (!(lat > 47 && lat < 55.2 && lng > 5.5 && lng < 15.5)) continue

    const operator = get(c.display) || get(c.operator)
    const own = byOperator.get(get(c.operator)) ?? []
    byOperator.set(get(c.operator), own)
    const site = own.find((s) => distanceKm(s, lat, lng) <= SAME_SITE_KM)
    if (site) {
      site[4] = Math.max(site[4], ...powers)
      site[5] += powers.length
      continue
    }
    const street = [get(c.street), get(c.house)].filter((s) => s && s !== '0').join(' ')
    const town = [get(c.zip), get(c.town)].filter(Boolean).join(' ')
    const place = isCode(get(c.place)) ? '' : get(c.place)
    own.push([
      Number(lat.toFixed(5)),
      Number(lng.toFixed(5)),
      // Betreiber und Anzeigename können abweichen, beide helfen beim Zuordnen des Anbieters.
      operator,
      [place, [street, town].filter(Boolean).join(', ')],
      Math.max(...powers),
      powers.length,
      get(c.operator),
    ])
  }
  return [...byOperator.values()].flat()
}
