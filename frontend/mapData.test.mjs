import test from 'node:test'
import assert from 'node:assert/strict'
import { accumulation, band, emptyFilters, mapData, matches, orderBy } from './src/mapData.ts'
import { cameraPreview, resortAt } from './src/freshness.ts'

const hour = 1800000000
const hourlySnow = { firstEnd: hour, cm: [40, ...Array(72).fill(0.1)] }
const station = {
  slug: 'la-molina', name: 'La Molina',
  weather: { hourlySnow, snowDepthCm: 70, temperature: 0 },
  report: { status: 'partial', trailsOpen: 9, trailsTotal: 12, snowMax: 50, skiableKmOpen: 24 },
}

test('The local day changes in cached tabs even if the device uses another time zone', () => {
  const days = [{ date: '2027-06-30' }, { date: '2027-07-01' }]
  const midnight = Date.parse('2027-06-30T22:00:00Z')
  const old = {
    ...station, weather: { ...station.weather, asOf: '2027-06-30T16:30Z', days },
    report: { ...station.report, observation: { temperature: 1 }, asOf: '2027-06-30T09:00Z' },
  }
  assert.deepEqual(resortAt(old, midnight - 1).weather.days, days)
  const shown = resortAt(old, midnight)
  assert.deepEqual(shown.weather.days, [days[1]])
  assert.equal(shown.weather.temperature, null)
  assert.equal(shown.report.observation, null)
  assert.equal(shown.reportStale, true)
  assert.equal(mapData(shown, hour, 24, 0).open, false)
  assert.equal(resortAt({ ...old, report: { asOf: '2027-06-30' } }, midnight).report, null)
  assert.equal(old.weather.temperature, 0)
  assert.equal(old.report.observation.temperature, 1)
})

test('Undated webcam content changes refresh the preview without modifying archived or signed links', () => {
  const cam = { previewUrl: 'https://example.org/cam.jpg', version: '123abc' }
  assert.equal(cameraPreview(cam), cam.previewUrl + '?cn=123abc')
  assert.equal(cameraPreview({ ...cam, version: 'xyz' }), cam.previewUrl + '?cn=xyz')
  assert.equal(cameraPreview({ ...cam, savedAt: '2027-01-01T11:00Z' }), cam.previewUrl)
  const signed = cam.previewUrl + '?sig=abc'
  assert.equal(cameraPreview({ ...cam, previewUrl: signed }), signed)
})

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

test('Driving times use one routing matrix with an approximate origin and preserve unreachable destinations', async t => {
  const { drivingTimes, duration } = await import('./src/driving.ts')
  const locations = [
    { slug: 'first', latitude: 42, longitude: 1 },
    { slug: 'missing', latitude: 43, longitude: 2 },
    { slug: 'last', latitude: 44, longitude: 3 },
  ]
  const request = t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(new URL(url).pathname, '/table/v1/driving/2.170,41.390;1,42;2,43;3,44')
    return Response.json({ code: 'Ok', durations: [[0, 3720, null, 600]], distances: [[0, 72300, null, 5200]] })
  })
  const times = await drivingTimes({ lat: 41.39011, lng: 2.17012 }, locations, new AbortController().signal)
  assert.equal(request.mock.callCount(), 1)
  assert.deepEqual(times.get('first'), { minutes: 62, km: 72.3 })
  assert.equal(times.has('missing'), false)
  assert.deepEqual(times.get('last'), { minutes: 10, km: 5.2 })
  assert.deepEqual([null, 0, 45, 60, 62].map(duration), ['—', '0 min', '45 min', '1 h', '1 h 2 min'])
})

test('The drive limit and sort use road time independently of straight-line distance', () => {
  const fast = mapData(station, hour, 24, 58, { minutes: 60, km: 80 })
  const slow = mapData(station, hour, 24, 32, { minutes: 95, km: 94 })
  const unknown = mapData(station, hour, 24, 10)
  const filters = { ...emptyFilters, drive: '60' }
  assert.equal(matches(fast, filters), true)
  assert.equal(matches(slow, filters), false)
  assert.equal(matches(unknown, filters), false)
  assert.deepEqual([unknown, slow, fast].sort(orderBy('drive')), [fast, slow, unknown])
})

test('Vall de Núria routes end at Queralbs rather than at the isolated resort', async t => {
  const { drivingTimes } = await import('./src/driving.ts')
  t.mock.method(globalThis, 'fetch', async url => {
    assert.match(new URL(url).pathname, /;2\.165,42\.352$/)
    return Response.json({ code: 'Ok', durations: [[0, 7080]], distances: [[0, 125000]] })
  })
  const times = await drivingTimes({ lat: 41.39, lng: 2.17 }, [
    { slug: 'vall-de-nuria', latitude: 42.397721, longitude: 2.158710 },
  ], new AbortController().signal)
  assert.match(times.get('vall-de-nuria').access, /Queralbs/)
})
