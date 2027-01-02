import assert from 'node:assert/strict'
import test from 'node:test'
import { archiveImage, discover, infoCameras, snowCameras } from './scripts/camera-sources.mjs'
import { checkedCameras } from './scripts/previews.mjs'

test('Check every view, including entries after a broken image, aliases and duplicate files', async () => {
  const cams = ['bad','b','c','d','e','f','b','copy'].map(name =>
    ({ name, url: 'https://test/' + name, previewUrl: 'https://test/' + name }))
  const { verified, audit } = await checkedCameras(cams, async url => {
    if (url.endsWith('bad')) throw Error('Empty image')
    return { hash: url.endsWith('copy') ? cams[2].previewUrl : url }
  })
  assert.deepEqual(verified.map(c => c.name), ['b','c','d','e','f'])
  assert.equal(verified[0].version, cams[1].previewUrl.slice(0, 12))
  assert.deepEqual(audit.map(c => c.status), ['failed','ok','ok','ok','ok','ok','duplicate','duplicate'])
})

test('Only the current Infonieve gallery is included, never the rotating nearby slider', async () => {
  const source = 'https://www.infonieve.es/estacion-esqui/la-molina/webcams/'
  const img = '<img class="webcam" rel="webcam_1362" alt="Canaleta" src="https://media.turismefgc.cat/lamolina/estadi.jpg">'
  const result = infoCameras('<div class="webcam_table">' + img + '</div><aside>' + img + '</aside>', source)
  assert.equal(result.length, 1)
  const archive = id => '<img class="webcam" src="//www.infonieve.es/files/historico/2026/' + id +
    '_2026-12-26-17-630.jpg"><div class="histocam_img_txt">Imagen guardada el 26/12/2026 a las 17h CET</div>'
  assert.equal(await archiveImage(result[0], async () => archive(99)), undefined)
  assert.equal((await archiveImage(result[0], async () => archive(1362))).savedAt, '2026-12-26T16:00:00.000Z')
})

test('OnTheSnow keeps station IDs, distinct viewpoints, dates and large image links', () => {
  const cam = (station, uuid) => {
    const path = 'https://ots-webcams.s3.amazonaws.com/' + station + '/' + uuid + '/'
    return { uuid, title: 'Panorama', date: '2026-12-25T10:00:00Z', image: path + 'xl.jpg', thumbnail: path + 'la.jpg' }
  }
  const body = JSON.stringify({ cameras: [cam(10,1), cam(20,2), cam(10,3), cam(10,1)] })
  const html = [body.slice(0,39),body.slice(39)].map(part => '<script>self.__next_f.push(' +
    JSON.stringify([1,part]) + ')</script>').join('')
  const result = snowCameras(html, { snowId: 10 }, 'gallery')
  assert.equal(result.length, 2)
  assert.ok(result[1].url.endsWith('/3/xl.jpg'))
  assert.ok(result[1].previewUrl.endsWith('/3/la.jpg'))
  assert.equal(result[1].capturedAt, '2026-12-25T10:00:00Z')
})

test('Each Roundshot player resolves its own preview and galleries remain separate', async () => {
  const original = ['a','b'].map(name => ({ name, url: 'https://baqueira.roundshot.com/' + name }))
  original.push({ name: 'Gallery', url: 'https://www.baqueira.es/es/webcams' })
  const { cameras, links } = await discover({ slug:'test', zone:'test' }, original,
    async url => '<meta name="twitter:image" content="/cams/' + (url.endsWith('/a/') ? 1 : 2) + '/thumbnail">', assert.fail)
  assert.deepEqual(cameras.map(c => c.previewUrl), ['https://baqueira.roundshot.com/cams/1/thumbnail','https://baqueira.roundshot.com/cams/2/thumbnail'])
  assert.deepEqual(links, [original[2]])
})

test('Temporary Infonieve images use a verified persistent snapshot and its own date', async () => {
  const img = '<div class="webcam_table"><img class="webcam" rel="webcam_123" alt="Base" src="https://www.infonieve.es/webcams/example_2026-12-26-17-55-123.jpg"></div>'
  const cams = infoCameras(img, 'https://www.infonieve.es/estacion-esqui/test/webcams/')
  const archive = async () => '<img class="webcam" src="//www.infonieve.es/files/historico/2026/123_2026-12-26-17-630.jpg"><div class="histocam_img_txt">Imagen guardada el 26/12/2026 a las 17h CET</div>'
  const result = await checkedCameras(cams, async url => ({ hash: url }), archive)
  assert.match(result.verified[0].previewUrl, /files\/historico/)
  assert.equal(result.verified[0].capturedAt, undefined)
  assert.equal(result.verified[0].savedAt, '2026-12-26T16:00:00.000Z')
  assert.equal(result.verified[0].version, undefined)
  const fallback = await checkedCameras(cams, async url => {
    if (url.includes('/files/')) throw Error('Unavailable')
    return { hash: url }
  }, archive)
  assert.equal(fallback.verified[0].previewUrl, cams[0].previewUrl)
  assert.equal(fallback.verified[0].savedAt, undefined)
})
