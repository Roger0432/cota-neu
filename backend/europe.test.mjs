import { infoReport, meteored } from './src/alternatives.ts'
import { selectReport } from './src/europe.ts'
import { mergeSnapshot, present, completeBatch } from './src/storage.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { resorts } from './src/catalog.ts'
import { parseBulletin } from './src/bulletins.ts'
import { tignesReport, esquiades, nationalReports, renderedReport, skiResort } from './src/portals.ts'
import { currentReport } from './src/reports.ts'
import { getTrailMap, mapSectors, serveTrailMap } from './src/trail-maps.ts'
import { resortCameras } from './src/cameras.ts'
import { preferDayReport, parseCircuits } from './src/europe.ts'
import { zones, zoneIds } from '../frontend/src/zones.ts'

const station = slug => resorts.find(r => r.slug === slug)
const read = (slug, text) => parseBulletin(station(slug), station(slug).website, text)

test('Each selector has a zone, all station links are unique and forecast coordinates are in Europe', () => {
  assert.deepEqual(new Set(resorts.map(r => r.zone)), new Set(zones.map(z => z.id)))
  assert.equal(new Set(resorts.map(r => r.slug)).size, resorts.length)
  assert.equal(resorts.length, 82)
  for (const r of resorts) {
    assert.match(r.slug, /^[a-z0-9-]+$/)
    assert.equal(new URL(r.website).protocol, 'https:')
    assert.ok(r.latitude > 41 && r.latitude < 49 && r.longitude > -2 && r.longitude < 16)
  }
})

test('Andorran bulletin reads the whole domain before sectors and converts local time', () => {
  const r = read('grandvalira', 'Darrera actualització: dt., 22/12/2026 - 12:58 Pistes 62 / 140 Pistes Verda 21/23 Instal·lacions 52 / 73 Quilòmetres esquiables 82/214 Gruixos de neu (cm) 10-70')
  assert.equal(r.asOf, '2026-12-22T11:58:00.000Z')
  assert.deepEqual([r.trailsOpen, r.liftsTotal, r.skiableKmOpen, r.snowMin, r.snowMax], [62,73,82,10,70])
})

test('French bulletin separates fresh snowfall and projected openings', () => {
  const r = read('cauterets', "Dernière mise à jour le 22 décembre 2026 à 17:55 Comparer les infos neige 45 cm Pont d'Espagne 115 cm Cauterets Lys 35 cm Dernière chute de neige Remontées mécaniques 10/14 Ouvert Piste de ski alpin 16/23 Ouvert 7 En prévision")
  assert.deepEqual([r.snowMin,r.snowMax,r.trailsOpen,r.liftsOpen], [45,115,16,10])
  const closed = read('saint-lary','Dernière mise à jour 22/12/2026 17:29 Pistes ouvertes 0/59 Remontées ouvertes 1/24 Pistes prévision 21/59')
  assert.equal(closed.trailsOpen, 0)
  assert.equal(closed.status, null)
})

test('Aramón separates resorts and rejects incomplete or future data', () => {
  const day = 'Emitido a las 09:00 h del 22 de diciembre de 2026 Panticosa 23 Km, Formigal 100 Km '
  const sectors = ['Sabocos','Petrosos','Sextas-Tres Hombres','Izas - Sarrios','Anayet','Portalet']
  const rows = sectors.map(s => s + ' Pistas 2 / 4 Azul Remontes 1 / 2').join(' ')
  assert.equal(read('formigal', day + rows).trailsOpen,8)
  const p = read('panticosa', day + rows)
  assert.deepEqual([p.trailsOpen,p.skiableKmOpen], [4,23])
  assert.throws(() => read('formigal',day + rows.split('Portalet')[0]))
  assert.throws(() => read('panticosa','Previsión de apertura para mañana ' + day + rows))
})

test('Shared Aragon fallback is labelled and uses the update of its own section', () => {
  const r = esquiades('Pirineo Aragonés Kms Pistas Última nevada Espesores Astún y Candanchú Pirineo Aragonés Abierta Kms 24 / 100 (24%) Pistas 31 / 116 (27%) Última nevada 21/12/2026 Espesores 50-140 cm Última actualización del 22 de Diciembre de 2026 a las 12:26',station('astun'))
  assert.match(r.scope,/Astún–Candanchú/)
  assert.equal(r.asOf,'2026-12-22T11:26:00.000Z')
  assert.equal(r.trailsOpen,31)
})

test('Swiss reports use decimal kilometres and preserve a measured zero', () => {
  const r = read('zermatt','Last update: 22.12.2026, 06:58 Depth of snow in resort at 1620 metres 0 cm Depth of snow on upper runs 43 cm Lifts open 19/21 Pistes open (open today/total) 71.8/103.3 km')
  assert.deepEqual([r.trailsOpen,r.skiableKmOpen,r.status,r.snowMin,r.snowMax],[null,71.8,'partial',0,43])
})

test('A national bulletin joins split data by exact ID and rejects an expired record', () => {
  const rows = [{id:'600',path:{uuid:'600'},flag:1,base:40,summit:80,ro:15,rt:40,upd:'2026-12-22T09:00:00Z'},
    {uuid:'600',updatedAt:'2026-12-22T09:00:00Z',snow:{},km:{open:25,total:90}},
    {id:'601',path:{uuid:'602'},ro:45,upd:'2026-12-22T09:00:00Z'}]
  const line = 'ab:' + JSON.stringify(rows)
  const html = [line.slice(0,30),line.slice(30)].map(chunk => '<script>self.__next_f.push(' + JSON.stringify([1,chunk]) + ')</script>').join('')
  const reports = nationalReports(html,'https://example.org')
  assert.equal(reports.size,1)
  assert.equal(reports.get(600).skiableKmOpen,25)
  assert.equal(currentReport(reports.get(600),Date.parse('2026-12-24T11:00:00Z')),null)
})

test('Digisnow counts lifts first. Date-only Skiresort data expires at local midnight', () => {
  const ax = renderedReport(station('ax-3-domaines'),'32 % 10 / 21 12 / 38 Mise à jour du 22/12/2026 17:14 HAUTEUR DE NEIGE 125 CM 40 CM')
  assert.deepEqual([ax.liftsOpen,ax.trailsOpen,ax.snowMax],[10,12,125])
  const r = skiResort('Updated on: 22 Dec 2026 Snow depths 75 cm Mountain (2265 m) 35 cm Base (1501 m) 41 of 143 km of slopes 14 of 21 lifts','https://example.org')
  assert.equal(r.skiableKmOpen,41)
  assert.equal(currentReport(r,Date.parse('2026-12-22T23:05:00Z')),null)
})

test('Undated live pages expire in an hour and Nordic circuits are independent of opening', () => {
  const r = read('solden','20-141 cm Snow report 28 of 31 Lifts 136.7 of 147.2km Slopes')
  assert.equal(r.retrieved,true)
  assert.equal(currentReport(r, Date.parse(r.asOf)+3600001),null)
  assert.deepEqual(parseCircuits('<li>Zerrillar: 4,5 kiómetros.</li><li>Koixta: 16 kilómetros.</li>'),[{name:'Zerrillar',km:4.5},{name:'Koixta',km:16}])
})

test('Every resort has a map and the expansion links to camera galleries', () => {
  for (const r of resorts) {
    const map = getTrailMap(r.slug)
    assert.equal(new URL(map.url).protocol,'https:')
    assert.ok(['jpg','pdf','png','webp'].includes(map.extension))
    if (r.zone !== 'catalunya') {
      const [gallery] = resortCameras(r.slug,r.name)
      assert.equal(new URL(gallery.url).protocol,'https:')
    }
  }
  assert.equal(mapSectors('larra-belagua').length,4)
  assert.equal(getTrailMap('constructor'),undefined)
})

test('Courchevel switches from live counters to a daily bulletin outside skiing hours', () => {
  const r = station('courchevel')
  assert.equal(preferDayReport(r,Date.parse('2026-12-22T11:00:00Z')),false)
  assert.equal(preferDayReport(r,Date.parse('2026-12-22T16:00:00Z')),true)
  assert.equal(preferDayReport(r,Date.parse('2026-12-22T05:00:00Z')),true)
})

test('Astún uses its own sector when the daytime bulletin adds weather before depths', () => {
  const r = read('astun','Astún-Candanchú miércoles, 23 diciembre 10:09 ASTÚN Abierta CANDANCHÚ Abierta ASTÚN Temperatura -3,0ºC Espesor min/max (en cm) 60 / 110 Km. esquiables 20 CANDANCHÚ Temperatura -2ºC Espesor min/max (en cm) 50 / 140 Km. esquiables 23,5 Instalaciones y más Astún Pistas 25 Ver más información Remontes 6')
  assert.deepEqual([r.trailsOpen,r.skiableKmOpen,r.snowMax],[25,20,110])
})

test('Range filters partition the full catalogue', () => {
  const members = id => resorts.filter(r => zoneIds(id).includes(r.zone))
  assert.equal(members('pirineus').length, 35)
  assert.equal(members('alps').length, 47)
  assert.deepEqual(new Set([...members('pirineus'), ...members('alps')]), new Set(members('totes')))
  assert.equal(members('totes').length, resorts.length)
})

test('Baqueira has three panoramic cameras and the official gallery', () => {
  assert.equal(new Set(resortCameras('baqueira-beret', 'Baqueira').map(c => c.url)).size, 4)
})

test('Tignes uses the dated Esquiades daily totals outside lift hours', () => {
  const report = tignesReport('Pistas abiertas 77 / 81 (95%) Kms esquiables 78 / 81 (96%) Remontes 36 /46 (78%) Espesores 60-190 cm Última actualización del 26 de Diciembre de 2026 a las 00:00')
  const night = Date.parse('2026-12-26T21:37Z')
  assert.ok(preferDayReport(station('tignes'), night))
  assert.ok(!preferDayReport(station('tignes'), Date.parse('2026-12-26T11:00Z')))
  assert.equal(currentReport(report, night)?.trailsOpen, 77)
  assert.equal(report.trailsTotal, 81)
  assert.equal(report.liftsOpen, 36)
  assert.throws(() => tignesReport('Pistas abiertas 77 / 81'))
})

test('Snapshots retain successful fields and age independently of later outages', () => {
  const now = Date.parse('2026-12-26T11:00Z')
  const item = { ...station('tignes'), webcams: [{ name: 'cam' }], weather: { asOf: new Date(now).toISOString() },
    report: { trailsOpen: 77, asOf: new Date(now).toISOString() } }
  const first = mergeSnapshot(item, undefined, now)
  const later = now + 3 * 3600000
  const kept = mergeSnapshot({ ...item, weather: null, webcams: [], report: null }, first, later)
  assert.equal(kept.checkedAt, first.checkedAt)
  assert.deepEqual(kept.webcams, first.webcams)
  assert.equal(kept.webcamsCheckedAt, new Date(now).toISOString())
  const gallery = mergeSnapshot({ ...item, report: null }, first, later)
  assert.equal(gallery.webcamsCheckedAt, new Date(later).toISOString())
  assert.equal(gallery.checkedAt, first.checkedAt)
  assert.equal(present(kept, later).reportStale, true)
  assert.equal(present(kept, later).weatherStale, true)
  assert.equal(present(kept, later).report.trailsOpen, 77)
  assert.equal(present(kept, now + 37 * 3600000).report, null)
  const zero = { ...item, report: { ...item.report, trailsOpen: 0 } }
  assert.equal(mergeSnapshot({ ...zero, liveCounter: true }, first, later).report.trailsOpen, 77)
  assert.equal(mergeSnapshot(zero, first, later).report.trailsOpen, 0)
})

test('A publication must cover the whole catalogue exactly once', () => {
  const batch = resorts.map(r => ({ ...r, webcams: [] }))
  assert.ok(completeBatch(batch))
  assert.ok(!completeBatch(batch.slice(1)))
  assert.ok(!completeBatch([batch[1], ...batch.slice(1)]))
})

test('Zero triggers verification without replacing a confirmed closure or taking wider counts', async () => {
  const zero = { asOf: new Date().toISOString(), trailsOpen: 0, sourceName: 'Part oficial' }
  const open = { ...zero, trailsOpen: 10 }
  let checks = 0
  const verify = async () => { checks++; return open }
  const choose = (...sources) => selectReport('test', sources)
  assert.equal(await choose(async () => zero, verify), open)
  assert.equal(await choose(async () => zero, async () => ({ ...open, scope: 'Whole domain' })), zero)
  const closed = { ...zero, status: 'closed' }
  assert.equal(await choose(async () => closed, verify), closed)
  assert.equal(checks, 2)
  assert.equal(await choose(async () => zero, async () => { throw Error() }), zero)
})

test('A valid report from yesterday yields to a current report, including a new closure', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2027-01-02T10:00Z') })
  const previous = { asOf: '2027-01-01T10:00Z', trailsOpen: 10, sourceName: 'Part oficial' }
  const today = { ...previous, asOf: '2027-01-02T08:00Z', trailsOpen: 0, status: 'closed' }
  assert.equal(await selectReport('test', [async () => previous, async () => today]), today)
  assert.equal(await selectReport('test', [async () => previous, async () => undefined]), previous)
})

test('Infonieve keeps Nordic circuits separate from distances and lifts', () => {
  const report = infoReport('Parte de Nieve FAV ABIERTA Actualizado el 26/12/26 09:36 PISTAS Circuitos 4 /5 Kilómetros 24 /40,4 ACTIVIDADES', 'test')
  assert.equal(report.trailsOpen, 4)
  assert.equal(report.skiableKmTotal, 40.4)
  assert.equal(report.liftsOpen, null)
})

test('Meteored checks the local day of the bulletin and ignores other numbers', () => {
  const html = "Aujourd´hui 26 Déc Bulletin enneigement pour aujourd'hui Kilomètres skiables - / 132 Pistes ouvertes 49 / 76 Remontées 34 / 46 Webcams"
  const report = meteored(html, 'test', new Date('2026-12-26T14:00Z'))
  assert.equal(report.trailsOpen, 49)
  assert.equal(report.skiableKmOpen, null)
  assert.throws(() => meteored(html, 'test', new Date('2026-12-27T14:00Z')))
})

test('Trail map links redirect to the original files and reject unknown sectors', async () => {
  async function destination(slug, sector) {
    let result
    await serveTrailMap({ params: { slug }, query: { sector } }, {
      redirect(url) { result = url },
      status(code) { result = code; return this },
      json() {},
    })
    return result
  }
  for (const slug of ['masella', 'baqueira-beret']) {
    assert.equal(await destination(slug), getTrailMap(slug).url)
  }
  for (const sector of mapSectors('larra-belagua')) {
    assert.equal(await destination('larra-belagua', sector.id),
      new URL(sector.id + '.pdf', getTrailMap('larra-belagua').url).href)
  }
  assert.equal(await destination('larra-belagua', 'unknown'), 404)
  assert.equal(await destination('masella', 'el-ferial'), 404)
  assert.equal(await destination('unknown'), 404)
})

test('Hourly snowfall keeps UTC interval ends, zeros and missing values separate', async t => {
  const { fetchWeather } = await import('./src/sources.ts')
  const start = 1800000000
  const times = [start, start + 3600, start + 7200]
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(url.searchParams.get('hourly'), 'snowfall')
    assert.equal(url.searchParams.get('forecast_days'), '6')
    return Response.json({
      current: { time: start }, daily: { time: [start] },
      hourly: { time: times, snowfall: [0, 1.4, null] },
    })
  })
  const read = async () => (await fetchWeather([station('masella')])).masella
  assert.deepEqual((await read()).hourlySnow, { firstEnd: start, cm: [0, 1.4, null] })
  times[1] += 3600
  assert.equal((await read()).hourlySnow, undefined)
})

test('Read time enforces the one-hour lifetime of undated sources, even after publication', () => {
  const now = Date.parse('2027-01-02T10:00Z')
  const report = { retrieved: true, asOf: new Date(now).toISOString() }
  const item = { report, liveCounter: true, checkedAt: report.asOf }
  assert.ok(present(item, now + 3600000).report)
  const expired = present(item, now + 3600001)
  assert.equal(expired.report, null)
  assert.equal(expired.oldReportDate, report.asOf)
  assert.equal(expired.liveCounter, false)
})

test('At Madrid midnight the forecast rolls forward without changing the saved snapshot', () => {
  const asOf = '2027-01-01T21:30:00Z'
  const days = Array.from({ length: 6 }, (_, i) => ({ date: '2027-01-0' + (i + 1) }))
  const item = { report: { asOf }, checkedAt: asOf, weather: { asOf, days } }
  const midnight = Date.parse('2027-01-01T23:00Z')
  assert.deepEqual(present(item, midnight - 1).weather.days, days.slice(0, 5))
  const after = present(item, midnight)
  assert.deepEqual(after.weather.days, days.slice(1))
  assert.equal(after.reportStale, true)
  assert.equal(after.weather.asOf, asOf)
  assert.equal(item.weather.days.length, 6)
  assert.deepEqual(present(item, midnight + 6 * 86400000).weather.days, [])
})

test('Open-Meteo retries a transient timeout once and respects rate limits', async t => {
  const { fetchWeather } = await import('./src/sources.ts')
  let attempts = 0
  t.mock.method(globalThis, 'fetch', async () => {
    if (++attempts === 1) throw new DOMException('Timed out', 'TimeoutError')
    if (attempts === 2) return Response.json({ current: { time: 1800000000 }, daily: { time: [1800000000] } })
    return new Response(null, { status: 429, headers: { 'Retry-After': '60' } })
  })
  assert.ok((await fetchWeather([station('masella')])).masella)
  await assert.rejects(() => fetchWeather([station('masella')]), /429/)
  assert.equal(attempts, 3)
})
