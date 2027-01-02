import { handleSchedule } from '@vercel/schedules'

const workflow = 'https://api.github.com/repos/Roger0432/cota-neu/actions/workflows/refresh.yml'

// Private schedule/v1beta function. Keep the token and the destination entirely
// server-side. Only the existing GitHub workflow can publish to the database.
export const POST = handleSchedule(async ({ name, scheduledAt }) => {
  if (process.env.VERCEL_ENV !== 'production' || name !== 'station-refresh') return
  const age = Date.now() - scheduledAt.getTime()
  if (age >= 3600000 || age < -60000) return
  const token = process.env.COTA_NEU_ACTIONS_TOKEN?.trim()
  if (!token) {
    console.warn('Station refresh fallback disabled. Set COTA_NEU_ACTIONS_TOKEN in production and redeploy.')
    return
  }

  async function github(path, options) {
    const response = await fetch(workflow + path, {
      ...options, redirect: 'error', signal: AbortSignal.timeout(10000),
      headers: {
        authorization: 'Bearer ' + token, accept: 'application/vnd.github+json',
        'content-type': 'application/json', 'user-agent': 'cota-neu-schedule',
      },
    })
    if (!response.ok) throw new Error('GitHub Actions returned HTTP ' + response.status)
    return response
  }

  // Avoid repeating a full collection if GitHub already ran it for this slot.
  const runs = await github('/runs?branch=main&per_page=10')
  const { workflow_runs } = await runs.json()
  if (workflow_runs.some(run => run.display_title !== 'Refresh cameras only' &&
    Date.parse(run.created_at) >= scheduledAt.getTime() - 10 * 60000 &&
    (run.status !== 'completed' || run.conclusion === 'success'))) return

  await github('/dispatches', { method: 'POST', body: JSON.stringify({ ref: 'main' }) })
  console.log('Requested station refresh for', scheduledAt.toISOString())
})
