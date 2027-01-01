import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Maximize } from 'lucide-react'
import { createPortal } from 'react-dom'
import { circleMarker, control, divIcon, latLng, latLngBounds, layerGroup, map, marker, point, popup, tileLayer, type LatLng, type Map as LeafletMap } from 'leaflet'
import { band, modes, type Mode, type Row } from './mapData'
import { measure } from './resorts'
import 'leaflet/dist/leaflet.css'

export function label(row: Row, mode: Mode) {
  if (mode === 'fare') return row.price.replace('Des de ', '≥ ')
  const estimate = mode === 'depth' && row.estimated
  return (estimate ? '≈ ' : '') + measure(row.values[mode], modes[mode].unit)
}

function position(row: Row) {
  return latLng(row.station.latitude, row.station.longitude)
}

// At low zoom, group overlapping labels. Clicking a group zooms to its members.
function drawPins(instance: LeafletMap, rows: Row[], mode: Mode, select: (row: Row) => void) {
  const spacing = mode === 'fare' || mode === 'distance' ? 110 : 85
  const pins = layerGroup().addTo(instance)
  function redraw() {
    pins.clearLayers()
    const groups: { x: number; y: number; members: Row[] }[] = []
    for (const row of rows) {
      const { x, y } = instance.project(position(row))
      const near = groups.find(g => Math.abs(x - g.x) < spacing && Math.abs(y - g.y) < 47)
      if (near && instance.getZoom() < 19) near.members.push(row)
      else groups.push({ x, y, members: [row] })
    }
    for (const { members } of groups) {
      const row = members[0]
      const multiple = members.length > 1
      const description = `${row.station.name} · ${modes[mode].name}: ${label(row, mode)}`
      const title = multiple ? `${description} · Amplia el grup de ${members.length} estacions` : description
      const content = document.createElement('span')
      content.textContent = label(row, mode)
      if (multiple) {
        const badge = document.createElement('b')
        badge.textContent = '+' + (members.length - 1)
        content.append(badge)
      }
      const icon = divIcon({
        className: 'station-pin band-' + band(row, mode) + (multiple ? ' pin-group' : ''),
        html: content, iconSize: [32, 32],
      })
      const pin = marker(position(row), { icon, title, riseOnHover: true }).addTo(pins)
      pin.getElement()?.setAttribute('aria-label', title)
      pin.on('click', () => {
        if (!multiple) return select(row)
        const bounds = latLngBounds(members.map(position))
        const zoom = Math.max(instance.getZoom() + 1, instance.getBoundsZoom(bounds, false, point(110, 110)))
        instance.setView(bounds.getCenter(), Math.min(zoom, 19))
      })
    }
  }
  redraw()
  instance.on('zoomend', redraw)
  return () => {
    instance.off('zoomend', redraw)
    pins.remove()
  }
}

interface Props {
  rows: Row[]
  mode: Mode
  location: LatLng | null
  title: string
  renderPopup: (row: Row) => ReactNode
}

export default function StationMap({ rows, mode, location, title, renderPopup }: Props) {
  const element = useRef<HTMLDivElement>(null)
  const instance = useRef<LeafletMap | null>(null)
  const [selected, select] = useState<Row | null>(null)
  const [container] = useState(() => document.createElement('div'))
  const boundsKey = rows.map(r => r.station.slug).sort().join(',')
  const origin = mode === 'distance' ? location : null

  function fit(includeLocation: boolean) {
    const view = instance.current!
    if (!rows.length) {
      if (!view.getZoom()) view.setView([45, 6], 5)
      return
    }
    const bounds = latLngBounds(rows.map(position))
    if (includeLocation && origin) bounds.extend(origin)
    view.fitBounds(bounds, { padding: [50, 55], maxZoom: 12, animate: false })
  }

  useEffect(() => {
    const view = map(element.current!, { zoomControl: false, zoomSnap: .5 })
    instance.current = view
    control.zoom({ position: 'topright' }).addTo(view)
    tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(view)
    return () => {
      view.remove()
      instance.current = null
    }
  }, [])

  useEffect(() => {
    const view = instance.current!
    fit(true)
    let width = element.current!.clientWidth
    const resize = new ResizeObserver(() => {
      view.invalidateSize()
      if (width !== element.current!.clientWidth) {
        width = element.current!.clientWidth
        fit(true)
      }
    })
    resize.observe(element.current!)
    return () => resize.disconnect()
  }, [boundsKey, origin])

  useEffect(() => {
    select(null)
    return drawPins(instance.current!, rows, mode, select)
  }, [rows, mode])

  useEffect(() => {
    if (!location) return
    const dot = circleMarker(location, { radius: 8, fillOpacity: 1, fillColor: '#187bea', weight: 3, color: 'white' })
      .bindTooltip('La teva ubicació').addTo(instance.current!)
    return () => { dot.remove() }
  }, [location])

  useEffect(() => {
    if (!selected) return
    const detail = popup({ offset: [0, -16], maxWidth: 250, autoPanPadding: [18, 18] })
      .setLatLng(position(selected)).setContent(container).openOn(instance.current!)
    const close = () => select(null)
    detail.on('remove', close)
    return () => {
      detail.off('remove', close)
      detail.remove()
    }
  }, [selected, container])

  return <>
    <div ref={element} className="map-canvas" role="region" aria-label={title} />
    <button className="map-fit" type="button" aria-label="Enquadra les estacions" title="Enquadra les estacions"
      onClick={() => { select(null); fit(false) }}><Maximize size={17} /></button>
    {selected && createPortal(renderPopup(selected), container)}
  </>
}
