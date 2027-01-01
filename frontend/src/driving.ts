import type { MapStation } from './resorts'

export interface Drive {
  minutes: number
  km: number
  access?: string
}

// Resort pins can be on the slopes, beyond the last public road.
const roadAccess: Partial<Record<string, { longitude: number; latitude: number; access: string }>> = {
  'vall-de-nuria': { longitude: 2.165, latitude: 42.352, access: 'Queralbs · falta el cremallera' },
  zermatt: { longitude: 7.7754, latitude: 46.0677, access: 'Täsch · falta el tren' },
  zugspitze: { longitude: 10.992, latitude: 47.4562, access: 'Eibsee · falta el telefèric' },
}

export function duration(minutes: number | null) {
  if (minutes == null) return '—'
  if (minutes < 60) return minutes + ' min'
  const remainder = minutes % 60
  return Math.floor(minutes / 60) + ' h' + (remainder ? ' ' + remainder + ' min' : '')
}

// Send a single one-to-many request per chosen origin, not one request per pin.
export async function drivingTimes(origin: { lat: number; lng: number }, stations: MapStation[], signal: AbortSignal) {
  const destinations = stations.filter(s => Number.isFinite(s.latitude) && Number.isFinite(s.longitude))
  const points = [origin.lng.toFixed(3) + ',' + origin.lat.toFixed(3),
    ...destinations.map(s => {
      const point = roadAccess[s.slug] ?? s
      return point.longitude + ',' + point.latitude
    })]
  const url = 'https://router.project-osrm.org/table/v1/driving/' + points.join(';')
    + '?sources=0&annotations=duration,distance&skip_waypoints=true'
  const response = await fetch(url, { signal, credentials: 'omit', cache: 'no-store' })
  if (!response.ok) throw new Error('Routing unavailable')
  const result = await response.json()
  const seconds = result.durations?.[0]
  const metres = result.distances?.[0]
  if (result.code !== 'Ok' || seconds?.length !== points.length || metres?.length !== points.length) {
    throw new Error('Invalid routing matrix')
  }
  const times = new Map<string, Drive>()
  destinations.forEach((station, index) => {
    // OSRM includes the origin itself in column zero.
    const time = seconds[index + 1]
    const distance = metres[index + 1]
    if (Number.isFinite(time) && time >= 0 && Number.isFinite(distance) && distance >= 0) {
      const drive: Drive = { minutes: Math.round(time / 60), km: distance / 1000 }
      const access = roadAccess[station.slug]?.access
      if (access) drive.access = access
      times.set(station.slug, drive)
    }
  })
  if (!times.size) throw new Error('No routes found')
  return times
}
