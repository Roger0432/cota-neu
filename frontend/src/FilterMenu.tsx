import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Check } from 'lucide-react'

interface MenuProps {
    label: string
    trigger: ReactNode
    title?: string
    active?: boolean
    children: (close: () => void) => ReactNode
}

export function FilterMenu({ label, trigger, title, active, children }: MenuProps) {
    const [open, setOpen] = useState(false)
    const panel = useRef<HTMLDivElement>(null)
    const root = useRef<HTMLDivElement>(null)
    const button = useRef<HTMLButtonElement>(null)
    function close() {
        setOpen(false)
        button.current?.focus()
    }

    useLayoutEffect(() => {
        const menu = panel.current
        const anchor = button.current
        if (!open || !menu || !anchor) return
        function position() {
            if (!menu || !anchor) return
            const rect = anchor.getBoundingClientRect()
            const width = menu.offsetWidth
            const center = rect.left + rect.width / 2
            const left = Math.max(12, Math.min(center - width / 2, document.documentElement.clientWidth - width - 12))
            const below = window.innerHeight - rect.bottom - 20
            const above = rect.top - 20
            const up = below < menu.scrollHeight && above > below
            menu.style.left = (left - rect.left) + 'px'
            menu.style.maxHeight = Math.max(44, up ? above : below) + 'px'
            menu.style.transformOrigin = (center - left) + 'px ' + (up ? 'bottom' : 'top')
            menu.classList.toggle('opens-up', up)
        }
        position()
        window.addEventListener('resize', position)
        window.addEventListener('scroll', position)
        return () => {
            window.removeEventListener('resize', position)
            window.removeEventListener('scroll', position)
        }
    }, [open, children])

    useEffect(() => {
        if (!open) return
        const dismiss = (event: PointerEvent) => {
            if (!root.current?.contains(event.target as Node)) setOpen(false)
        }
        document.addEventListener('pointerdown', dismiss)
        return () => document.removeEventListener('pointerdown', dismiss)
    }, [open])

    return <div className={title ? 'option-picker' : 'picker'} ref={root}
        onBlur={e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}
        onKeyDown={e => {
            if (e.key === 'Escape') { close(); return }
            if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return
            e.preventDefault()
            setOpen(true)
            const key = e.key
            requestAnimationFrame(() => {
                const items = Array.from(panel.current?.querySelectorAll('button') ?? [])
                const current = items.findIndex(item => item === document.activeElement)
                const last = items.length - 1
                const next = key === 'Home' ? 0 : key === 'End' ? last :
                    key === 'ArrowDown' ? (current === last ? 0 : current + 1) : (current <= 0 ? last : current - 1)
                items[next]?.focus()
            })
        }}>
        <button ref={button} className={title ? 'option-trigger' + (active ? ' active' : '') : 'area'}
            type="button" aria-expanded={open} aria-label={label} title={title} onClick={() => setOpen(!open)}>
            {trigger}
        </button>
        {open && <div ref={panel} className="zone-menu" role="group" aria-label={label}>{children(close)}</div>}
    </div>
}

export function OptionMenu<T extends string>({ options, value, onChange, ...props }: Omit<MenuProps, 'children'> & {
    options: Record<T, string>
    value: T
    onChange: (value: T) => void
}) {
    return <FilterMenu {...props}>{close => (Object.keys(options) as T[]).map(key =>
        <button type="button" key={key} aria-pressed={value === key} onClick={() => {
            onChange(key)
            close()
        }}>{options[key]}{value === key && <Check size={17} />}</button>
    )}</FilterMenu>
}
