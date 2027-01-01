import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Expand, Layers, Shrink } from 'lucide-react'

const osm = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
export const baseMaps = {
  standard: {
    name: 'Estàndard',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: osm,
    maxNativeZoom: 19,
  },
  topo: {
    name: 'Topogràfic',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: osm + ', SRTM · <a href="https://opentopomap.org/">OpenTopoMap</a> (CC BY-SA)',
    maxNativeZoom: 17,
  },
  satellite: {
    name: 'Satèl·lit',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '<a href="https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9">Esri World Imagery</a> · Maxar, Earthstar Geographics, GIS User Community',
    maxNativeZoom: 19,
  },
}
export type BaseMap = keyof typeof baseMaps

interface Props {
  layer: BaseMap
  changeLayer: (layer: BaseMap) => void
  children: ReactNode
}

export default function MapFrame({ layer, changeLayer, children }: Props) {
  const frame = useRef<HTMLDivElement>(null)
  const [full, setFull] = useState(false)
  const title = full ? 'Surt de la pantalla completa' : 'Pantalla completa'

  async function toggle() {
    if (full) {
      if (document.fullscreenElement === frame.current) await document.exitFullscreen()
      setFull(false)
      return
    }
    // Older mobile browsers can still expand the map to the entire viewport.
    if (document.fullscreenEnabled && frame.current?.requestFullscreen) {
      try {
        await frame.current.requestFullscreen()
        return
      } catch { /* Use the viewport fallback below. */ }
    }
    setFull(true)
  }

  useEffect(() => {
    const sync = () => setFull(document.fullscreenElement === frame.current)
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])

  useEffect(() => {
    if (!full) return
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.fullscreenElement) setFull(false)
    }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [full])

  return <div ref={frame} className={'map-frame' + (full ? ' map-full' : '')}>
    <div className="map-display">
      <label><Layers size={17} aria-hidden="true"/>
        <select aria-label="Tipus de mapa" value={layer} onChange={e => changeLayer(e.target.value as BaseMap)}>
          {Object.entries(baseMaps).map(([id, item]) => <option key={id} value={id}>{item.name}</option>)}
        </select>
      </label>
      <button type="button" onClick={toggle} title={title} aria-label={title} aria-pressed={full}>
        {full ? <Shrink size={19}/> : <Expand size={19}/>}
      </button>
    </div>
    {children}
  </div>
}
