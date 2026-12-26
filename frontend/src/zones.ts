export type RangeName = 'Pirineus' | 'Alps'
export interface Zone {
  id: string
  range: RangeName | null
  label: string
}

export const zones: Zone[] = [
  { id: 'catalunya', range: 'Pirineus', label: 'Catalunya' },
  { id: 'andorra', range: 'Pirineus', label: 'Andorra' },
  { id: 'arago', range: 'Pirineus', label: 'Aragó' },
  { id: 'navarra', range: 'Pirineus', label: 'Navarra' },
  { id: 'pirineu-frances', range: 'Pirineus', label: 'Pirineu francès' },
  { id: 'alps-francesos', range: 'Alps', label: 'França' },
  { id: 'suissa', range: 'Alps', label: 'Suïssa' },
  { id: 'italia', range: 'Alps', label: 'Itàlia' },
  { id: 'austria', range: 'Alps', label: 'Àustria' },
  { id: 'alemanya', range: 'Alps', label: 'Alemanya' },
  { id: 'eslovenia', range: 'Alps', label: 'Eslovènia' },
  { id: 'liechtenstein', range: 'Alps', label: 'Liechtenstein' },
]

export const groups: Zone[] = [
  { id: 'totes', range: null, label: 'Totes les estacions' },
  { id: 'pirineus', range: 'Pirineus', label: 'Tots els Pirineus' },
  { id: 'alps', range: 'Alps', label: 'Tots els Alps' },
]

export function zoneIds(id: string) {
  const group = groups.find(g => g.id === id)
  return group ? zones.filter(z => !group.range || z.range === group.range).map(z => z.id) : [id]
}

export function initialZone(): Zone {
  let id = new URLSearchParams(location.search).get('zona')
  try { id ??= localStorage.getItem('cota-neu:zona') } catch { /* Optional preference */ }
  return [...groups, ...zones].find(zone => zone.id === id) ?? zones[0]
}

export function selectZone(zone: Zone) {
  const url = new URL(location.href)
  url.searchParams.set('zona', zone.id)
  history.replaceState(null, '', url)
  try { localStorage.setItem('cota-neu:zona', zone.id) } catch { /* URL still records the selection */ }
}
