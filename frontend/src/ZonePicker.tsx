import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, MapPin } from 'lucide-react'
import { groups, zones, type Zone } from './zones'

export default function ZonePicker({ zone, onZone }: { zone: Zone; onZone: (zone: Zone) => void }) {
    const [open, setOpen] = useState(false)
    const index = groups.findIndex(group => group.range === zone.range)
    const activeGroup = groups[index]
    const root = useRef<HTMLDivElement>(null)
    const button = useRef<HTMLButtonElement>(null)
    useEffect(() => {
        if (!open) return
        const dismiss = (event: PointerEvent) => {
            if (!root.current?.contains(event.target as Node)) setOpen(false)
        }
        document.addEventListener('pointerdown', dismiss)
        return () => document.removeEventListener('pointerdown', dismiss)
    }, [open])
    return <div className="picker" ref={root}
        onBlur={e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}
        onKeyDown={e => { if (e.key === 'Escape') { setOpen(false); button.current?.focus() } }}>
        <button ref={button} className="area" type="button" aria-expanded={open} aria-label={'Canvia de zona · ' + zone.label}
            onClick={() => { setOpen(!open) }}>
            <MapPin size={16}/><span>{zone.label}</span><ChevronDown size={14}/>
        </button>
        {open && <div className="zone-menu">
            <div className="ranges" role="group" aria-label="Serralada">
                <span aria-hidden="true" style={{ transform: `translateX(${index * 100}%)` }} />
                {groups.map(group => <button key={group.id} type="button" aria-pressed={group === activeGroup}
                    title={group.range ? undefined : group.label}
                    aria-label={group.range ?? group.label}
                    onClick={() => { if (group.id !== zone.id) onZone(group) }}>
                    {group.range ?? 'Tots'}
                </button>)}
            </div>
            {zone.range && zones.filter(z => z.range === zone.range).map(z => <button type="button" key={z.id} aria-pressed={z.id === zone.id}
                onClick={() => {
                    setOpen(false)
                    button.current?.focus()
                    onZone(z.id === zone.id ? activeGroup : z)
                }}>{z.label}{zone.id === z.id && <Check size={17}/>}</button>)}
        </div>}
    </div>
}
