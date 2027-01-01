import { ExternalLink, Ticket } from 'lucide-react'
import { dayPasses, formatComparisonFare, formatFare, passSeason, type DayPass } from './dayPasses'
import type { Resort } from './resorts'

const categories = [
    ['adult', 'Adult'],
    ['youth', 'Jove'],
    ['child', 'Infant'],
    ['senior', 'Sènior'],
] as const

function priceContext(pass: DayPass, name: string) {
    const area = pass.nordic ? 'Esquí nòrdic' : pass.area !== name && pass.area
    const rate = pass.pricing === 'high' ? 'Temporada alta'
        : pass.pricing === 'reference' ? 'Preu orientatiu'
        : Array.isArray(pass.adult) ? 'Segons la data' : null
    return [area, rate].filter(Boolean).join(' · ')
}

function PurchaseLink({ pass, name, compact = false }: { pass: DayPass, name: string, compact?: boolean }) {
    let label = 'Compra el forfet'
    let short = 'Compra'
    if (pass.counterOnly) {
        label = 'Venda a taquilla'
        short = 'Taquilla'
    } else if (pass.withTrain) {
        label = 'Compra amb cremallera'
        if (!compact) label += ' · ' + formatFare(pass, pass.withTrain)
        short = 'Amb tren'
    }
    return <a className={compact ? 'compare-purchase' : 'external'} href={pass.url}
        aria-label={label + ' · ' + name} target="_blank" rel="noopener noreferrer">
        {compact ? short : label} <ExternalLink size={compact ? 13 : 16} aria-hidden="true" />
    </a>
}

export function CardPass({ resort }: { resort: Resort }) {
    const pass = dayPasses[resort.slug]
    if (!pass) return null
    return <p className="card-pass">
        <span><Ticket size={16} aria-hidden="true" />Forfet {pass.nordic && 'nòrdic '}adult · 1 dia</span>
        <strong title={priceContext(pass, resort.name) || undefined}>{pass.pricing === 'reference' && '≈ '}{formatFare(pass)}</strong>
    </p>
}

export function DayPassPanel({ resort }: { resort: Resort }) {
    const pass = dayPasses[resort.slug]
    if (!pass) return null
    const context = priceContext(pass, resort.name)
    return <section className="panel day-pass" aria-labelledby="pass-title">
        <div className="pass-heading">
            <h2 id="pass-title"><Ticket size={21} aria-hidden="true" />Forfet d’un dia</h2>
            <p className="source">
                {pass.source ? <a href={pass.source} target="_blank" rel="noopener noreferrer">Tarifes {passSeason}</a> : passSeason}
                {context && ' · ' + context}
            </p>
        </div>
        <dl className="pass-prices">
            {categories.map(([key, label]) => {
                const fare = pass[key]
                return fare != null && <div key={key} className="metric">
                    <dt>{label}</dt>
                    <dd>{formatFare(pass, fare)}</dd>
                </div>
            })}
        </dl>
        {pass.note && <p className="source pass-note">{pass.note}</p>}
        <PurchaseLink pass={pass} name={resort.name} />
    </section>
}

export function compareDayPass(resort: Resort) {
    const pass = dayPasses[resort.slug]
    if (!pass) return null
    const context = priceContext(pass, resort.name)
    return <>
        <span className="compare-price">{formatComparisonFare(pass)}</span>
        {context && <small>{context}</small>}
        <PurchaseLink pass={pass} name={resort.name} compact />
    </>
}
