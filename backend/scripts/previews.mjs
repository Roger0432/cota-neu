import sharp from 'sharp'
import { createHash } from 'node:crypto'
import { resorts } from '../dist/catalog.js'
import { archiveImage, discover } from './camera-sources.mjs'

// Bound concurrency per host, including when several stations share a supplier.
const hosts = new Map()
async function download(url, maxBytes) {
  try {
    return await transfer(url, maxBytes)
  } catch (error) {
    if (/HTTP 4|Size limit/.test(error.message)) throw error
    return transfer(url, maxBytes)
  }
}

async function transfer(url, maxBytes) {
  const host = new URL(url).hostname
  const queue = hosts.get(host) ?? { active: 0, waiting: [] }
  hosts.set(host, queue)
  if (queue.active >= 4) await new Promise(resolve => queue.waiting.push(resolve))
  queue.active++
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(9000) })
    if (!response.ok || +response.headers.get('content-length') > maxBytes) {
      await response.body?.cancel()
      throw new Error(response.ok ? 'Oversized image' : 'HTTP ' + response.status)
    }
    const chunks = []
    let size = 0
    for await (const chunk of response.body) {
      size += chunk.length
      if (size > maxBytes) throw new Error('Size limit exceeded')
      chunks.push(chunk)
    }
    return Buffer.concat(chunks)
  } finally {
    queue.active--
    queue.waiting.shift()?.()
  }
}

async function page(url) {
  return (await download(url, 3000000)).toString()
}

export async function inspectImage(url) {
  const bytes = await download(url, 12000000)
  const image = sharp(bytes, { limitInputPixels: 32000000, failOn: 'error' })
  const { width, height, format } = await image.metadata()
  if (!['jpeg','webp','png','gif','avif','heif'].includes(format) || width < 100 || height < 40) {
    throw new Error('Invalid image dimensions or format')
  }
  // Force a decode so truncated images with a valid header are not published.
  await image.raw().toBuffer()
  return { hash: createHash('sha256').update(bytes).digest('hex'), width, height, size: bytes.length }
}

export async function checkedCameras(candidates, inspect = inspectImage, loadPage = page) {
  const verified = []
  const audit = []
  const hashes = new Set()
  const urls = new Set()
  for (const { alternative, archiveId, ...cam } of candidates) {
    const row = { name: cam.name, provider: cam.provider, status: 'failed' }
    audit.push(row)
    const urlsToCheck = [...new Set([cam.previewUrl, alternative].filter(Boolean))]
    // Infonieve rotates temporary jpg paths to an SVG placeholder after a
    // short window. Prefer its persistent, camera-specific hourly snapshot.
    if (archiveId) {
      if (cam.previewUrl.startsWith('https://www.infonieve.es/webcams/')) urlsToCheck.unshift(null)
      else urlsToCheck.push(null)
    }
    for (let url of urlsToCheck) {
      let selected = cam
      if (!url) {
        const archive = await archiveImage({ ...cam, archiveId }, loadPage).catch(() => undefined)
        if (!archive) continue
        selected = { ...cam, ...archive, capturedAt: undefined }
        url = archive.previewUrl
      }
      if (!url.startsWith('https://')) continue
      if (urls.has(url)) { row.status = 'duplicate'; break }
      try {
        const { hash, width, height, size } = await inspect(url)
        urls.add(url)
        if (hashes.has(hash)) { row.status = 'duplicate'; break }
        hashes.add(hash)
        delete row.error
        Object.assign(row, { status: 'ok', width, height, size })
        // A live camera can change its image while retaining the exact same URL.
        const version = selected.capturedAt || selected.savedAt ? undefined : hash.slice(0, 12)
        verified.push({ ...selected, url: selected.url === selected.previewUrl ? url : selected.url, previewUrl: url, version })
        break
      } catch (error) { row.error = error.message }
    }
  }
  return { verified, audit }
}

export async function previews(items) {
  const queue = [...items]
  const log = {}
  async function worker() {
    while (queue.length) {
      const item = queue.shift()
      const r = resorts.find(x => x.slug === item.slug)
      const warnings = []
      const { cameras, links } = await discover(r, item.webcams, page, (label, error) => warnings.push(label + ': ' + error))
      const { verified, audit } = await checkedCameras(cameras)
      // Keep the full set of views. Order dated, older captures last.
      const old = c => Date.now() - Date.parse(c.savedAt ?? c.capturedAt) > 36 * 3600000
      item.webcams = verified.sort((a,b) => Number(!!old(a)) - Number(!!old(b)))
      item.cameraLinks = links
      for (const cam of verified) {
        if (cam.source && !links.some(l => l.url === cam.source)) {
          links.push({ name: cam.provider, url: cam.source })
        }
        delete cam.source
      }
      const failed = audit.filter(c => c.status === 'failed')
      const duplicates = audit.length - failed.length - verified.length
      log[r.slug] = { audit, warnings }
      console.log('Camera', r.slug, verified.length, '/', audit.length, 'duplicates', duplicates,
        'failed', failed.length, ...warnings, ...failed.map(c => c.name + ': ' + c.error))
    }
  }
  await Promise.all(Array.from({ length: 10 }, worker))
  return log
}
