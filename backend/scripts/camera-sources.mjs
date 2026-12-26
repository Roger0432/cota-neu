import { load } from 'cheerio'
import paths from './camera-paths.json' with { type: 'json' }
import { infoBase, skiIds } from '../dist/alternatives.js'
import { reportTime } from '../dist/reports.js'

const infoHosts = new Set([
  'www.infonieve.es', 'etraffic.dgt.es', 'www.candanchu.com', 'webtvhotspot.feratel.com',
  'media.turismefgc.cat', 'www.webcam-hd.com', 'filmssite.viewsurf.com', 'webtvpicture.feratel.com',
  'live.neos360.com', 'www.masella.com', 'casaescolano.com', 'filmspv.viewsurf.com',
  'www.esquilarrabelagua.com', 'administracionelectronica.navarra.es',
])

function timestamp(url) {
  const match = url.match(/_(\d{4})-(\d\d)-(\d\d)-(\d\d)-(\d\d)-/)
  if (!match) return
  const [,y,m,d,h,min] = match
  try { return reportTime(d + '/' + m + '/' + y + ' ' + h + ':' + min) } catch { return }
}

export function infoCameras(html, source) {
  const $ = load(html)
  return $('.webcam_table img.webcam').toArray().flatMap(e => {
    const previewUrl = $(e).attr('src')
    if (!previewUrl?.startsWith('https://') || !URL.canParse(previewUrl) ||
        !infoHosts.has(new URL(previewUrl).hostname)) return []
    const name = $(e).attr('alt')?.trim() || 'Webcam ' + $(e).attr('rel')
    const archiveId = $(e).attr('rel')?.match(/^webcam_(\d+)$/)?.[1]
    return [{ name, provider: 'Infonieve', archiveId, source, url: previewUrl, previewUrl, capturedAt: timestamp(previewUrl) }]
  })
}

// Public Next.js pages can include neighbouring resorts and repeated lists.
// Parse only the station camera array and verify the station ID in both paths.
export function snowCameras(html, resort, source) {
  const chunks = [...html.matchAll(/<script[^>]*>self\.__next_f\.push\((\[1,".*?"\])\)<\/script>/gs)]
    .map(m => JSON.parse(m[1])[1]).join('')
  const result = []
  const seen = new Set()
  for (const match of chunks.matchAll(/"cameras":(\[(?:[^\]"\\]|\\.|"(?:[^"\\]|\\.)*")*\])/g)) {
    for (const cam of JSON.parse(match[1])) {
      if (!/^\d+$/.test(cam.uuid) || seen.has(cam.uuid)) continue
      const prefix = 'https://ots-webcams.s3.amazonaws.com/' + resort.snowId + '/' + cam.uuid + '/'
      if (!cam.image?.startsWith(prefix) || !cam.thumbnail?.startsWith(prefix)) continue
      seen.add(cam.uuid)
      result.push({ name: cam.title || resort.name, provider: 'OnTheSnow', source, url: cam.image,
        previewUrl: cam.thumbnail, alternative: cam.image, capturedAt: cam.date })
    }
  }
  return result
}

export function skiCameras(html, resort, source) {
  const $ = load(html)
  return $('img[data-src*="webcam_"]').toArray().flatMap(e => {
    const previewUrl = $(e).attr('data-src')
    const name = $(e).attr('alt')?.trim() || resort.name
    if (!previewUrl?.startsWith('https://www.skiresort-service.com/') ||
        (resort.slug === 'zermatt' && !/zermatt/i.test(name))) return []
    const link = $(e).closest('a').attr('href')
    const url = link?.startsWith(source) ? link : source
    return [{ name, provider: 'Skiresort', source, url, previewUrl }]
  })
}

async function panorama(cam, page) {
  const url = new URL(cam.url)
  url.hash = ''
  if (!url.pathname.endsWith('/')) url.pathname += '/'
  const html = await page(url.href)
  const path = load(html)('meta[name="twitter:image"]').attr('content')
  if (!/^\/cams\/\d+\/thumbnail$/.test(path ?? '')) throw new Error('Missing Roundshot thumbnail')
  return { name: cam.name, url: cam.url, provider: 'Roundshot', previewUrl: url.origin + path }
}

function extraCameras(slug) {
  const result = []
  if (slug === 'tavascan') result.push({
    name: 'Tavascan', provider: 'Projecte 4 Estacions', url: 'https://app.projecte4estacions.com/cam/tavascan',
    previewUrl: 'https://app.projecte4estacions.com/snapshots/tavascan.jpg',
  })
  if (slug === 'abodi') result.push({
    name: 'El Ferial · Larra-Belagua (fora d’Abodi)', provider: 'Larra-Belagua',
    url: 'https://www.infonieve.es/espacio-nordico/larra-belagua/webcams/',
    previewUrl: 'https://www.esquilarrabelagua.com/_webcam/Image.jpg',
  })
  if (slug === 'boi-taull') {
    for (const lift of ['Mulleres', 'Express']) {
      const url = 'https://app.projecte4estacions.com/snapshots/boi-taull-' + lift.toLowerCase() + '.jpg'
      result.push({ name: 'Cap TC ' + lift, provider: 'Projecte 4 Estacions', url, previewUrl: url })
    }
  }
  const whatsUp = {
    krvavec: { 7: 'Hotel Krvavec', 2: 'Zg. postaja kab. žičnice', 3: 'Vrh Krvavca', 6: 'Veliki Zvoh', 9: 'Tiha dolina' },
    vogel: { 1: 'Upper cable car station', 5: 'Brunarica', 4: 'Lake Bohinj', 2: 'Storeč – Orlove glave', 3: 'Zadnji Vogel – Šija – Konta' },
  }
  for (const [id, name] of Object.entries(whatsUp[slug] ?? {})) {
    const code = 'si_' + slug + id
    result.push({ name, provider: 'WhatsUpCams', url: 'https://www.whatsupcams.com/wgt/' + code,
      previewUrl: 'https://cdn.whatsupcams.com/snapshot/' + code + '.jpg' })
  }
  if (slug === 'vogel') result.push({ name: 'Snežko', provider: 'Vogel',
    url: 'https://vogel.si/en/live-cameras/', previewUrl: 'https://www.vogel.si/jvogelcam/slika5.jpg' })
  if (slug === 'kranjska-gora') {
    for (const [id,name] of Object.entries({ '8AMmuoTUNRw': 'Ski arena', BSrovWF5pc4: 'Planica', '77yKd4QyWR4': 'Jasna', '-Huu1iNTpfk': 'Kranjska Gora' })) {
      result.push({ name, provider: 'YouTube', url: 'https://www.youtube.com/watch?v=' + id,
        previewUrl: 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg' })
    }
  }
  const summit = slug === 'zugspitze'
  if (summit || slug === 'garmisch-classic') {
    for (const id of summit ? ['zugspitze', 'zugspitze-sued', 'zugspitze-nord', 'sonnalpin', 'eibsee-nord'] :
      ['hausberg', 'kandahar-express', 'kreuzeck']) {
      const url = 'https://www.foto-webcam.eu/webcam/' + id + '/'
      result.push({ name: id[0].toUpperCase() + id.slice(1).replaceAll('-', ' '), provider: 'Foto-Webcam',
        url, previewUrl: url + 'current/400.jpg' })
    }
    for (const [name,id] of (summit ? [['Zugspitze',128]] : [['Alpspix',150],['Wank',149]])) {
      result.push({ name, provider: 'Panomax', url: 'https://' + name.toLowerCase() + '.panomax.com/',
        previewUrl: 'https://live-image.panomax.com/cams/' + id + '/recent_reduced.jpg' })
    }
  }
  return result
}

export async function discover(r, originals, page, warn) {
  const cameras = extraCameras(r.slug)
  const links = []
  const attempt = async (label, work) => {
    try { cameras.push(...await work()) } catch (error) { warn(label, error.message) }
  }
  const info = infoBase(r)
  if (info && !['tavascan', 'abodi'].includes(r.slug)) {
    // The parent page for Cauterets just rotates samples of its two sectors.
    const areas = r.slug === 'cauterets' ? ['cirque-du-lys', 'pont-despagne'].map(area =>
      info.replace('/cauterets/', '/cauterets-' + area + '/')) : [info]
    for (const area of areas) {
      const source = area + 'webcams/'
      await attempt('Infonieve', async () => infoCameras(await page(source), source))
    }
  }
  if (paths[r.slug]) {
    const source = 'https://www.onthesnow.co.uk/' + paths[r.slug] + '/webcams'
    await attempt('OnTheSnow', async () => snowCameras(await page(source), r, source))
  }
  const extraAreas = { 'st-moritz': 'st-moritz-corviglia', 'crans-montana': 'crans-montana',
    'saas-fee': 'saas-fee', laax: 'laax-flims-falera', 'garmisch-classic': 'garmisch-classic-garmisch-partenkirchen' }
  const area = extraAreas[r.slug] ?? skiIds[r.slug]
  if (area && !info && !['chamonix', 'breuil-cervinia', 'sestriere'].includes(r.slug)) {
    const source = 'https://www.skiresort.com/en/ski-resort/' + area + '/webcams/'
    await attempt('Skiresort', async () => skiCameras(await page(source), r, source))
  }
  const native = [...originals]
  if (r.slug === 'boi-taull' && !native.some(c => c.url.includes('cap-de-vaques'))) {
    native.push({ name: 'Cap de Vaques · 360°', url: 'https://fgc.roundshot.com/cap-de-vaques' })
  }
  if (r.slug === 'zermatt') await attempt('Zermatt', async () => {
    const $ = load(await page('https://www.matterhornparadise.ch/en/information/webcams'))
    // Use the viewer link for each panorama, not the static banner in the gallery.
    $('a[href*=".roundshot.com/"]').each((_,e) => {
      const url = $(e).attr('href')
      if (!/^https:\/\/(?:zbag|zermatt)\.roundshot\.com\//.test(url)) return
      const title = $(e).closest('.webcam-item').text().replace(/\s+/g,' ').split('above sea level ')[1]?.split(' to the webcam')[0]
      native.push({ name: (title || new URL(url).pathname.slice(1)) + ' · 360°', url })
    })
    return []
  })
  const processed = new Set()
  for (const cam of native) {
    if (processed.has(cam.url)) continue
    processed.add(cam.url)
    if (cam.url.includes('.roundshot.com/')) {
      try {
        const panoramic = await panorama(cam, page)
        cameras.push({ ...panoramic, alternative: cam.previewUrl })
        continue
      } catch (error) { warn(cam.name, error.message) }
    }
    if (cam.url.includes('webtv.feratel.com')) {
      const id = new URL(cam.url).searchParams.get('cam')
      const matches = cameras.filter(c => c.previewUrl.includes('hotspot/') && c.previewUrl.includes('/' + id + '/'))
      for (const c of matches) c.url = cam.url
      if (matches.length) continue
    }
    if (cam.url.includes('api.pirineu365.cat/webcam/')) {
      const match = cameras.find(c => /-(tv3|tvcat)_/.test(c.previewUrl))
      if (match) {
        match.name = cam.name
        match.alternative = cam.previewUrl
        continue
      }
    }
    if (cam.previewUrl || /\.(jpe?g|png)$/i.test(cam.url)) {
      const direct = /\.(jpe?g|png)$/i.test(cam.url)
      const same = cameras.find(c => c.previewUrl.split('?')[0] === cam.url)
      if (same) {
        same.alternative = cam.previewUrl
        continue
      }
      cameras.push({ name: cam.name, provider: 'FGC', url: cam.url,
        previewUrl: direct ? cam.url : cam.previewUrl, alternative: direct ? cam.previewUrl : undefined })
    } else {
      links.push({ name: cam.name, url: cam.url })
    }
  }
  return { cameras, links }
}

export async function archiveImage(cam, page) {
  if (!cam.archiveId || !cam.source?.startsWith('https://www.infonieve.es/')) return
  const base = new URL(cam.source).pathname.slice(1).replace(/webcams\/$/, 'historico-webcams/')
  const url = 'https://www.infonieve.es/webcams/historico.php?id=' + cam.archiveId +
    '&showimg=1&anyo=&mes=&dia=&hora=&base=' + encodeURIComponent(base)
  const $ = load(await page(url))
  const src = $('img.webcam').attr('src')
  if (!src?.startsWith('//www.infonieve.es/files/historico/') || !src.includes('/' + cam.archiveId + '_')) return
  const saved = $('.histocam_img_txt').text().match(/(\d+\/\d+\/\d+) a las (\d+)h/)
  if (!saved) return
  return { previewUrl: 'https:' + src, url: 'https://www.infonieve.es/' + base + cam.archiveId,
    savedAt: reportTime(saved[1] + ' ' + saved[2] + ':00') }
}
