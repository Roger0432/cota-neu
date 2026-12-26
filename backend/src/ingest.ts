import express from 'express'
import { createRemoteJWKSet, jwtVerify } from 'jose'
import { completeBatch, publish, publishCameras } from './storage.js'

const issuer = 'https://token.actions.githubusercontent.com'
const keys = createRemoteJWKSet(new URL(issuer + '/.well-known/jwks'))
const ref = 'refs/heads/main'
const workflow = 'Roger0432/cota-neu/.github/workflows/refresh.yml@' + ref

export const ingest = express.Router()
ingest.post('/api/refresh', async (req, res, next) => {
  try {
    const { payload } = await jwtVerify((req.get('authorization') ?? '').replace(/^Bearer /, ''), keys, {
      issuer, audience: 'cota-neu-sync', algorithms: ['RS256'], maxTokenAge: '5m',
    })
    if (payload.repository_id !== '1481444679' || payload.ref !== ref || payload.workflow_ref !== workflow ||
        !['schedule', 'workflow_dispatch'].includes(String(payload.event_name))) throw new Error()
  } catch {
    res.sendStatus(401)
    return
  }
  next()
}, express.json({ limit: '1mb' }), async (req, res) => {
  if (!completeBatch(req.body)) {
    res.sendStatus(400)
    return
  }
  try {
    res.json(req.query.cameras === '1' ? await publishCameras(req.body) : await publish(req.body))
  } catch (error) {
    console.error('Snapshot write failed', error instanceof Error ? error.name : 'unknown')
    res.sendStatus(503)
  }
})
