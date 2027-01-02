import { drizzle } from 'drizzle-orm/neon-http'
import { sql } from 'drizzle-orm'
import { resorts } from './catalog.js'
import { currentReport } from './reports.js'
import type { listResorts } from './resorts.js'

export type Snapshot = Awaited<ReturnType<typeof listResorts>>[number] & {
  checkedAt?: string
  webcamsCheckedAt?: string
  cameraLinks?: { name: string; url: string }[]
}

const madrid = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid' })

function db() {
  const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL
  if (!url) throw new Error('Missing Neon configuration')
  return drizzle(url)
}

export function mergeSnapshot(item: Snapshot, previous: Snapshot | undefined, now: number): Snapshot {
  // Evening lift counters often drop to zero. Preserve the last daytime
  // report from the same day unless a dated closure is confirmed.
  const day = (date: string) => madrid.format(new Date(date))
  const keepDay = item.liveCounter && item.report?.trailsOpen === 0 && !item.report.status &&
    previous?.report?.trailsOpen && day(previous.report.asOf) === day(item.report.asOf)
  const updated = item.report && !keepDay
  return {
    ...item,
    report: updated ? item.report : previous?.report ?? null,
    checkedAt: updated ? new Date(now).toISOString() : previous?.checkedAt,
    liveCounter: updated ? item.liveCounter : previous?.liveCounter ?? false,
    weather: item.weather ?? previous?.weather ?? null,
    webcams: item.webcams.length ? item.webcams : previous?.webcams ?? [],
    webcamsCheckedAt: item.webcams.length ? new Date(now).toISOString() : previous?.webcamsCheckedAt,
    cameraLinks: item.cameraLinks?.length ? item.cameraLinks : previous?.cameraLinks,
    circuits: item.circuits ?? previous?.circuits,
  }
}

export function present(item: Snapshot, now: number) {
  // Apply the same lifetime on read as on collection, including live counters.
  const report = currentReport(item.report ?? undefined, now)
  const age = now - Date.parse(item.checkedAt ?? '')
  const today = madrid.format(now)
  const days = (item.weather?.days ?? []).filter(day => day.date >= today).slice(0, 5)
  return {
    ...item,
    report,
    liveCounter: !!report && item.liveCounter,
    oldReportDate: !report && item.report ? item.report.asOf : item.oldReportDate,
    reportStale: !!report && !report.closedSeason && (age > 90 * 60000 || madrid.format(Date.parse(report.asOf)) < today),
    weather: item.weather ? { ...item.weather, days } : null,
    weatherStale: !!item.weather && now - Date.parse(item.weather.asOf) > 2 * 3600000,
  }
}

export async function savedResorts() {
  const result = await db().execute<{ data: Snapshot }>(sql`SELECT data FROM resort_snapshots ORDER BY slug`)
  return result.rows.map(row => row.data)
}

export async function publish(items: Snapshot[]) {
  const store = db()
  await store.batch([
    store.execute(sql`CREATE TABLE IF NOT EXISTS resort_snapshots (slug text PRIMARY KEY, data jsonb NOT NULL)`),
    store.execute(sql`CREATE TABLE IF NOT EXISTS snow_history (
      day date, slug text, report jsonb NOT NULL, PRIMARY KEY(day, slug))`),
    store.execute(sql`CREATE TABLE IF NOT EXISTS sync_logs (
      synced_at timestamptz PRIMARY KEY DEFAULT now(), reports integer, forecasts integer, missing jsonb)`),
  ])
  const previous = new Map((await savedResorts()).map(r => [r.slug, r]))
  const now = Date.now()
  const data = items.map(item => mergeSnapshot(item, previous.get(item.slug), now))
  const missing = items.filter(r => !r.report).map(r => r.slug)
  const reports = items.length - missing.length
  const forecasts = items.filter(r => r.weather).length
  if (!reports && !forecasts) throw new Error('No usable data')
  await store.batch([
    store.execute(sql`INSERT INTO resort_snapshots (slug,data)
      SELECT v->>'slug', v FROM jsonb_array_elements(${JSON.stringify(data)}::jsonb) v
      ON CONFLICT (slug) DO UPDATE SET data = excluded.data`),
    store.execute(sql`INSERT INTO snow_history (day,slug,report)
      SELECT (now() AT TIME ZONE 'Europe/Madrid')::date, slug, data->'report'
      FROM resort_snapshots WHERE data->>'checkedAt' = ${new Date(now).toISOString()}
      ON CONFLICT (day,slug) DO UPDATE SET report = excluded.report`),
    store.execute(sql`INSERT INTO sync_logs (reports, forecasts, missing)
      VALUES (${reports}, ${forecasts}, ${JSON.stringify(missing)}::jsonb)`),
    store.execute(sql`DELETE FROM sync_logs WHERE synced_at < now() - interval '90 days'`),
    store.execute(sql`DELETE FROM snow_history WHERE day < current_date - 730`),
  ])
  return { reports, forecasts, missing }
}

export function completeBatch(items: Snapshot[]) {
  return Array.isArray(items) && items.length === resorts.length &&
    resorts.every(r => items.some(i => i?.slug === r.slug && i.zone === r.zone && Array.isArray(i.webcams)))
}

export async function publishCameras(items: Pick<Snapshot, 'slug' | 'webcams' | 'cameraLinks'>[]) {
  // A manual webcam refresh must never advance the timestamp of a snow report.
  if (items.some(r => !r.webcams.length || r.webcams.some(c => !c.previewUrl?.startsWith('https://')))) {
    throw new Error('Incomplete gallery')
  }
  const input = items.map(({ slug, webcams, cameraLinks }) => ({ slug, webcams, cameraLinks: cameraLinks ?? [] }))
  const result = await db().execute(sql`UPDATE resort_snapshots AS s
    SET data = s.data || jsonb_build_object('webcams', entry->'webcams', 'cameraLinks', entry->'cameraLinks',
      'webcamsCheckedAt', now())
    FROM jsonb_array_elements(${JSON.stringify(input)}::jsonb) entry
    WHERE s.slug = entry->>'slug' RETURNING s.slug`)
  return { galleries: result.rows.length }
}
