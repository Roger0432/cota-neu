import { dayPasses, formatComparisonFare } from './dayPasses.ts'
import type { Drive } from './driving'
import type { MapStation } from './resorts'

export const modes = {
  depth: { name: 'Gruix de neu', unit: 'cm', cuts: [30, 80] },
  trails: { name: 'Pistes obertes', unit: '%', cuts: [40, 80] },
  km: { name: 'Km oberts', unit: 'km', cuts: [20, 70] },
  fare: { name: 'Forfet adult', unit: '€ / CHF', cuts: [40, 65] },
  temperature: { name: 'Temperatura', unit: '°C', cuts: [-5, 0] },
  snow: { name: 'Nevada prevista', unit: 'cm', cuts: [5, 15] },
  drive: { name: 'Temps en cotxe', unit: 'min', cuts: [90, 180] },
  distance: { name: 'Distància', unit: 'km', cuts: [50, 150] },
}
export type Mode = keyof typeof modes
export const horizons = [24, 48, 72] as const
export type Hours = typeof horizons[number]
export const emptyFilters = {
  open: false, depth: '', trails: '', km: '', fare: '', currency: 'EUR', distance: '', drive: '', snow: '',
}
export type Filters = typeof emptyFilters

// Each value covers the hour ending at its timestamp. Count complete forecast
// hours starting at the current clock hour, even across a DST change.
export function accumulation(series: NonNullable<MapStation['weather']>['hourlySnow'], hour: number, hours: Hours) {
  if (!series) return null
  const start = (hour - series.firstEnd) / 3600 + 1
  if (!Number.isInteger(start) || start < 0 || start + hours > series.cm.length) return null
  let sum = 0
  for (let i = start; i < start + hours; i++) {
    const value = series.cm[i]
    if (value == null || !Number.isFinite(value)) return null
    sum += value
  }
  return Math.round(sum * 10) / 10
}

export function mapData(station: MapStation, hour: number, hours: Hours, distance: number | null, drive?: Drive) {
  const { report, weather, slug } = station
  const pass = dayPasses[slug]
  const fare = Array.isArray(pass?.adult) ? pass.adult[0] : pass?.adult
  const closed = report?.status === 'closed' || !!report?.closedSeason
  const open = !station.liveCounter && !station.reportStale && !closed && (report?.status === 'open' || report?.status === 'partial'
    || (report?.trailsOpen ?? 0) > 0 || (report?.skiableKmOpen ?? 0) > 0)
  const reported = report?.snowMax ?? report?.snowMin
  const estimated = reported == null && !station.weatherStale && weather?.snowDepthCm != null
  const values = {
    depth: reported ?? (estimated ? weather.snowDepthCm : null),
    trails: closed ? 0 : report?.trailPercent ?? (report?.trailsTotal && report.trailsOpen != null
      ? 100 * report.trailsOpen / report.trailsTotal : null),
    km: closed ? 0 : report?.skiableKmOpen ?? null,
    fare: fare ?? null,
    temperature: report?.observation?.temperature ?? weather?.temperature ?? null,
    snow: accumulation(weather?.hourlySnow, hour, hours),
    distance,
    drive: drive?.minutes ?? null,
  }
  return { station, values, drive, open, estimated, currency: pass?.currency ?? 'EUR', price: pass ? formatComparisonFare(pass) : '—' }
}

export type Row = ReturnType<typeof mapData>
export function matches(row: Row, filters: Filters) {
  if (filters.open && !row.open) return false
  if (filters.fare && row.currency !== filters.currency) return false
  return (['depth', 'trails', 'km', 'fare', 'distance', 'drive', 'snow'] as const).every(key => {
    if (!filters[key]) return true
    const value = row.values[key]
    if (value == null) return false
    return key === 'fare' || key === 'distance' || key === 'drive' ? value <= Number(filters[key]) : value >= Number(filters[key])
  })
}

export function orderBy(mode: Mode) {
  return (a: Row, b: Row) => {
    const first = a.values[mode], second = b.values[mode]
    if (first == null || second == null) return Number(first == null) - Number(second == null)
    if (mode === 'fare' && a.currency !== b.currency) return a.currency === 'EUR' ? -1 : 1
    const ascending = mode === 'fare' || mode === 'distance' || mode === 'drive' || mode === 'temperature'
    return (ascending ? first - second : second - first) || a.station.name.localeCompare(b.station.name, 'ca')
  }
}

export function band(row: Row, mode: Mode) {
  const value = row.values[mode]
  const [low, high] = modes[mode].cuts
  return value == null ? 'unknown' : value < low ? 'low' : value < high ? 'mid' : 'high'
}
