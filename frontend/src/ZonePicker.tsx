import { FilterMenu } from './FilterMenu'
import { Check, ChevronDown, MapPin } from 'lucide-react'
import { groups, zones, type Zone } from './zones'

export default function ZonePicker({ zone, onZone }: { zone: Zone; onZone: (zone: Zone) => void }) {
    const index = groups.findIndex(group => group.range === zone.range)
    const activeGroup = groups[index]
    return <FilterMenu label={'Canvia de zona · ' + zone.label}
        trigger={<><MapPin size={16}/><span>{zone.label}</span><ChevronDown size={14}/></>}>
        {close => <>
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
                    close()
                    onZone(z.id === zone.id ? activeGroup : z)
                }}>{z.label}{zone.id === z.id && <Check size={17}/>}</button>)}
        </>}
    </FilterMenu>
}
