import * as cheerio from 'cheerio'
import { open, readFile, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import crypto from 'node:crypto'
import config from '../config.js'

const BASE_URL = 'https://kingbokep.tv'
const MAX_SIZE = 100 * 1024 * 1024
const USER_AGENT = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36'
const WM = config.WM

const txt = (title, lines) =>
  `*${title}*\n\n` + lines.map(v => `◦ ${v}`).join('\n') + `\n\n> ${WM}`

const absoluteUrl = (value, base = BASE_URL) => {
  if (!value) return null
  try { return new URL(value, base).href } catch { return null }
}

const cleanUrl = value => {
  if (!value) return null
  return String(value)
    .replaceAll('\\/', '/')
    .replaceAll('&amp;', '&')
    .replace(/^['"\s]+|['"\s]+$/g, '')
    .replace(/[<>]+$/g, '')
    .trim()
}

const isImageUrl = url => /\.(webp|jpg|jpeg|png|gif|avif|svg|bmp|ico)(?:[?#].*)?$/i.test(url || '')
const isBlockedUrl = url => {
  if (!url) return true
  return /\.(css|js|json|xml|txt)(?:[?#].*)?$/i.test(url) || isImageUrl(url)
}

const isPlaylistText = value => {
  if (!value) return false
  const text = value.trim()
  return text.startsWith('#EXTM3U') || /#EXT-X-(TARGETDURATION|STREAM-INF|MEDIA-SEQUENCE|ENDLIST)/i.test(text)
}

const isVideoBuffer = buffer => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return false
  const firstFour = buffer.subarray(0, 4).toString()
  const firstThreeHex = buffer.subarray(0, 3).toString('hex')
  const firstFourHex = buffer.subarray(0, 4).toString('hex')
  const bytesFourToEight = buffer.subarray(4, 8).toString()
  const bytesEightToTwelve = buffer.subarray(8, 12).toString()
  const mp4 = bytesFourToEight === 'ftyp'
  const webm = firstFourHex === '1a45dfa3'
  const avi = firstFour === 'RIFF' && bytesEightToTwelve === 'AVI '
  const webp = firstFour === 'RIFF' && bytesEightToTwelve === 'WEBP'
  const mpeg = firstThreeHex === '494433' || firstFourHex === '000001ba' || firstFourHex === '000001b3'
  const transportStream = buffer[0] === 0x47
  return !webp && (mp4 || webm || avi || mpeg || transportStream)
}

const isMp4Buffer = buffer => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return false
  return buffer.subarray(4, 8).toString() === 'ftyp'
}

const formatBytes = n => (n ? `${(n / 1024 / 1024).toFixed(2)} MB` : 'unknown')

const fetchText = async (url, referer = BASE_URL) => {
  const response = await fetch(url, {
    headers: { accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8', referer, 'user-agent': USER_AGENT }
  })
  if (!response.ok) throw new Error(`HTTP ${response.status} saat membuka halaman`)
  return response.text()
}

const getTitle = ($, pageUrl) => {
  const heading = $('h1.catalog-title, h1').first().text().replace(/\s+/g, ' ').trim()
  if (heading) return heading
  const metaTitle = $('meta[property="og:title"], meta[name="twitter:title"]').first().attr('content')?.trim()
  if (metaTitle) return metaTitle.replace(/\s*\|.*$/i, '').trim()
  try {
    const slug = new URL(pageUrl).pathname.split('/').filter(Boolean).pop() || 'video'
    return decodeURIComponent(slug).replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').replace(/\b\w/g, v => v.toUpperCase()).trim()
  } catch { return 'Video' }
}

const getPageData = async pageUrl => {
  const html = await fetchText(pageUrl, BASE_URL)
  const $ = cheerio.load(html)
  const player = $('video#bokep-player, video').first()
  const downloadNode = $('[data-dwurl], [data-download-url]').first()
  const rawStreamUrl = player.attr('data-src') || player.attr('data-video') || player.attr('src') || player.find('source').first().attr('src') || $('meta[property="og:video"]').attr('content') || $('meta[property="og:video:url"]').attr('content')
  const rawDownloadUrl = downloadNode.attr('data-dwurl') || downloadNode.attr('data-download-url') || downloadNode.attr('href')
  return { pageUrl, title: getTitle($, pageUrl), streamUrl: absoluteUrl(cleanUrl(rawStreamUrl), pageUrl), downloadUrl: absoluteUrl(cleanUrl(rawDownloadUrl), pageUrl), html }
}

const extractCandidates = (html, baseUrl) => {
  const $ = cheerio.load(html)
  const result = []
  const add = value => {
    const cleaned = cleanUrl(value)
    const url = absoluteUrl(cleaned, baseUrl)
    if (!url || isBlockedUrl(url) || result.includes(url)) return
    result.push(url)
  }
  $('a[href], video[src], source[src], iframe[src], [data-src], [data-url], [data-file], [data-video], [data-download-url], [data-dwurl]').each((i, el) => {
    add($(el).attr('href') || $(el).attr('src') || $(el).attr('data-src') || $(el).attr('data-url') || $(el).attr('data-file') || $(el).attr('data-video') || $(el).attr('data-download-url') || $(el).attr('data-dwurl'))
  })
  $('script').each((i, el) => {
    const script = $(el).html() || ''
    const matches = script.match(/(?:https?:)?\/\/[^"'\s<>]+|(?:https?:)?\/[^"'\s<>]+/g) || []
    for (const match of matches) {
      const value = cleanUrl(match)
      if (/m3u8|mp4|webm|mov|video|stream|download/i.test(value)) add(value)
    }
  })
  return result
}

const getDownloadCandidates = async (downloadUrl, pageUrl) => {
  if (!downloadUrl || isBlockedUrl(downloadUrl)) return []
  const result = []
  const html = await fetchText(downloadUrl, pageUrl)
  result.push(...extractCandidates(html, downloadUrl))
  const $ = cheerio.load(html)
  const iframeUrls = $('iframe[src]').map((i, el) => absoluteUrl(cleanUrl($(el).attr('src')), downloadUrl)).get().filter(url => url && !isBlockedUrl(url))
  for (const iframeUrl of iframeUrls.slice(0, 2)) {
    try {
      const iframeHtml = await fetchText(iframeUrl, downloadUrl)
      result.push(...extractCandidates(iframeHtml, iframeUrl))
    } catch {}
  }
  return [...new Set(result)].filter(url => !isBlockedUrl(url))
}

const inspectCandidate = async (url, referer) => {
  if (!url || isBlockedUrl(url)) return null
  let response
  try {
    response = await fetch(url, { headers: { accept: 'application/vnd.apple.mpegurl,application/x-mpegURL,video/mp4,video/webm,video/*,application/octet-stream,*/*', referer, 'user-agent': USER_AGENT } })
  } catch { return null }

  if (!response.ok) return null
  const contentType = response.headers.get('content-type') || ''
  const contentLength = Number(response.headers.get('content-length') || 0)
  if (contentLength > MAX_SIZE) throw new Error(`Ukuran melebihi batas 100 MB`)
  if (/image\//i.test(contentType)) return null

  if (/mpegurl|x-mpegurl|vnd\.apple\.mpegurl/i.test(contentType) || /\.m3u8(?:[?#].*)?$/i.test(url)) {
    const playlist = await response.text()
    if (!isPlaylistText(playlist)) return null
    return { type: 'm3u8', url, contentType: contentType || 'application/vnd.apple.mpegurl', size: contentLength || null }
  }
  if (/text\/html|application\/json|application\/xml/i.test(contentType)) return null

  let head = Buffer.alloc(0)
  try {
    if (response.body) {
      const reader = response.body.getReader()
      const chunks = []
      let total = 0
      while (total < 8192) {
        const { value, done } = await reader.read()
        if (done) break
        if (value && value.length) { chunks.push(value); total += value.length }
      }
      reader.cancel().catch(() => {})
      head = Buffer.concat(chunks.map(c => Buffer.from(c)))
    }
  } catch {}

  const extMatch = url.match(/\.(mp4|webm|mov|avi|mkv)(?:[?#]|$)/i)
  const ext = extMatch ? extMatch[1].toLowerCase() : null
  if (!head.length) {
    if (!/video\//i.test(contentType) && !ext) return null
  } else {
    if (!(/video\//i.test(contentType) || isVideoBuffer(head) || !!ext)) return null
  }
  return { type: 'video', url, contentType: contentType || 'video/mp4', size: contentLength || null, direct: isMp4Buffer(head) || /video\/mp4/i.test(contentType), extension: ext || (isMp4Buffer(head) ? 'mp4' : null) }
}

const parseM3U8 = async (url, referer) => {
  const text = await fetchText(url, referer)
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean)
  if (text.includes('#EXT-X-STREAM-INF')) {
    let bestUrl = null
    let maxBandwidth = -1
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].startsWith('#EXT-X-STREAM-INF:')) {
        const bwMatch = lines[i].match(/BANDWIDTH=(\d+)/)
        const bandwidth = bwMatch ? parseInt(bwMatch[1], 10) : 0
        let nextUrl = null
        for (let j = i + 1; j < lines.length; j++) {
          if (!lines[j].startsWith('#')) { nextUrl = lines[j]; break }
        }
        if (nextUrl && bandwidth >= maxBandwidth) {
          maxBandwidth = bandwidth
          bestUrl = absoluteUrl(nextUrl, url)
        }
      }
    }
    if (bestUrl) return parseM3U8(bestUrl, referer)
  }
  const segments = []
  let currentKey = null
  let mediaSequence = 0
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (line.startsWith('#EXT-X-MEDIA-SEQUENCE:')) {
      mediaSequence = parseInt(line.split(':')[1], 10)
    } else if (line.startsWith('#EXT-X-KEY:')) {
      const methodMatch = line.match(/METHOD=([^,]+)/)
      if (methodMatch && methodMatch[1] !== 'NONE') {
        const uriMatch = line.match(/URI="([^"]+)"/)
        const ivMatch = line.match(/IV=0x([0-9a-fA-F]+)/)
        currentKey = { method: methodMatch[1], uri: uriMatch ? absoluteUrl(uriMatch[1], url) : null, iv: ivMatch ? Buffer.from(ivMatch[1], 'hex') : null }
      } else {
        currentKey = null
      }
    } else if (!line.startsWith('#')) {
      const segUrl = absoluteUrl(line, url)
      if (segUrl) {
        let iv = currentKey?.iv
        if (!iv) {
          const ivBuf = Buffer.alloc(16)
          ivBuf.writeUInt32BE((mediaSequence + segments.length) & 0xFFFFFFFF, 12)
          iv = ivBuf
        }
        segments.push({ url: segUrl, key: currentKey, iv })
      }
    }
  }
  return segments
}

const downloadM3U8 = async (m3u8Url, referer, outputPath) => {
  const segments = await parseM3U8(m3u8Url, referer)
  if (!segments || segments.length === 0) throw new Error('Tidak ada segmen video yang ditemukan.')
  
  const fileHandle = await open(outputPath, 'w')
  const keyCache = {}
  
  try {
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i]
      const res = await fetch(seg.url, { headers: { referer, 'user-agent': USER_AGENT } })
      if (!res.ok) throw new Error(`Gagal unduh segmen ${i + 1}`)
      
      let buffer = Buffer.from(await res.arrayBuffer())
      
      if (seg.key && seg.key.method === 'AES-128') {
        if (!seg.key.uri) throw new Error('URI kunci tidak ditemukan')
        if (!keyCache[seg.key.uri]) {
          const keyRes = await fetch(seg.key.uri, { headers: { referer, 'user-agent': USER_AGENT } })
          if (!keyRes.ok) throw new Error('Gagal unduh kunci AES')
          keyCache[seg.key.uri] = Buffer.from(await keyRes.arrayBuffer())
        }
        const decipher = crypto.createDecipheriv('aes-128-cbc', keyCache[seg.key.uri], seg.iv)
        buffer = Buffer.concat([decipher.update(buffer), decipher.final()])
      }
      await fileHandle.write(buffer)
    }
  } finally {
    await fileHandle.close()
  }
}

const handler = async (m, { conn }) => {
  const url = m.q?.trim()
  if (!url || !/^https?:\/\//i.test(url)) {
    return m.reply(txt('KDOWNLOAD', ['Masukkan URL video.', `Contoh: ${m.prefix}${m.command} https://kingbokep.tv/view/xxx`]))
  }

  await conn.sendMessage(m.from, { react: { text: '⏳', key: m.key } }).catch(() => {})
  await m.reply(txt('KDOWNLOAD', ['Sedang menganalisis halaman dan mencari video...']))

  try {
    const pageData = await getPageData(url)
    const candidates = []
    if (pageData.downloadUrl && !isBlockedUrl(pageData.downloadUrl)) {
      candidates.push(pageData.downloadUrl)
      try { candidates.push(...await getDownloadCandidates(pageData.downloadUrl, url)) } catch {}
    }
    if (pageData.streamUrl && !isBlockedUrl(pageData.streamUrl)) candidates.push(pageData.streamUrl)
    candidates.push(...extractCandidates(pageData.html, url))

    const unique = [...new Set(candidates)].filter(u => u && !isBlockedUrl(u)).slice(0, 10)
    let bestMedia = null

    for (const cand of unique) {
      try {
        const info = await inspectCandidate(cand, url)
        if (info) {
          if (!bestMedia || (info.type === 'video' && bestMedia.type === 'm3u8') || (info.direct && !bestMedia.direct)) {
            bestMedia = info
          }
        }
      } catch {}
    }

    if (!bestMedia) throw new Error('Tidak ada media video yang valid ditemukan di halaman ini.')

    await m.reply(txt('KDOWNLOAD', [`*Judul* : ${pageData.title}`, `*Tipe* : ${bestMedia.type.toUpperCase()}`, 'Sedang mengunduh video...']))

    if (bestMedia.type === 'video') {
      const res = await fetch(bestMedia.url, { headers: { referer: url, 'user-agent': USER_AGENT } })
      if (!res.ok) throw new Error(`Gagal mengunduh video: HTTP ${res.status}`)
      
      const buffer = Buffer.from(await res.arrayBuffer())
      
      await conn.sendMessage(m.from, {
        video: buffer,
        mimetype: bestMedia.contentType,
        fileName: `${pageData.title}.${bestMedia.extension || 'mp4'}`,
        caption: txt('KDOWNLOAD BERHASIL', [`*Judul* : ${pageData.title}`])
      }, { quoted: m })

    } else if (bestMedia.type === 'm3u8') {
      const tempFile = join(tmpdir(), `kdl_${Date.now()}.ts`)
      
      await downloadM3U8(bestMedia.url, url, tempFile)
      
      const fileBuffer = await readFile(tempFile)
      
      try { await unlink(tempFile) } catch {}

      await conn.sendMessage(m.from, {
        document: fileBuffer,
        mimetype: 'video/mp2t',
        fileName: `${pageData.title}.ts`,
        caption: txt('KDOWNLOAD BERHASIL', [
          `*Judul* : ${pageData.title}`,
          `*Format* : .ts (Transport Stream)`,
          'Gunakan VLC/MX Player untuk memutar file ini.'
        ])
      }, { quoted: m })
    }

    await conn.sendMessage(m.from, { react: { text: '✅', key: m.key } }).catch(() => {})

  } catch (e) {
    console.error('[KDownload] Error:', e.message)
    await conn.sendMessage(m.from, { react: { text: '❌', key: m.key } }).catch(() => {})
    await m.reply(txt('ERROR', [`Gagal memproses: ${e.message}`]))
  }
}

handler.command = /^(kbd)$/i
handler.tags    = ['download']
handler.help    = ['kdownload <url>']
handler.owner   = false
handler.premium = true
handler.limit   = true

export default handler