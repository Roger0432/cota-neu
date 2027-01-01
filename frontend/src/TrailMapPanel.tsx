import { useEffect, useRef, useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { trailMapUrl, type Resort } from './resorts'

function MapPreview({ resort, sector }: { resort: Resort, sector?: string }) {
    const canvas = useRef<HTMLCanvasElement>(null)
    const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
    const pdf = resort.trailMapFormat === 'pdf'
    const url = trailMapUrl(resort.slug, sector)
    const label = 'Plànol de pistes de ' + resort.name

    useEffect(() => {
        const target = canvas.current
        if (!target) return
        let disposed = false
        let task: import('pdfjs-dist').PDFDocumentLoadingTask | undefined

        async function renderFirstPage(surface: HTMLCanvasElement) {
            const [pdfjs, worker] = await Promise.all([
                import('pdfjs-dist'),
                import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
            ])
            if (disposed) return
            pdfjs.GlobalWorkerOptions.workerSrc = worker.default
            task = pdfjs.getDocument({
                url: trailMapUrl(resort.slug, sector, true),
                wasmUrl: '/pdfjs/wasm/',
                iccUrl: '/pdfjs/iccs/',
                standardFontDataUrl: '/pdfjs/standard_fonts/',
            })
            const document = await task.promise
            const page = await document.getPage(1)
            if (disposed) return
            const { width, height } = page.getViewport({ scale: 1 })
            const scale = Math.min(surface.clientWidth * devicePixelRatio / width, 2048 / Math.max(width, height))
            const viewport = page.getViewport({ scale })
            surface.width = Math.ceil(viewport.width)
            surface.height = Math.ceil(viewport.height)
            await page.render({ canvas: surface, viewport }).promise
            if (!disposed) setStatus('ready')
        }

        function disposeTask() {
            void task?.destroy()
            task = undefined
        }

        // Load the PDF reader and the file only when the map approaches the viewport.
        const observer = new IntersectionObserver(entries => {
            if (!entries.some(entry => entry.isIntersecting)) return
            observer.disconnect()
            renderFirstPage(target).catch(() => {
                if (!disposed) setStatus('failed')
            }).finally(disposeTask)
        }, { rootMargin: '300px' })
        observer.observe(target)
        return () => {
            disposed = true
            observer.disconnect()
            disposeTask()
        }
    }, [resort.slug, sector])

    if (status === 'failed') return <p className="source">No s’ha pogut carregar la previsualització.</p>
    return <a className="trail-preview" aria-busy={status === 'loading'} href={url} target="_blank" rel="noopener noreferrer" aria-label={label}>
        {status === 'loading' && <span>Carregant el plànol…</span>}
        {pdf ? <canvas ref={canvas} role="img" aria-label={label} />
            : <img src={url} alt={label} loading="lazy" onLoad={() => setStatus('ready')} onError={() => setStatus('failed')} />}
    </a>
}

export default function TrailMapPanel({ resort }: { resort: Resort }) {
    const [sector, setSector] = useState(resort.mapSectors?.[0]?.id)
    const url = trailMapUrl(resort.slug, sector)
    return <section className="panel trail-map" aria-labelledby="trail-title">
        <div className="panel-heading">
            <h2 id="trail-title">Plànol de pistes</h2>
            {resort.mapSectors && <select aria-label="Sector del plànol" value={sector} onChange={event => setSector(event.target.value)}>
                {resort.mapSectors.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>}
            <a href={url} target="_blank" rel="noopener noreferrer">
                Obre el plànol {resort.trailMapProvider && '· ' + resort.trailMapProvider} <ExternalLink size={16} aria-hidden="true" />
            </a>
        </div>
        <MapPreview key={url} resort={resort} sector={sector} />
    </section>
}
