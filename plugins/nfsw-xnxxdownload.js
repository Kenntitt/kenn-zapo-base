import * as cheerio from 'cheerio'

const BASE = 'https://www.xnxx.com'
const MAX = 32 * 1024 * 1024
const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36'

const txt = (title, lines) =>
  `*${title}*\n\n${lines.map(v => `◦ ${v}`).join('\n')}\n\n> © Kenn`

function pageOf(input) {
  if (/^[a-z0-9]+$/i.test(input)) return `${BASE}/video-${input}`
  let u
  try { u = new URL(input) } catch {}
  if (!u || !['http:', 'https:'].includes(u.protocol) || !['xnxx.com', 'www.xnxx.com'].includes(u.hostname) || !/^\/video(?:-[a-z0-9]+|\d+)(?:\/|$)/i.test(u.pathname)) {
    throw new Error('Masukkan ID video atau URL video XNXX dari .xnxxs.')
  }
  return BASE + u.pathname
}

async function read(url, referer, limit, accept = '*/*') {
  if (new URL(url).protocol !== 'https:') throw new Error('Sumber bukan HTTPS.')
  const r = await fetch(url, { headers: { 'user-agent': UA, referer, accept } })
  if (!r.ok || !r.body || Number(r.headers.get('content-length')) > limit) {
    await r.body?.cancel()
    throw new Error(!r.ok ? `HTTP ${r.status}` : 'Data kosong atau melebihi batas unduhan.')
  }
  const parts = []
  let size = 0
  for await (const part of r.body) {
    size += part.length
    if (size > limit) throw new Error('Ukuran data melebihi batas unduhan.')
    parts.push(part)
  }
  if (!size) throw new Error('Respons sumber kosong.')
  return { data: Buffer.concat(parts, size), url: r.url }
}

function playerValue(script, key) {
  const match = script.match(new RegExp(`html5player\\.${key}\\s*\\(\\s*(['"])((?:\\\\.|(?!\\1).)*)\\1\\s*\\)`))
  return match?.[2].replace(/\\u0026/gi, '&').replace(/\\([/'"\\])/g, '$1') || ''
}

async function hls(url, page, depth = 0) {
  if (depth > 3) throw new Error('Playlist HLS terlalu dalam.')
  const r = await read(url, page, 1024 * 1024)
  const lines = r.data.toString().trim().split(/\r?\n/).map(s => s.trim()).filter(Boolean)
  if (lines[0] !== '#EXTM3U') throw new Error('Playlist HLS tidak valid.')
  const abs = s => new URL(s, r.url).href
  const variants = []
  for (const [i, line] of lines.entries()) {
    if (line.startsWith('#EXT-X-STREAM-INF:') && lines[i + 1] && !lines[i + 1].startsWith('#')) {
      variants.push({ url: abs(lines[i + 1]), bw: Number(line.match(/\bBANDWIDTH=(\d+)/)?.[1] || 0), separateAudio: /\bAUDIO=/.test(line) })
    }
  }
  if (variants.length) {
    const best = variants.filter(v => !v.separateAudio).sort((a, b) => b.bw - a.bw)[0]
    if (!best) throw new Error('Playlist dengan audio terpisah membutuhkan remux.')
    return hls(best.url, page, depth + 1)
  }
  if (lines.some(l => /^#EXT-X-(?:BYTERANGE|DISCONTINUITY)(?:$|:)/.test(l) || (l.startsWith('#EXT-X-KEY:') && !/METHOD=NONE(?:,|$)/.test(l)))) {
    throw new Error('Format segmen HLS ini tidak didukung.')
  }
  const maps = lines.filter(l => l.startsWith('#EXT-X-MAP:'))
  const init = maps[0]?.match(/URI="([^"]+)"/)?.[1]
  if (maps.length && (!init || maps.length > 1 || maps[0].includes('BYTERANGE='))) throw new Error('Init map HLS tidak didukung.')
  const urls = lines.filter(l => !l.startsWith('#'))
  if (!urls.length || urls.length > 1500) throw new Error('Jumlah segmen HLS di luar batas.')
  if (init) urls.unshift(init)
  const parts = []
  let size = 0
  for (const entry of urls) {
    const { data } = await read(abs(entry), page, MAX - size)
    parts.push(data)
    size += data.length
  }
  return { data: Buffer.concat(parts, size), ext: init ? 'mp4' : 'ts' }
}

const handler = async (m, { conn }) => {
  await conn.sendMessage(m.from, { react: { text: '⏳', key: m.key } }).catch(() => {})

  try {
    const input = m.q?.trim()
    if (!input) return await m.reply(txt('CARA PAKAI', ['.xnxxd <url-atau-id>', 'Salin URL video dari hasil .xnxxs.']))
    const page = pageOf(input)
    const html = await read(page, BASE, 5 * 1024 * 1024, 'text/html')
    const $ = cheerio.load(html.data.toString())
    const script = $('script').map((_, el) => $(el).html() || '').get().join('\n')
    const title = playerValue(script, 'setVideoTitle') || $('meta[property="og:title"]').attr('content') || 'Video'
    const sources = [
      ['MP4 High', 'setVideoUrlHigh'],
      ['MP4 Low', 'setVideoUrlLow'],
      ['HLS', 'setVideoHLS']
    ]
    const errors = []
    let media, source
    for (const [label, key] of sources) {
      const raw = playerValue(script, key)
      if (!raw) continue
      try {
        const url = new URL(raw, html.url).href
        if (label === 'HLS') media = await hls(url, html.url)
        else {
          const { data } = await read(url, html.url, MAX)
          if (data.toString('ascii', 4, 8) !== 'ftyp') throw new Error('Respons bukan file MP4.')
          media = { data, ext: 'mp4' }
        }
        source = label
        break
      } catch (e) {
        errors.push(`${label}: ${e.message}`)
      }
    }
    if (!media) throw new Error(errors.join(' · ') || 'Sumber video tidak ditemukan di halaman.')
    const caption = txt('XNXX DOWNLOADER', [`*Judul*: ${title}`, `*Sumber*: ${source}`, `*Ukuran*: ${(media.data.length / 1048576).toFixed(1)} MiB`])
    const name = title.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').slice(0, 90) || 'video'
    const content = media.ext === 'mp4'
      ? { video: media.data, mimetype: 'video/mp4', caption }
      : { document: media.data, mimetype: 'video/mp2t', fileName: `${name}.ts`, caption }
    await conn.sendMessage(m.from, content)
await conn.sendMessage(m.from, { react: { text: '✅', key: m.key } }).catch(() => {})
  } catch (e) {
  await conn.sendMessage(m.from, { react: { text: '❌', key: m.key } }).catch(() => {})
  await m.reply(txt('UNDUHAN GAGAL', [e.message || 'Video tidak dapat diproses.']))
}
}

handler.command = /^xnxxd$/i
handler.tags = ['nfsw']
handler.help = ['xnxxd <url-atau-id>']
handler.owner = false
handler.premium = false
handler.limit = true

export default handler