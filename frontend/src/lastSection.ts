const key = 'cota-neu-section='

// Only a fresh visit to the bare home URL should resume a previous section.
export function restoreSection() {
    if (location.pathname !== '/' || location.search || location.hash) return
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
    if (navigation?.type === 'back_forward') return
    try {
        const cookie = document.cookie.split('; ').find(item => item.startsWith(key))
        if (!cookie) return
        const route = decodeURIComponent(cookie.slice(key.length))
        if (/^(?:\/mapa\?zona=[a-z-]+|\/comparador|\/estacions\/[a-z0-9-]+|\/\?zona=[a-z-]+)$/.test(route)) {
            history.replaceState(null, '', route)
        }
    } catch { /* Cookies may be disabled or malformed. */ }
}

export function rememberSection(route: string) {
    function save() {
        try {
            document.cookie = key + encodeURIComponent(route) + '; Path=/; Max-Age=2592000; SameSite=Lax'
        } catch { /* Navigation still works without cookies. */ }
    }
    save()
    document.addEventListener('visibilitychange', save)
    window.addEventListener('pageshow', save)
    return () => {
        document.removeEventListener('visibilitychange', save)
        window.removeEventListener('pageshow', save)
    }
}
