import type { Resort } from './catalog.js'
import { summary, amount, reportTime } from './reports.js'
import { counts, depths, plainText } from './bulletins.js'

export const skiIds: Record<string, string> = {
  'les-arcs': 'les-arcs-peisey-vallandry-paradiski', 'alpe-huez': 'alpe-dhuez', 'les-deux-alpes': 'les-2-alpes',
  'serre-chevalier': 'serre-chevalier-briancon-chantemerle-villeneuve-la-salle-le-monetier-les-bains',
  'breuil-cervinia': 'zermatt-breuil-cervinia-valtournenche-matterhorn',
  'cortina-ampezzo': 'cortina-dampezzo', courmayeur: 'courmayeur-checrouit-val-veny',
  livigno: 'livigno', sestriere: 'via-lattea-sestriere-sauze-doulx-san-sicario-claviere-montgenevre',
  kitzbuhel: 'kitzski-kitzbuehel-kirchberg', mayrhofen: 'mayrhofen-penken-ahorn-rastkogel-eggalm-mountopolis',
  'saalbach-hinterglemm': 'saalbach-hinterglemm-leogang-fieberbrunn-skicircus',
  'zell-am-see': 'schmittenhoehe-zell-am-see', fellhorn: 'fellhorn-kanzelwand-oberstdorf-riezlern',
  nebelhorn: 'nebelhorn-oberstdorf', 'kranjska-gora': 'kranjska-gora', vogel: 'vogel-bohinj',
  zermatt: 'zermatt-breuil-cervinia-valtournenche-matterhorn', zugspitze: 'zugspitze',
  bormio: 'bormio-cima-bianca', krvavec: 'krvavec', malbun: 'malbun',
  chamonix: 'brevent-flegere-chamonix',
}
export const scopes: Record<string, string> = {
  'les-arcs': 'Domini Les Arcs–Peisey-Vallandry', chamonix: 'Sector Brévent–Flégère', sestriere: 'Domini Via Lattea',
  'breuil-cervinia': 'Domini Zermatt–Cervinia–Valtournenche', zermatt: 'Domini Zermatt–Cervinia–Valtournenche',
}

export function infoBase(r: Resort) {
  if (r.zone === 'navarra') return 'https://www.infonieve.es/espacio-nordico/' + (r.slug === 'abodi' ? 'irati-abodi' : r.slug) + '/'
  if (!['catalunya', 'arago', 'andorra', 'pirineu-frances'].includes(r.zone)) return
  const names: Record<string,string> = { 'cambre-aze': 'cambre-daze', 'font-romeu': 'font-romeu-pyrenees-2000' }
  return 'https://www.infonieve.es/estacion-esqui/' + (names[r.slug] ?? r.slug) + '/'
}

export function infoReport(html: string, url: string) {
  const t = plainText(html).split('Parte de Nieve FAV ')[1]?.split(/DESGLOSE|ACTIVIDADES|POR DIFICULTAD|PREVISIÓN METEO/)[0] ?? ''
  const date = reportTime(t.match(/Actualizado el ([\d/]+ \d+:\d+)/)?.[1] ?? '')
  const runs = t.match(/(?:Pistas|Circuitos) (\d+\s*\/\s*\d+)/)?.[1]
  return summary(date, url, {
    sourceName: 'Infonieve', state: /^CERRADA/.test(t) ? 'Tancat' : undefined,
    ...counts(runs, t.match(/Remontes (\d+\s*\/\s*\d+)/)?.[1], t.match(/Kilómetros ([\d,.]+\s*\/\s*[\d,.]+)/)?.[1]),
    ...depths(amount(t.match(/Espesor Mínimo (\d+) cm/)?.[1]), amount(t.match(/Espesor Máximo (\d+) cm/)?.[1])),
  })
}

export function meteored(html: string, url: string, now = new Date()) {
  const t = plainText(html).split('Webcams')[0]
  const local = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', month: 'short', day: 'numeric' }).format(now)
  const normalize = (s: string) => s.toLowerCase().replace(/\./g, '').replace(/\s+/g,' ')
  const date = t.match(/Aujourd.hui (\d+ \p{L}+\.?)/u)?.[1]
  if (!date || normalize(date) !== normalize(local) || !t.includes("Bulletin enneigement pour aujourd'hui")) throw new Error('No current Meteored report')
  return summary(now.toISOString(), url, {
    sourceName: 'Meteored', retrieved: true,
    ...counts(t.match(/Pistes ouvertes ([\d /]+)/)?.[1], t.match(/Remontées ([\d /]+)/)?.[1], t.match(/Kilomètres skiables ([\d., /]+)/)?.[1]),
    ...depths(amount(t.match(/à la base (\d+) cm/)?.[1]), amount(t.match(/au sommet (\d+) cm/)?.[1])),
  })
}
