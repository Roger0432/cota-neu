import { useEffect, useMemo, useState } from 'react'
import { useMapOrigin } from './useMapOrigin'
import { Car, Check, ChevronRight, Columns3, LocateFixed, Plus, SlidersHorizontal, X } from 'lucide-react'
import { zoneIds, type Zone } from './zones'
import { measure, snowDepth, type MapStation } from './resorts'
import { band, emptyFilters, horizons, mapData, matches, modes, orderBy, type Hours, type Mode, type Row } from './mapData'
import { limit, useComparison } from './useComparison'
import StationMap, { label } from './StationMap'
import './map.css'

const numericFilters = {
  depth: 'Gruix mínim (cm)',
  trails: 'Mínim de pistes (%)',
  km: 'Mínim de km oberts',
  fare: 'Preu màxim',
  snow: 'Nevada mínima (cm)',
  distance: 'Distància màx. (km)',
  drive: 'Trajecte màxim (min)',
} as const

function currentHour() {
  return Math.floor(Date.now() / 3600000) * 3600
}

export default function MapPage({ resorts, zone }: { zone: Zone; resorts: MapStation[] }) {
  const [mode, setMode] = useState<Mode>('depth')
  const [hours, setHours] = useState<Hours>(24)
  const [hour, setHour] = useState(currentHour)
  const [filters, setFilters] = useState(emptyFilters)
  const [expanded, setExpanded] = useState(false)
  const { location, times, busy, error, picking, setPicking, locate, route, clear } = useMapOrigin(resorts,
    () => setFilters(old => ({ ...old, distance: '', drive: '' })), () => setMode('distance'))
  const { selected, toggle, href } = useComparison()

  useEffect(() => {
    const timer = setInterval(() => setHour(currentHour()), 60000)
    return () => clearInterval(timer)
  }, [])

  function changeMode(next: Mode) {
    setPicking(false)
    setMode(next)
  }

  function toggleLocation() {
    if (location) {
      clear()
      if (mode === 'distance' || mode === 'drive') setMode('depth')
    } else {
      locate(false)
    }
  }

  const stations = useMemo(() => {
    const ids = zoneIds(zone.id)
    return resorts.filter(s => ids.includes(s.zone) && Number.isFinite(s.latitude) && Number.isFinite(s.longitude))
      .map(s => mapData(s, hour, hours, location ? location.distanceTo([s.latitude, s.longitude]) / 1000 : null, times?.get(s.slug)))
  }, [zone, resorts, hour, hours, location, times])
  const rows = useMemo(() => stations.filter(r => matches(r, filters)).sort(orderBy(mode)), [stations, filters, mode])
  const count = Object.entries(filters).filter(([key, value]) => key !== 'currency' && value).length
  const { cuts: [low, high], unit } = modes[mode]
  const showHours = mode === 'snow' || !!filters.snow
  const start = new Date(hour * 1000).toLocaleTimeString('ca-ES', { hour: '2-digit', minute: '2-digit' })

  function compare(row: Row, compact = false) {
    const { slug, name } = row.station
    const active = selected.includes(slug)
    const disabled = !active && selected.length >= limit
    const action = active ? 'Treu del comparador' : disabled ? 'Comparador ple' : 'Afegeix al comparador'
    return <button className="map-compare" type="button" aria-pressed={active} disabled={disabled}
      title={action} aria-label={action + ' · ' + name} onClick={() => toggle(slug)}>
      {active ? <Check size={17} /> : <Plus size={17} />}
      {!compact && action}
    </button>
  }

  function detail(row: Row) {
    const { station, values } = row
    return <div className="station-popup">
      <strong>{station.name}</strong>
      <span>{station.region}{values.distance != null && ' · ' + label(row, 'distance')}</span>
      <dl>
        {times && <div><dt>En cotxe</dt><dd>{label(row, 'drive')}{row.drive && ' · ' + measure(row.drive.km, 'km')}</dd></div>}
        <div><dt>Gruix</dt><dd>{row.estimated ? label(row, 'depth') : snowDepth(station.report ?? null)}</dd></div>
        <div><dt>Pistes</dt><dd>{label(row, 'trails')} · {label(row, 'km')}</dd></div>
        <div><dt>Temperatura</dt><dd>{label(row, 'temperature')}</dd></div>
        <div><dt>Nevada · {hours} h</dt><dd>{label(row, 'snow')}</dd></div>
        <div><dt>Forfet adult</dt><dd>{row.price}</dd></div>
      </dl>
      {row.drive?.access && <span>Fins a {row.drive.access}</span>}
      {station.liveCounter && <span>Recompte fora d’horari</span>}
      {station.reportStale && <span>Part pendent d’actualització</span>}
      {compare(row)}
      <a href={'/estacions/' + station.slug}>Veure fitxa <ChevronRight size={14} /></a>
    </div>
  }

  return <section className="container map-page" aria-label="Explora les estacions">
    <div className="map-tools">
      <label className="map-mode"><span>Mostra</span>
        <select aria-label="Dada dels marcadors" value={mode} onChange={e => changeMode(e.target.value as Mode)}>
          {Object.entries(modes).map(([key, item]) =>
            <option key={key} value={key} disabled={key === 'distance' && !location}>{item.name}</option>)}
        </select>
      </label>
      <button type="button" aria-expanded={expanded} aria-controls="map-filters" onClick={() => setExpanded(!expanded)}>
        <SlidersHorizontal size={17}/> Filtres{count > 0 && ' · ' + count}
      </button>
      <button type="button" aria-pressed={mode === 'drive'} onClick={() => changeMode(mode === 'drive' ? 'depth' : 'drive')}>
        <Car size={18}/> Trajecte
      </button>
      <button type="button" aria-pressed={!!location} disabled={!!busy && !location} onClick={toggleLocation}>
        <LocateFixed size={18}/>{location ? 'Treu l’origen' : busy ? 'Un moment…' : 'Ubica’m'}
      </button>
      <span className="map-count" role="status">{rows.length} de {stations.length} estacions</span>
    </div>
    {stations.length > 0 && stations.every(r => !('report' in r.station)) &&
      <p className="notice" role="status">No s’han pogut carregar els parts ni la previsió. Pots consultar les ubicacions i els preus.</p>}
    {mode === 'drive' && <div className="drive-panel">
      <div aria-live="polite">
        <strong>{busy === 'routing' ? 'Calculant els trajectes…' : busy === 'locating' ? 'Obtenint la ubicació…'
          : picking ? 'Marca la sortida al mapa' : times ? 'Temps en cotxe per carretera' : 'Des d’on surts?'}</strong>
        <p>{!times && 'Per calcular les rutes, s’envia el punt aproximat a '}
          <a href="https://project-osrm.org/" target="_blank" rel="noopener noreferrer">OSRM</a>
          {' · '}<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a>
          {' · '}Sense trànsit en directe.
        </p>
      </div>
      {!busy && !picking && !times && <button onClick={() => location ? route(location) : locate(true)}>
        <LocateFixed size={16}/> {location ? 'Calcula des de l’origen' : 'Des d’on soc'}
      </button>}
      {!busy && <button onClick={() => setPicking(!picking)}>
        {picking ? 'Cancel·la' : times ? 'Canvia la sortida' : 'Tria al mapa'}
      </button>}
    </div>}
    {error && !picking && <p className="notice" role="alert">{error}</p>}
    <div className="map-filters" id="map-filters" hidden={!expanded}>
      <div className="map-fields">
        {(Object.keys(numericFilters) as (keyof typeof numericFilters)[]).map(key =>
          <div key={key}>
            <label htmlFor={'min-' + key}>{numericFilters[key]}</label>
            <div className="filter-field">
              <input id={'min-' + key} type="number" inputMode="decimal" min="0" step="any"
                max={key === 'trails' ? 100 : undefined} value={filters[key]}
                disabled={(key === 'distance' && !location) || (key === 'drive' && !times)}
                placeholder={key === 'distance' && !location ? 'Prem Ubica’m' : key === 'drive' && !times ? 'Prem Trajecte' : 'Sense límit'}
                onChange={e => setFilters({ ...filters, [key]: e.target.valueAsNumber < 0 ? '' : e.target.value })}/>
              {key === 'fare' && <select aria-label="Moneda del preu màxim" value={filters.currency}
                onChange={e => setFilters({ ...filters, currency: e.target.value })}>
                <option value="EUR">€</option><option>CHF</option>
              </select>}
            </div>
          </div>)}
      </div>
      <div className="filter-actions">
        <label><input type="checkbox" checked={filters.open} onChange={e => setFilters({ ...filters, open: e.target.checked })}/> Només estacions obertes</label>
        <button type="button" onClick={() => setFilters(emptyFilters)}>Neteja els filtres</button>
      </div>
    </div>
    {showHours && <div className="map-hours" role="group" aria-label="Hores de nevada acumulada">
      {horizons.map(h => <button key={h} type="button" aria-pressed={h === hours} onClick={() => setHours(h)}>{h} h</button>)}
      <span>Des de les {start} · Open-Meteo</span>
    </div>}
    {!!selected.length && <div className="map-selection">
      {selected.map(slug => {
        const name = resorts.find(r => r.slug === slug)?.name ?? slug
        return <button key={slug} onClick={() => toggle(slug)} aria-label={'Treu del comparador · ' + name}>{name} <X size={15}/></button>
      })}
      <a href={href}><Columns3 size={16}/> Compara ({selected.length}/{limit})</a>
    </div>}
    <div className="map-layout">
      <StationMap rows={rows} mode={mode} location={location} title={'Mapa d’estacions · ' + zone.label}
        renderPopup={detail} pickOrigin={picking ? route : undefined} cancelPick={() => setPicking(false)}>
        {!picking && !rows.length && <div className="map-empty" role="status">Cap estació compleix els filtres.
          <button type="button" onClick={() => setFilters(emptyFilters)}>Neteja els filtres</button></div>}
        <div className="map-legend" aria-label="Llegenda">
          <strong>{modes[mode].name}{mode === 'snow' && ' · ' + hours + ' h'} ({unit})</strong>
          <span className="band-low">&lt; {low}</span><span className="band-mid">{low} a &lt; {high}</span>
          <span className="band-high">≥ {high}</span><span className="band-unknown">Sense dades</span>
        </div>
      </StationMap>
      <aside className="map-sidebar" aria-labelledby="map-stations-title">
        <h2 id="map-stations-title">{mode === 'distance' ? 'Més properes' : mode === 'drive' && times ? 'Trajectes més curts' : 'Estacions'}</h2>
        <ul className="map-stations">{rows.map(row => <li key={row.station.slug}>
          <a href={'/estacions/' + row.station.slug}>
            <span><strong>{row.station.name}</strong>
              {mode === 'drive' && row.drive
                ? <small>{row.drive.access ? 'Fins a ' + row.drive.access : row.station.region} · {measure(row.drive.km, 'km')}</small>
                : <small>{row.station.region}{location && mode !== 'distance' && mode !== 'drive' && ' · ' + label(row, 'distance')}</small>}
            </span>
            <b className={'band-' + band(row, mode)}>{label(row, mode)}</b>
          </a>
          {compare(row, true)}
        </li>)}</ul>
      </aside>
    </div>
    <p className="map-note">Els grups mostren la primera estació segons l’ordre de la llista. Prem un marcador amb «+» per veure les altres.
      {(mode === 'depth' || filters.depth) && ' El gruix indica el màxim del part. ≈ indica una estimació d’Open-Meteo.'}
      {(mode === 'fare' || filters.fare) && ' Forfet d’adult d’un dia. ≥ indica el preu mínim. No es converteixen monedes.'}
      {location && ' La distància és en línia recta. El trajecte és per carretera fins a prop de l’estació.'}
    </p>
  </section>
}
