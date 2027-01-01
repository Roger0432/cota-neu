function Bars({ count }: { count: number }) {
    return Array.from({ length: count }, (_, i) => <span className="placeholder" key={i}/>)
}

export function StationSkeletons() {
    return <div className="resort-grid skeleton" role="status" aria-label="Carregant les estacions">
        {Array.from({ length: 6 }, (_, i) => <div className="resort-card" aria-hidden="true" key={i}>
            <div className="card-heading">
                <div className="mock-name"><Bars count={2}/></div>
                <span className="placeholder mock-status"/>
            </div>
            <div className="metrics">
                {[0, 1, 2].map(key => <div className="mock-metric" key={key}><Bars count={2}/></div>)}
            </div>
            <div className="card-pass"><Bars count={2}/></div>
        </div>)}
    </div>
}

export function DetailSkeleton() {
    return <div className="container detail skeleton" role="status" aria-label="Carregant la fitxa">
        <div className="detail-cover" aria-hidden="true">
            <div className="detail-topline"><span className="placeholder mock-status"/></div>
            <div className="mock-title"><Bars count={2}/></div>
        </div>
        <div className="detail-grid" aria-hidden="true">
            <div className="panel ski-panel mock-panel">
                <span className="placeholder mock-heading"/>
                <div className="mock-band"><Bars count={2}/></div>
                <Bars count={1}/>
            </div>
            <div className="panel mock-panel">
                <span className="placeholder mock-heading"/>
                <div className="mock-band"><Bars count={2}/></div>
                <Bars count={5}/>
            </div>
            <div className="panel day-pass">
                <span className="placeholder mock-heading"/>
                <div className="pass-prices"><Bars count={3}/></div>
                <span className="placeholder mock-status external"/>
            </div>
        </div>
        <div className="panel" aria-hidden="true">
            <span className="placeholder mock-heading"/>
            <div className="cameras"><Bars count={4}/></div>
        </div>
    </div>
}
