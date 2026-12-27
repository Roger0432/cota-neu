import { track } from './AnalyticsConsent'
import { useEffect, useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Search, ArrowUpRight, Plus, X } from 'lucide-react'
import { origin, type Resort } from './resorts'
import { zones } from './zones'

type Entry = Pick<Resort, 'slug' | 'name' | 'region' | 'zone'>
function normalize(text: string) {
    return text.normalize('NFD').toLowerCase().replace(/[\p{Diacritic}\p{P}\s]/gu, '')
}

export default function StationSearch({ onPick, exclude = [], expandOnMobile = false }: {
    onPick?: (slug: string) => void; exclude?: string[]; expandOnMobile?: boolean
}) {
    const [entries, setEntries] = useState<Entry[]>()
    const [error, setError] = useState(false)
    const [query, setQuery] = useState('')
    const [focused, setFocused] = useState(false)
    const input = useRef<HTMLInputElement>(null)
    const toggle = useRef<HTMLButtonElement>(null)
    const shell = useRef<HTMLDivElement>(null)
    const searchId = useId()
    const [expanded, setExpanded] = useState(false)

    useEffect(() => {
        if (!expandOnMobile) return
        const media = window.matchMedia('(max-width: 44rem)')
        const reset = () => { if (!media.matches) setExpanded(false) }
        media.addEventListener('change', reset)
        return () => media.removeEventListener('change', reset)
    }, [expandOnMobile])

    function expandSearch() {
        const rect = toggle.current?.getBoundingClientRect()
        const header = toggle.current?.closest('.site-nav')?.getBoundingClientRect()
        if (rect && header && shell.current) {
            shell.current.style.setProperty('--search-left', Math.max(0, rect.left - header.left) + 'px')
            shell.current.style.setProperty('--search-right', Math.max(0, header.right - rect.right) + 'px')
        }
        // Focus in the same tap event so mobile browsers can open the keyboard.
        flushSync(() => setExpanded(true))
        input.current?.focus()
    }

    function closeSearch() {
        flushSync(() => {
            setExpanded(false)
            setQuery('')
            setFocused(false)
        })
        toggle.current?.focus()
    }
    useEffect(() => {
        if (!focused || entries) return
        const controller = new AbortController()
        setError(false)
        fetch(origin + '/api/stations', { signal: controller.signal }).then(async response => {
            if (!response.ok) throw new Error()
            setEntries((await response.json()).stations)
        }).catch(() => { if (!controller.signal.aborted) setError(true) })
        return () => controller.abort()
    }, [focused, entries])

    const needle = normalize(query)
    const matches = entries?.flatMap(entry => {
        if (exclude.includes(entry.slug)) return []
        const zone = zones.find(z => z.id === entry.zone)!
        const name = normalize(entry.name)
        const rank = name.startsWith(needle) ? 0 : name.includes(needle) || normalize(entry.slug).includes(needle) ? 1 : 2
        if (rank === 2 && ![entry.region, zone.label, zone.range ?? ''].some(s => normalize(s).includes(needle))) return []
        return [{ ...entry, rank, label: zone.label }]
    }).sort((a,b) => a.rank - b.rank || a.name.localeCompare(b.name, 'ca'))
    const open = focused && (!!needle || !!onPick)
    return <div className={'station-search' + (expandOnMobile ? ' station-search--expandable' : '') + (expanded ? ' station-search--expanded' : '')}
        role="search" onFocus={e => { if (!toggle.current?.contains(e.target)) setFocused(true) }}
        onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false) }}
        onKeyDown={e => {
            if (e.key === 'Escape') {
                if (expanded) { e.preventDefault(); closeSearch(); return }
                setQuery(''); input.current?.focus(); setFocused(false)
            }
            if (!open || !matches?.length) return
            const links = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('.matches a, .matches button'))
            const index = links.findIndex(link => link === e.target)
            if (e.key === 'Enter' && e.target === input.current) links[0]?.click()
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault()
                const next = index + (e.key === 'ArrowDown' ? 1 : -1)
                if (next < 0) input.current?.focus()
                else links[next]?.focus()
            }
        }}>
        {expandOnMobile && <button ref={toggle} type="button" className="mobile-search-toggle"
            aria-label="Obre la cerca" aria-expanded={expanded} aria-controls={searchId} onClick={expandSearch}>
            <Search size={21} aria-hidden="true"/>
        </button>}
        <div className="search-shell" ref={shell} id={searchId}>
            <label className="search"><Search size={18} aria-hidden="true"/>
                <input ref={input} type="search" autoComplete="off" placeholder={onPick ? 'Afegeix una estació' : 'Cerca estacions'}
                    aria-label={onPick ? 'Afegeix una estació al comparador' : 'Cerca a totes les estacions'}
                    value={query} onClick={() => setFocused(true)} onChange={e => { setFocused(true); setQuery(e.target.value) }} />
            </label>
            {expandOnMobile && <button type="button" className="mobile-search-close" aria-label="Tanca la cerca" onClick={closeSearch}>
                <X size={21} aria-hidden="true"/>
            </button>}
        </div>
        {open && <div className="matches">
            <p role="status">{error ? 'No s’ha pogut carregar la cerca' : !matches ? 'Cercant…' : !matches.length ? 'Cap estació trobada' :
                matches.length === 1 ? '1 estació' : matches.length + ' estacions'}</p>
            {matches?.map(entry => {
                const label = <span><strong>{entry.name}</strong><small>{entry.region} · {entry.label}</small></span>
                return onPick ? <button key={entry.slug} type="button" onClick={() => {
                    setQuery('')
                    setFocused(false)
                    track('search_resort', { resort: entry.slug })
                    onPick(entry.slug)
                }}>{label}<Plus size={18}/></button>
                    : <a key={entry.slug} onClick={() => track('search_resort', { resort: entry.slug })} href={'/estacions/' + entry.slug}>{label}<ArrowUpRight size={17}/></a>
            })}
        </div>}
    </div>
}
