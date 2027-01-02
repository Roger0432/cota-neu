import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import StationSearch from './StationSearch'
import { compareDayPass } from './DayPass'
import { estimatedDepth, formatDay, formatTime, measure, ratio, snowDepth, type Resort } from './resorts'
import { zones } from './zones'
import { limit, useComparison } from './useComparison'

type Metric = [string, (r: Resort) => ReactNode]

function depth(r: Resort) {
    const estimate = estimatedDepth(r)
    return estimate === null ? snowDepth(r.report) : <>{measure(estimate, 'cm')}<small>Estimat</small></>
}

function opening(r: Resort) {
    if (r.reportStale) return 'Pendent d’actualització'
    if (r.liveCounter) return 'Fora d’horari'
    if (r.report?.status === 'closed') return 'Tancada'
    if (r.report?.status === 'partial') return 'Parcial'
    if (r.report?.status === 'open') return 'Oberta'
    return r.report?.trailsOpen === 0 || r.report?.skiableKmOpen === 0 ? 'Sense pistes' : '—'
}

const snow: Metric[] = [
    ['Estat', opening],
    ['Gruix de neu', depth],
    ['Qualitat', r => r.report?.quality],
    ['Pistes obertes', r => ratio(r.report?.trailsOpen, r.report?.trailsTotal)],
    ['Pistes obertes (%)', r => measure(r.report?.trailPercent, '%')],
    ['Km esquiables', r => measure(r.report?.skiableKmOpen, 'km')],
    ['Remuntadors', r => ratio(r.report?.liftsOpen, r.report?.liftsTotal)],
    ['Domini del part', r => r.report?.scope],
    ['Font del part', r => r.report && <><a href={r.report.source} target="_blank" rel="noopener noreferrer">{r.report.sourceName}</a>
        <small>{r.report.retrieved && 'Consultat el '}{formatTime(r.report.asOf)}</small></>],
]

const weather: Metric[] = [
    ['Temperatura', r => measure(r.report?.observation?.temperature ?? r.weather?.temperature, '°C')],
    ['Vent', r => measure(r.report?.observation?.wind ?? r.weather?.wind, 'km/h')],
    ['Data de la previsió', r => r.weather && formatTime(r.weather.asOf)],
]

export default function Comparison({ resorts, failed, onRetry }: {
    resorts?: Resort[]; failed: boolean; onRetry: () => void
}) {
    const { selected, toggle, clear } = useComparison(true)
    const columns = selected.map(slug => resorts?.find(item => item.slug === slug))
    const dates = [...new Set(columns.flatMap(r => r?.weather?.days.map(d => d.date) ?? []))].sort().slice(0, 5)
    const forecast: Metric[] = dates.map(date => [formatDay(date), r => measure(r.weather?.days.find(day => day.date === date)?.snowfall, 'cm')])
    function group(title: string, rows: Metric[]) {
        const metrics = rows.map(([name, read]) => ({
            name, values: columns.map(r => r ? read(r) : null),
        })).filter(row => row.values.some(v => v != null && v !== '—'))
        if (!metrics.length) return null
        return <tbody>
            <tr><th colSpan={selected.length + 1} className="compare-section">{title}</th></tr>
            {metrics.map(({name, values}) => <tr key={name}>
                <th scope="row">{name}</th>
                {values.map((v, i) => <td key={selected[i]}>{v ?? '—'}</td>)}
            </tr>)}
        </tbody>
    }

    return <section className="container compare-page">
        <div className="compare-title"><h1>Comparador</h1>
            {!!selected.length && <button type="button" onClick={clear}>Buida la selecció</button>}
        </div>
        <p role="status">{selected.length === 0 ? 'Tria fins a tres estacions dels Pirineus o dels Alps.'
            : selected.length === 1 ? 'Afegeix una altra estació per comparar-les.'
            : selected.length === limit ? '3 de 3 estacions · Treu-ne una per canviar-la.' : '2 de 3 estacions'}</p>
        {selected.length < limit && <StationSearch onPick={toggle} exclude={selected}/>}
        {failed && !!selected.length && <button className="external" onClick={onRetry}>Torna-ho a provar</button>}
        {!!selected.length && <>
            <table className="comparison" aria-label="Comparació d’estacions" style={{ '--columns': selected.length } as React.CSSProperties}>
                <thead><tr><th className="sr-only" scope="col">Indicador</th>{selected.map((slug, i) => {
                    const r = columns[i]
                    return <th scope="col" key={slug}>
                        <button type="button" aria-label={'Treu ' + (r?.name ?? slug)} onClick={() => toggle(slug)}><X size={16}/></button>
                        {r ? <><a href={'/estacions/' + slug}>{r.name}</a><small>{zones.find(z => z.id === r.zone)?.label}</small></>
                            : <>{slug}<small>{resorts ? 'No trobada' : failed ? 'Error de càrrega' : 'Carregant…'}</small></>}
                    </th>
                })}</tr></thead>
                {group('Neu i pistes', snow)}
                {group('Temps', weather)}
                {group('Nevada prevista · Open-Meteo', forecast)}
                {group('Forfet d’un dia', [['Adult', compareDayPass]])}
            </table>
            <p>El guió indica una dada no disponible. Els gruixos estimats provenen d’Open-Meteo.</p>
        </>}
    </section>
}
