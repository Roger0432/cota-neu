import test from 'node:test'
import assert from 'node:assert/strict'
import { accumulation, band, emptyFilters, mapData, matches, orderBy } from './src/mapData.ts'

const hour = 1800000000
const hourlySnow = { firstEnd: hour, cm: [40, ...Array(72).fill(0.1)] }
const station = {
  slug: 'la-molina', name: 'La Molina',
  weather: { hourlySnow, snowDepthCm: 70, temperature: 0 },
  report: { status: 'partial', trailsOpen: 9, trailsTotal: 12, snowMax: 50, skiableKmOpen: 24 },
}

test('Rolling snowfall excludes the past hour and uses the next 24, 48 and 72 intervals', () => {
  assert.deepEqual([24, 48, 72].map(h => accumulation(hourlySnow, hour, h)), [2.4, 4.8, 7.2])
  assert.equal(accumulation(hourlySnow, hour + 3600, 72), null)
  const cm = Array(73).fill(0)
  cm[25] = null
  assert.equal(accumulation({ firstEnd: hour, cm }, hour, 24), 0)
  assert.equal(accumulation({ firstEnd: hour, cm }, hour, 48), null)
  assert.equal(accumulation(undefined, hour, 24), null)
})

test('Filters combine thresholds and apply the adult minimum in the selected currency', () => {
  const row = mapData(station, hour, 24, 120)
  const filters = { ...emptyFilters, open: true, trails: '75', depth: '50', km: '24', fare: '44.5', distance: '120', snow: '2.4' }
  assert.equal(matches(row, filters), true)
  for (const [key, value] of Object.entries({ trails: '76', depth: '51', km: '25', fare: '44', currency: 'CHF', distance: '119', snow: '3' })) {
    assert.equal(matches(row, { ...filters, [key]: value }), false, key)
  }
  assert.equal(matches(mapData({ ...station, liveCounter: true }, hour, 24, 120), filters), false)
  assert.equal(matches(mapData(station, hour, 24, null), filters), false)
})

test('Missing readings stay distinct from zero and estimates respect stale forecasts', () => {
  const row = mapData({ ...station, report: null }, hour, 24, 0)
  const missing = mapData({ slug: 'masella' }, hour, 24, null)
  assert.equal(row.estimated, true)
  assert.equal(row.values.depth, 70)
  assert.equal(mapData({ ...station, report: null, weatherStale: true }, hour, 24, null).values.depth, null)
  assert.equal(band(row, 'temperature'), 'high')
  assert.equal(band(missing, 'temperature'), 'unknown')
  assert.equal(matches(missing, { ...emptyFilters, snow: '0' }), false)
  const far = mapData(station, hour, 24, 100)
  assert.deepEqual([missing, far, row].sort(orderBy('distance')), [row, far, missing])
})
