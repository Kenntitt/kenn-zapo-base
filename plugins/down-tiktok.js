import config from '../config.js'
import { createWriteStream, existsSync, unlinkSync, readFileSync } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { Readable } from 'node:stream'
import { CookieJar } from 'tough-cookie'
import fetchCookie from 'fetch-cookie'
import { spawn } from 'node:child_process'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import crypto from 'node:crypto'

const WM = config.WM
const USER_AGENT = 'Mozilla/5.0 (Linux; Android 13; SM-S908E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36'

const HEADERS = {
  'User-Agent': USER_AGENT,
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9,id;q=0.8',
  'Sec-Fetch-Dest': 'document',
  'Sec-Fetch-Mode': 'navigate',
  'Sec-Fetch-Site': 'none',
  'Upgrade-Insecure-Requests': '1'
}

const txt = (title, lines) =>
  `*${title}*\n\n` + lines.map(v => `◦ ${v}`).join('\n') + `\n\n> ${WM}`

const getFfmpegPath = async () => {
  // Di Android/Termux selalu pakai ffmpeg sistem
  if (process.platform === 'android') return 'ffmpeg'
  try {
    const mod = await import('@ffmpeg-installer/ffmpeg')
    return mod.path || mod.default?.path || 'ffmpeg'
  } catch {
    return 'ffmpeg'
  }
}

const extractAudio = async (videoPath, audioPath) => {
  const ffmpegPath = await getFfmpegPath()
  return new Promise((resolve, reject) => {
    const args = ['-y', '-i', videoPath, '-vn', '-acodec', 'copy', audioPath]
    const proc = spawn(ffmpegPath, args)
    let errorOutput = ''
    proc.stderr.on('data', (data) => errorOutput += data.toString())
    proc.on('error', (err) => reject(new Error(`FFmpeg tidak ditemukan: ${err.message}`)))
    proc.on('close', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`FFmpeg gagal: ${errorOutput}`))
    })
  })
}

const handler = async (m, { conn }) => {
  const urlArg = m.q?.trim()

  if (!urlArg || !/tiktok\.com/i.test(urlArg)) {
    return m.reply(txt('TIKTOK DOWNLOADER', [
      'Masukkan URL TikTok yang valid.',
      `Contoh: ${m.prefix}${m.command} https://vt.tiktok.com/xxxx`
    ]))
  }

  await conn.sendMessage(m.from, { react: { text: '⏳', key: m.key } }).catch(() => {})

  const token = crypto.randomBytes(4).toString('hex')
  const videoPath = join(tmpdir(), `tt_v_${token}.mp4`)
  const audioPath = join(tmpdir(), `tt_a_${token}.m4a`)

  try {
    const jar = new CookieJar()
    const fetchWithCookies = fetchCookie(fetch, jar)

    const res = await fetchWithCookies(urlArg, { headers: HEADERS })
    const finalUrl = res.url
    const html = await res.text()

    if (html.length < 5000) throw new Error('Diblokir oleh TikTok (HTML terlalu pendek).')

    const titleMatch = html.match(/"desc":"([^"]+)"/)
    const authorMatch = html.match(/"uniqueId":"([^"]+)"/)
    const idMatch = finalUrl.match(/\/video\/(\d+)/)

    const id = idMatch ? idMatch[1] : Date.now().toString()
    const author = authorMatch ? authorMatch[1] : 'unknown'
    const title = titleMatch ? JSON.parse(`"${titleMatch[1]}"`) : 'TikTok Video'

    const regex = /"(playAddr|downloadAddr)":"([^"]+)"/g
    let match
    let videoUrl = null

    while ((match = regex.exec(html)) !== null) {
      const type = match[1]
      const url = JSON.parse(`"${match[2]}"`)
      if (type === 'downloadAddr' || url.length > 100) {
        videoUrl = url
        break
      }
    }

    if (!videoUrl) throw new Error('URL Video tidak ditemukan di HTML.')
    videoUrl = videoUrl.replace('playwm', 'play')

    const videoRes = await fetchWithCookies(videoUrl, {
      headers: {
        'User-Agent': USER_AGENT,
        'Referer': finalUrl,
        'Accept': '*/*',
        'Range': 'bytes=0-'
      }
    })

    if (!videoRes.ok) throw new Error(`HTTP Error saat unduh: ${videoRes.status}`)

    const stream = Readable.fromWeb(videoRes.body)
    const writeStream = createWriteStream(videoPath)
    await pipeline(stream, writeStream)

    let audioStatus = 'success'
    try {
      await extractAudio(videoPath, audioPath)
    } catch (err) {
      audioStatus = `failed: ${err.message}`
    }

    const videoBuffer = readFileSync(videoPath)

    await conn.sendMessage(m.from, {
      video: videoBuffer,
      mimetype: 'video/mp4',
      fileName: `tiktok_${author}_${id}.mp4`,
      caption: txt('TIKTOK DOWNLOADER', [
        `*Title* : ${title}`,
        `*Author* : ${author}`
      ])
    }, { quoted: m })

    if (audioStatus === 'success') {
      const audioBuffer = readFileSync(audioPath)
      await conn.sendMessage(m.from, {
        audio: audioBuffer,
        mimetype: 'audio/mp4',
        fileName: `tiktok_${author}_${id}.m4a`
      }, { quoted: m })
    }

    await conn.sendMessage(m.from, { react: { text: '✅', key: m.key } }).catch(() => {})

  } catch (e) {
    console.error('[TikTok] Error:', e.message)
    await conn.sendMessage(m.from, { react: { text: '❌', key: m.key } }).catch(() => {})
    await m.reply(txt('ERROR', [`Gagal memproses: ${e.message}`]))
  } finally {
    if (existsSync(videoPath)) unlinkSync(videoPath)
    if (existsSync(audioPath)) unlinkSync(audioPath)
  }
}

handler.command = /^(tt)$/i
handler.tags    = ['download']
handler.help    = ['tt <url>']
handler.owner   = false
handler.premium = false
handler.limit   = true

export default handler
