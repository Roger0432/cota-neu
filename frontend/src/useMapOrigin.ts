import { useEffect, useRef, useState } from 'react'
import { latLng, type LatLng } from 'leaflet'
import { drivingTimes, type Drive } from './driving'
import type { MapStation } from './resorts'

export function useMapOrigin(resorts: MapStation[], resetLimits: () => void, showDistance: () => void) {
  const [location, setLocation] = useState<LatLng | null>(null)
  const [times, setTimes] = useState<Map<string, Drive> | null>(null)
  const [busy, setBusy] = useState<'locating' | 'routing' | null>(null)
  const [error, setError] = useState('')
  const [picking, setPicking] = useState(false)
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [])

  function clear() {
    pending.current?.abort()
    setPicking(false)
    setBusy(null)
    setError('')
    setLocation(null)
    setTimes(null)
    resetLimits()
  }

  async function route(point: LatLng) {
    clear()
    setLocation(point)
    setBusy('routing')
    const controller = new AbortController()
    pending.current = controller
    const timeout = setTimeout(() => controller.abort('timeout'), 15000)
    try {
      const result = await drivingTimes(point, resorts, controller.signal)
      if (!controller.signal.aborted) setTimes(result)
    } catch {
      if (!controller.signal.aborted || controller.signal.reason === 'timeout') {
        setError('No s’ha pogut calcular el trajecte. Torna-ho a provar o tria un altre punt de sortida.')
      }
    } finally {
      clearTimeout(timeout)
      if (pending.current === controller) setBusy(null)
    }
  }

  function locate(drive: boolean) {
    if (!navigator.geolocation) {
      setError('Aquest navegador no permet obtenir la ubicació. Pots triar la sortida al mapa.')
      return
    }
    clear()
    setBusy('locating')
    const controller = new AbortController()
    pending.current = controller
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (controller.signal.aborted) return
      setBusy(null)
      const point = latLng(coords.latitude, coords.longitude)
      if (drive) void route(point)
      else {
        setLocation(point)
        showDistance()
      }
    }, reason => {
      if (controller.signal.aborted) return
      setBusy(null)
      setError(reason.code === 1 ? 'Permet l’accés a la ubicació o tria un punt de sortida al mapa per calcular el trajecte.'
        : 'No s’ha pogut obtenir la ubicació. Torna-ho a provar.')
    }, { timeout: 10000, maximumAge: 60000 })
  }

  return { location, times, busy, error, picking, setPicking, locate, route, clear }
}
