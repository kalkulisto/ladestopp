import { expect, it } from 'vitest'
import { isFresh, parseCarSoc } from './nils'

it('liest den Ladestand und rundet ab', () => {
  expect(parseCarSoc({ type: 'nils-soc', soc: 63.9, at: 1000, live: true })).toEqual({ soc: 63, at: 1000, live: true })
})

it('verwirft fremde und kaputte Nachrichten', () => {
  for (const data of [null, 'x', {}, { type: 'nils-soc', soc: '63', at: 1 }, { type: 'nils-soc', soc: 140, at: 1 }, { type: 'nils-soc', soc: NaN, at: 1 }]) {
    expect(parseCarSoc(data)).toBeNull()
  }
})

it('hält Werte 30 Minuten lang für aktuell', () => {
  const now = 10_000_000
  expect(isFresh({ soc: 50, at: now - 29 * 60_000, live: false }, now)).toBe(true)
  expect(isFresh({ soc: 50, at: now - 31 * 60_000, live: false }, now)).toBe(false)
})
