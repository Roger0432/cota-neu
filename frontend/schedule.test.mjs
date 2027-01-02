import assert from 'node:assert/strict'
import test from 'node:test'
import { POST } from './api/station-refresh.js'
import config from './vercel.json' with { type: 'json' }

const scheduledAt = '2027-01-02T06:17:00Z'
const request = () => new Request('https://example.test', {
  method: 'POST',
  headers: {
    'ce-specversion': '1.0', 'ce-type': 'com.vercel.schedule.v1beta',
    'ce-source': 'test', 'ce-id': 'test', 'ce-vssscheduledat': scheduledAt,
    'ce-vssscheduleid': 'test', 'ce-vssschedulename': 'station-refresh',
    'ce-vssnamespace': 'default', 'ce-vssschedulesource': 'static', 'ce-vssexpression': '17 7-18 * * *',
  },
})

test('Without production credentials the fallback makes no GitHub requests', async t => {
  const original = process.env
  process.env = { ...original, VERCEL_ENV: 'production' }
  delete process.env.COTA_NEU_ACTIONS_TOKEN
  t.after(() => { process.env = original })
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse(scheduledAt) + 600000 })
  const warning = t.mock.method(console, 'warn', () => {})
  const requestGitHub = t.mock.method(globalThis, 'fetch', () => assert.fail('Unexpected GitHub request'))
  assert.equal((await POST(request())).status, 200)
  assert.equal(requestGitHub.mock.callCount(), 0)
  assert.equal(warning.mock.callCount(), 1)
})

test('Private schedule dispatches only a missing full refresh on main', async t => {
  const target = config.schedules['station-refresh']
  assert.equal(target.timezone, 'Europe/Madrid')
  assert.equal(target.schedule, '17 7-18 * * *')
  assert.deepEqual(config.functions[target.function + '.js'].experimentalTriggers, [{ type: 'schedule/v1beta' }])
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse(scheduledAt) + 600000 })
  const original = process.env
  process.env = { ...original, VERCEL_ENV: 'preview', COTA_NEU_ACTIONS_TOKEN: 'test' }
  t.after(() => { process.env = original })
  let latest = { status: 'completed', conclusion: 'success', created_at: scheduledAt }
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(init.headers.authorization, 'Bearer test')
    assert.equal(init.redirect, 'error')
    calls.push(url)
    if (init.method === 'POST') {
      assert.equal(url, 'https://api.github.com/repos/Roger0432/cota-neu/actions/workflows/refresh.yml/dispatches')
      assert.deepEqual(JSON.parse(init.body), { ref: 'main' })
      return new Response(null, { status: 204 })
    }
    return Response.json({ workflow_runs: [latest] })
  })
  await POST(request())
  process.env.VERCEL_ENV = 'production'
  assert.equal((await POST(new Request('https://example.test'))).status, 400)
  assert.equal(calls.length, 0)
  await POST(request())
  assert.equal(calls.length, 1)
  latest = { ...latest, display_title: 'Refresh cameras only' }
  await POST(request())
  assert.equal(calls.length, 3)
  latest = { ...latest, display_title: 'Refresh station data', conclusion: 'failure' }
  await POST(request())
  assert.equal(calls.length, 5)
  t.mock.timers.tick(3600000)
  await POST(request())
  assert.equal(calls.length, 5)
})
