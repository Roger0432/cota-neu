import { zoneIds } from './zones'
export interface WeatherDay {
  date: string
  minTemperature: number | null
  maxTemperature: number | null
  wind: number | null
  snowfall: number | null
  code: number | null
}

export interface Webcam {
  name: string
  url: string
  previewUrl: string | null
  capturedAt?: string
  savedAt?: string
  provider?: string
}

export interface Resort {
  slug: string
  name: string
  region: string
  zone: string
  circuits?: { name: string; km: number }[]
  latitude: number
  longitude: number
  website: string
  trailMapProvider?: string
  mapSectors?: { id: string; name: string }[]
  trailMapFormat: 'pdf' | 'jpg' | 'png' | 'webp' | null
  weather: {
    snowDepthCm: number | null
    asOf: string
    elevation: number | null
    temperature: number | null
    wind: number | null
    code: number | null
    days: WeatherDay[]
    hourlySnow?: { firstEnd: number; cm: (number | null)[] }
  } | null
  liveCounter?: boolean
  weatherStale: boolean
  report: {
    source: string
    sourceName: string
    retrieved: boolean
    scope: string | null
    closedSeason: string | null
    observation: { temperature: number; wind: number | null; elevation: number | null } | null
    asOf: string
    status: 'open' | 'partial' | 'closed' | null
    snowMin: number | null
    snowMax: number | null
    quality: string | null
    trailsOpen: number | null
    trailsTotal: number | null
    skiableKmOpen: number | null
    skiableKmTotal: number | null
    liftsOpen: number | null
    liftsTotal: number | null
    trailPercent: number | null
    liftPercent: number | null
  } | null
  oldReportDate: string | null
  cameraLinks?: { name: string; url: string }[]
  webcams: Webcam[]
}

export const origin = (import.meta.env.VITE_API_ORIGIN ?? '').replace(/\/$/, '')
export type MapStation = Pick<Resort, 'slug' | 'name' | 'region' | 'zone' | 'latitude' | 'longitude'>
  & Partial<Pick<Resort, 'report' | 'weather' | 'weatherStale' | 'liveCounter'>>

export async function fetchMapStations(signal: AbortSignal): Promise<MapStation[]> {
  // Keep the basic map available if the live snapshot is unavailable.
  try {
    const resorts = await fetchResorts(undefined, 'totes', signal)
    if (resorts?.length) return resorts
  } catch (error) {
    if (signal.aborted) throw error
  }
  const response = await fetch(origin + '/api/stations', { signal })
  if (!response.ok) throw new Error('Station catalogue unavailable')
  return (await response.json()).stations
}

export function trailMapUrl(slug: string, sector?: string, preview = false) {
  const params = new URLSearchParams()
  if (sector) params.set('sector', sector)
  if (preview) params.set('preview', '1')
  return `${origin}/api/resorts/${encodeURIComponent(slug)}/trail-map` + (params.size ? '?' + params : '')
}

export async function fetchResorts(slug: string | undefined, zone: string, signal: AbortSignal): Promise<Resort[] | null> {
  if (slug && zone !== 'comparador') {
    const response = await fetch(origin + '/api/resorts/' + encodeURIComponent(slug), { signal })
    if (response.status === 404) return null
    if (!response.ok) throw new Error('Station data unavailable')
    return [(await response.json()).resort]
  }
  const key = 'cota-neu:v7:' + origin
  let all: Resort[] | undefined
  try {
    const cached = JSON.parse(sessionStorage.getItem(key) ?? 'null')
    if (cached?.expires > Date.now()) all = cached.resorts
  } catch { /* Optional cache */ }
  if (!all) {
    const response = await fetch(origin + '/api/resorts?zone=totes&view=list', { signal })
    if (!response.ok) throw new Error('Station data unavailable')
    const body: { resorts: Resort[] } = await response.json()
    all = body.resorts
    try {
      sessionStorage.setItem(key, JSON.stringify({ expires: Date.now() + 180000, resorts: all }))
    } catch { /* Optional cache */ }
  }
  if (slug) {
    const resort = all.find(item => item.slug === slug)
    return resort ? [resort] : null
  }
  const ids = zoneIds(zone)
  return all.filter(item => ids.includes(item.zone))
}

const numberFormat = new Intl.NumberFormat('ca-ES', { maximumFractionDigits: 1 })
const dateFormat = new Intl.DateTimeFormat('ca-ES', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'Europe/Madrid',
})
const dayFormat = new Intl.DateTimeFormat('ca-ES', {
  weekday: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})

export function measure(value: number | null | undefined, unit: string): string {
  return value == null ? '—' : `${numberFormat.format(value)}${unit && unit !== '°' ? ' ' : ''}${unit}`
}

export function ratio(open: number | null | undefined, total: number | null | undefined, unit = ''): string {
  if (open == null) return '—'
  if (total == null) return measure(open, unit)
  return `${numberFormat.format(open)} / ${numberFormat.format(total)}${unit ? ` ${unit}` : ''}`
}

export function estimatedDepth(resort: Resort) {
  if (resort.report?.snowMin != null || resort.report?.snowMax != null || resort.weatherStale) return null
  return resort.weather?.snowDepthCm ?? null
}

export function snowDepth(report: Resort['report']): string {
  if (!report) return '—'
  const { snowMin, snowMax } = report
  if (snowMin === null || snowMax === null || snowMin === snowMax) return measure(snowMax ?? snowMin, 'cm')
  return `${numberFormat.format(snowMin)}–${numberFormat.format(snowMax)} cm`
}

export function formatTime(value: string) {
  if (value.length === 10) return new Date(value).toLocaleDateString('ca-ES', { timeZone: 'UTC' })
  return dateFormat.format(new Date(value))
}

export function formatDay(date: string) {
  return dayFormat.format(new Date(date + 'T12:00:00Z'))
}
