import { useEffect, useState } from 'react'

const key = 'cota-neu:comparador'
export const limit = 3

function initialSelection(fromUrl: boolean) {
    let list = fromUrl ? new URLSearchParams(location.search).get('estacions') : null
    try { list ??= localStorage.getItem(key) } catch { /* The URL works without storage. */ }
    return [...new Set((list ?? '').split(',').filter(s => /^[a-z0-9-]{1,80}$/.test(s)))].slice(0, limit)
}

export function useComparison(fromUrl = false) {
    const [selected, setSelected] = useState(() => initialSelection(fromUrl))
    const href = '/comparador?estacions=' + selected.join(',')
    useEffect(() => {
        try { localStorage.setItem(key, selected.join(',')) } catch { /* Optional */ }
        if (fromUrl) history.replaceState(null, '', href)
    }, [selected, href, fromUrl])
    function toggle(slug: string) {
        setSelected(items => items.includes(slug) ? items.filter(s => s !== slug)
            : items.length < limit ? [...items, slug] : items)
    }
    return { selected, href, toggle, clear: () => setSelected([]) }
}
