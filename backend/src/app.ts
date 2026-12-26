import { ingest } from './ingest.js'
import express from 'express'
import { resorts } from './catalog.js'
import { savedResorts, present, type Snapshot } from './storage.js'
import { downloadTrailMap } from './trail-maps.js'

const app = express()
app.disable('x-powered-by')

const frontendOrigin = process.env.FRONTEND_ORIGIN
if (frontendOrigin) {
  app.use('/api', (request, response, next) => {
    response.vary('Origin')
    if (request.get('origin') === frontendOrigin && request.method === 'GET') {
      response.set('Access-Control-Allow-Origin', frontendOrigin)
    }
    next()
  })
}

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok' })
})

const stations = resorts.map(({ slug, name, region, zone, latitude, longitude }) => ({ slug, name, region, zone, latitude, longitude }))
app.get('/api/stations', (_request, response) => {
  response.set('Cache-Control', 'public, max-age=3600')
  response.json({ stations })
})

let cached: Snapshot[] = []
let cachedAt = 0
let pending: Promise<Snapshot[]> | undefined
async function loadSnapshot(): Promise<Snapshot[]> {
  if (process.env.VERCEL_ENV === 'production' || process.env.DATABASE_URL || process.env.POSTGRES_URL) {
    return savedResorts()
  }
  // Development and previews can read published data without production credentials.
  const response = await fetch('https://cota-neu-kww8.vercel.app/api/resorts?zone=totes', {
    signal: AbortSignal.timeout(10000),
  })
  if (!response.ok) throw new Error('Public snapshot unavailable')
  return (await response.json()).resorts
}

async function readAll() {
  const now = Date.now()
  if (now - cachedAt > 60000) {
    pending ??= loadSnapshot().finally(() => { pending = undefined })
    try {
      const rows = await pending
      if (!rows.length) throw new Error('Empty snapshot')
      cached = rows
      cachedAt = now
    } catch {
      if (!cached.length) return null
    }
  }
  return cached.map(item => present(item, now))
}

app.get(['/api/resorts', '/api/resorts/:slug'], async (request, response) => {
  const slug = request.params.slug
  const zone = request.query.zone ?? 'catalunya'
  if (slug ? !resorts.some(r => r.slug === slug) : zone !== 'totes' && !resorts.some(r => r.zone === zone)) {
    response.sendStatus(404)
    return
  }
  const data = await readAll()
  if (!data) {
    response.status(503).json({ error: 'Dades temporalment no disponibles' })
    return
  }
  response.set('Vercel-CDN-Cache-Control', 's-maxage=300, stale-while-revalidate=60')
  if (slug) {
    const resort = data.find(item => item.slug === slug)
    if (!resort) response.sendStatus(404)
    else response.json({ resort })
    return
  }
  const group = zone === 'totes' ? data : data.filter(item => item.zone === zone)
  // The list and comparison don't need hundreds of camera URLs.
  response.json({ resorts: request.query.view === 'list'
    ? group.map(item => ({ ...item, webcams: [], cameraLinks: undefined }))
    : group })

})

app.get('/api/resorts/:slug/trail-map', downloadTrailMap)

app.use(ingest)

app.use((_request, response) => {
  response.status(404).json({ error: 'Ruta no trobada' })
})

export default app
