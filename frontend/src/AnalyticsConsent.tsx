import { useEffect, useState } from 'react'
import './analytics.css'

const id = 'G-JHGDS9C3QH'
const production = import.meta.env.PROD && location.hostname === 'cota-neu.vercel.app'
const key = 'cota-neu:ga4'
let started = false
const layer = window as Window & { dataLayer?: IArguments[] }

function gtag(..._args: unknown[]) {
    ;(layer.dataLayer ??= []).push(arguments)
}

export function track(event: string, params: Record<string, string> = {}) {
    if (started) gtag('event', event, params)
}

function start() {
    if (started || !production) return
    started = true
    gtag('consent', 'default', {
        analytics_storage: 'granted', ad_storage: 'denied',
        ad_user_data: 'denied', ad_personalization: 'denied'
    })
    gtag('js', new Date())
    gtag('config', id, {
        cookie_domain: location.hostname,
        allow_google_signals: false,
        page_location: location.origin + location.pathname
    })
    const script = document.createElement('script')
    script.async = true
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id
    document.head.append(script)
}

function preference() {
    try { return localStorage.getItem(key) } catch { return null }
}

export function AnalyticsConsent({ resort, map }: { resort?: string, map: boolean }) {
    const [choice, setChoice] = useState(preference)
    const [open, setOpen] = useState(!choice)
    const [viewed, setViewed] = useState(false)

    useEffect(() => {
        if (choice !== 'yes' || !production) return
        start()
    }, [choice])

    useEffect(() => {
        if (choice !== 'yes' || viewed || !(resort || map)) return
        if (resort) track('view_resort', { resort })
        else track('view_map')
        setViewed(true)
    }, [choice, viewed, resort, map])

    function choose(value: string) {
        try { localStorage.setItem(key, value) } catch { /* Session only */ }
        setChoice(value)
        setOpen(false)
        if (value === 'no' && started) {
            started = false
            Reflect.set(window, 'ga-disable-' + id, true)
            for (const name of ['_ga', '_ga_' + id.slice(2)]) {
                document.cookie = name + '=; Max-Age=0; Path=/; Domain=' + location.hostname
            }
            location.reload()
        }
    }

    if (!production) return null
    return <>
        <button className="ga-settings" onClick={() => setOpen(true)}>Preferències de galetes</button>
        {open && <section className="ga-panel" aria-label="Galetes analítiques">
            <h2>Galetes analítiques</h2>
            <p>Amb el teu permís, fem servir Google Analytics per mesurar les visites i saber quines estacions i funcions consultes. Pots canviar la decisió al peu de pàgina. <a href="https://policies.google.com/technologies/partner-sites?hl=ca" target="_blank" rel="noreferrer">Com tracta Google les dades</a></p>
            <div>
                <button onClick={() => choose('no')}>Rebutja</button>
                <button onClick={() => choose('yes')}>Accepta</button>
            </div>
        </section>}
    </>
}
