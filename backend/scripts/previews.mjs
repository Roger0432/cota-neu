import { load } from 'cheerio'
import paths from './camera-paths.json' with { type: 'json' }
import { infoBase, skiIds } from '../dist/alternatives.js'
import { resorts } from '../dist/catalog.js'

async function request(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(7000) })
  if (!r.ok) throw new Error('HTTP ' + r.status)
  return r
}

async function candidates(r) {
  const slug = r.slug
  if (slug === 'tavascan') return [{
    name: 'Tavascan · Projecte 4 Estacions', url: 'https://app.projecte4estacions.com/cam/tavascan',
    previewUrl: 'https://app.projecte4estacions.com/snapshots/tavascan.jpg',
  }]
  if (slug === 'abodi') return [{
    name: 'Càmera propera · El Ferial, Larra-Belagua (fora d’Abodi)',
    url: 'https://www.infonieve.es/espacio-nordico/larra-belagua/webcams/',
    previewUrl: 'https://www.esquilarrabelagua.com/_webcam/Image.jpg',
  }]
  if (paths[slug]) {
    const url = 'https://www.onthesnow.co.uk/' + paths[slug] + '/webcams'
    const html = await (await request(url)).text()
    const chunks = [...html.matchAll(/<script[^>]*>self\.__next_f\.push\((\[1,".*?"\])\)<\/script>/gs)]
      .map(m => JSON.parse(m[1])[1]).join('')
    const seen = new Set()
    const result = []
    for (const match of chunks.matchAll(/"title":"([^"]+)","date":"([^"]+)","image":"https:\/\/ots-webcams[^"]+","thumbnail":"(https:\/\/ots-webcams.s3.amazonaws.com\/(\d+)\/[^"]+)"/g)) {
      const [, title, date, previewUrl, id] = match
      if (+id !== r.snowId || seen.has(previewUrl) || !(Math.abs(Date.now() - Date.parse(date)) < 36 * 3600000)) continue
      seen.add(previewUrl)
      result.push({ name: title + ' · OnTheSnow', url, previewUrl, capturedAt: date })
    }
    return result
  }
  const base = infoBase(r)
  const url = base ? base + 'webcams/' : 'https://www.skiresort.com/en/ski-resort/' + skiIds[slug] + '/webcams/'
  const $ = load(await (await request(url)).text())
  return $(base ? 'img.webcam' : 'img[data-src*="webcam_"]').toArray().flatMap(e => {
    const previewUrl = $(e).attr(base ? 'src' : 'data-src')
    const title = $(e).attr('alt') || r.name
    if (!previewUrl?.startsWith('https://') || (slug === 'zermatt' && !/zermatt/i.test(title))) return []
    return [{ name: title + (base ? ' · Infonieve' : ' · Skiresort'), url, previewUrl }]
  })
}

async function valid(url) {
  try {
    const bytes = new Uint8Array(await (await request(url)).arrayBuffer())
    return bytes.length > 1500 && ((bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) ||
      bytes[0] === 137 && bytes[1] === 80 || String.fromCharCode(...bytes.slice(8,12)) === 'WEBP')
  } catch { return false }
}

export async function previews(items) {
  const queue = [...items]
  async function worker() {
    while (queue.length) {
      const item = queue.shift()
      const r = resorts.find(x => x.slug === item.slug)
      const list = item.webcams
      const checked = []
      for (const cam of list) {
        if (cam.previewUrl && await valid(cam.previewUrl)) checked.push(cam)
      }
      if (!checked.length) {
        const options = await candidates(r).catch(() => [])
        for (const cam of options.slice(0, 4)) {
          if (await valid(cam.previewUrl)) {
            checked.push(cam)
            break
          }
        }
      }
      item.webcams = [...checked, ...list.filter(c => !checked.includes(c) && !checked.some(x => x.url === c.url))
        .map(c => ({ ...c, previewUrl: null }))]
      console.log('Camera', item.slug, checked.length ? checked[0].name : 'MISSING')
    }
  }
  await Promise.all(Array.from({ length: 5 }, worker))
}
