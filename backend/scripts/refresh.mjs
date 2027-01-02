import { resorts } from '../dist/catalog.js'
import { fetchWebcams } from '../dist/sources.js'
import { resortCameras } from '../dist/cameras.js'
import { previews } from './previews.mjs'
import { listResorts, zones } from '../dist/resorts.js'

const queue = [...zones]
const items = []
async function collect() {
  while (queue.length) {
    const zone = queue.shift()
    const rows = await listResorts(undefined, zone)
    console.log(zone, rows.filter(r => r.report).length, '/', rows.length)
    items.push(...rows)
  }
}
const camerasOnly = process.env.CAMERAS_ONLY === 'true'
if (camerasOnly) {
  const fgc = await fetchWebcams()
  for (const { slug, zone, name } of resorts) {
    items.push({ slug, zone, webcams: fgc[slug] ?? resortCameras(slug, name) })
  }
} else {
  await Promise.all([collect(), collect(), collect()])
}
const audit = await previews(items)
const rows = Object.values(audit).flatMap(r => r.audit)
console.log('Verified previews:', rows.filter(c => c.status === 'ok').length,
  'Duplicates:', rows.filter(c => c.status === 'duplicate').length,
  'Unavailable:', rows.filter(c => c.status === 'failed').length)
if (camerasOnly && items.some(r => !r.webcams.length)) throw new Error('Empty gallery')

const url = new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL)
url.searchParams.set('audience', 'cota-neu-sync')
const auth = await fetch(url, { headers: { authorization: 'Bearer ' + process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN } })
if (!auth.ok) throw new Error('OIDC failed: ' + auth.status)
const { value } = await auth.json()
const response = await fetch('https://cota-neu-kww8.vercel.app/api/refresh' + (camerasOnly ? '?cameras=1' : ''), {
  method: 'POST', redirect: 'error', signal: AbortSignal.timeout(45000),
  headers: { authorization: 'Bearer ' + value, 'content-type': 'application/json' },
  body: JSON.stringify(items),
})
if (!response.ok) throw new Error('Publication failed: ' + response.status)
const result = await response.json()
console.log(result)
if (!camerasOnly) {
  const missingWeather = items.filter(item => !item.weather).map(item => item.slug)
  const missingCameras = items.filter(item => !item.webcams.length).map(item => item.slug)
  if (missingWeather.length) console.warn('::warning::Missing forecasts: ' + missingWeather.join(', '))
  if (missingCameras.length) console.warn('::warning::Empty galleries: ' + missingCameras.join(', '))
  if (result.missing?.length) console.warn('::warning::Missing snow reports: ' + result.missing.join(', '))
}
if (camerasOnly ? result.galleries !== items.length : (!result.reports || !result.forecasts)) throw new Error('Incomplete collection')
