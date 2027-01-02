import type { Resort, Webcam } from './resorts'

const madrid = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid' })
const hour = 3600000

// CDN responses and sessionStorage can cross midnight, even during a failed reload.
export function resortAt(item: Resort, now: number): Resort {
  const today = madrid.format(now)
  let report = item.report
  let oldReportDate = item.oldReportDate
  if (report && !report.closedSeason) {
    const elapsed = now - Date.parse(report.asOf)
    if (report.asOf.length === 10 ? report.asOf !== today : elapsed > (report.retrieved ? hour : 36 * hour)) {
      oldReportDate = report.asOf
      report = null
    }
  }
  const reportStale = !!report && !report.closedSeason && (!!item.reportStale ||
    now - Date.parse(item.checkedAt ?? '') > 90 * 60000 || madrid.format(Date.parse(report.asOf)) < today)
  if (reportStale && report?.observation) report = { ...report, observation: null }

  const weather = item.weather
  const weatherStale = !!weather && (item.weatherStale || now - Date.parse(weather.asOf) > 2 * hour)
  return {
    ...item, report, oldReportDate, reportStale, liveCounter: !!report && item.liveCounter, weatherStale,
    weather: weather && {
      ...weather,
      // Future forecasts can still be useful after current conditions expire.
      ...(weatherStale ? { temperature: null, wind: null, code: null, snowDepthCm: null } : {}),
      days: weather.days.filter(day => day.date >= today).slice(0, 5),
    },
  }
}

export function cameraPreview(camera: Webcam) {
  const { previewUrl, version } = camera
  if (!previewUrl || !version || camera.savedAt || camera.capturedAt) return previewUrl
  const url = new URL(previewUrl)
  // Keep provider-specific cache keys and signed URLs intact.
  for (const key of url.searchParams.keys()) {
    if (key !== 'design' && key !== 'dcsdesign') return previewUrl
  }
  url.searchParams.set('cn', version)
  return url.href
}
