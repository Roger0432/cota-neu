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
await Promise.all([collect(), collect(), collect()])
await previews(items)
const url = new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL)
url.searchParams.set('audience', 'cota-neu-sync')
const auth = await fetch(url, { headers: { authorization: 'Bearer ' + process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN } })
if (!auth.ok) throw new Error('OIDC failed: ' + auth.status)
const { value } = await auth.json()
const response = await fetch('https://cota-neu-kww8.vercel.app/api/refresh', {
  method: 'POST', redirect: 'error', signal: AbortSignal.timeout(45000),
  headers: { authorization: 'Bearer ' + value, 'content-type': 'application/json' },
  body: JSON.stringify(items),
})
if (!response.ok) throw new Error('Publication failed: ' + response.status)
const result = await response.json()
console.log(result)
if (!result.reports || !result.forecasts) throw new Error('Incomplete collection')
