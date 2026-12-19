import config from '../config.js'
import { Ytdl } from '@distube/ytdl-core'
import { createWriteStream, existsSync, unlinkSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const WM = config.WM
const yt = new Ytdl()
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

let cachedFfmpeg = null

const resolveFfmpeg = async () => {
  if (cachedFfmpeg) return cachedFfmpeg

  const systemPaths = [
    '/data/data/com.termux/files/usr/bin/ffmpeg',
    '/usr/bin/ffmpeg',
    '/usr/local/bin/ffmpeg',
    '/opt/ffmpeg/bin/ffmpeg'
  ]

  for (const p of systemPaths) {
    if (existsSync(p)) {
      cachedFfmpeg = p
      console.log(`[YTMP4] Pakai ffmpeg: ${p}`)
      return p
    }
  }

  try {
    const mod = await import('@ffmpeg-installer/ffmpeg')
    const installerPath = mod?.path || mod?.default?.path
    if (installerPath && existsSync(installerPath)) {
      cachedFfmpeg = installerPath
      console.log(`[YTMP4] Pakai ffmpeg installer: ${installerPath}`)
      return installerPath
    }
  } catch {}

  try {
    const alt = await import('ffmpeg-static')
    const altPath = alt?.default || alt
    if (altPath && existsSync(altPath)) {
      cachedFfmpeg = altPath
      console.log(`[YTMP4] Pakai ffmpeg-static: ${altPath}`)
      return altPath
    }
  } catch {}

  console.log('[YTMP4] Fallback ke PATH "ffmpeg"')
  cachedFfmpeg = 'ffmpeg'
  return 'ffmpeg'
}

const txt = (title, lines) =>
  `*${title}*\n\n` + lines.map(v => `◦ ${v}`).join('\n') + `\n\n> ${WM}`

const downloadToFile = (stream, filename) => {
  return new Promise((resolve, reject) => {
    const writeStream = createWriteStream(filename)
    stream.pipe(writeStream)
    stream.on('end', resolve)
    stream.on('error', reject)
    writeStream.on('error', reject)
  })
}

const mergeVideoAudio = (videoFile, audioFile, outputFile, ffmpegBin) => {
  return new Promise((resolve, reject) => {
    const args = [
      '-hide_banner', '-loglevel', 'error',
      '-i', videoFile, '-i', audioFile,
      '-c', 'copy', '-movflags', '+faststart', '-y', outputFile
    ]
    const proc = spawn(ffmpegBin, args)
    let errorOutput = ''

    proc.stderr.on('data', (data) => errorOutput += data.toString())
    proc.on('error', (err) => {
      if (err.code === 'ENOENT') {
        reject(new Error(`FFmpeg tidak ditemukan di "${ffmpegBin}". Install dulu: pkg install ffmpeg (Termux) atau apt install ffmpeg`))
      } else {
        reject(err)
      }
    })
    proc.on('close', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`FFmpeg gagal: ${errorOutput.slice(-200)}`))
    })
  })
}

const handler = async (m, { conn }) => {
  const url = m.q?.trim()

  if (!url || !/youtube\.com|youtu\.be/i.test(url)) {
    return m.reply(txt('YOUTUBE MP4', [
      'Masukkan URL YouTube yang valid.',
      `Contoh: ${m.prefix}${m.command} https://youtu.be/xxxx`
    ]))
  }

  await conn.sendMessage(m.from, { react: { text: '⏳', key: m.key } }).catch(() => {})

  const timestamp = Date.now()
  const tempVideo = join(tmpdir(), `temp_v_${timestamp}.mp4`)
  const tempAudio = join(tmpdir(), `temp_a_${timestamp}.m4a`)
  const finalFile = join(tmpdir(), `ytmp4_${timestamp}.mp4`)

  try {
    const ffmpegBin = await resolveFfmpeg()
    if (!ffmpegBin) throw new Error('FFmpeg tidak tersedia di sistem.')

    const info = await yt.getInfo(url, { requestOptions: { headers: { 'User-Agent': USER_AGENT } } })
    const rawTitle = info.videoDetails.title
    const safeTitle = rawTitle.replace(/[\\/:*?"<>|]/g, '_').substring(0, 80)

    const videoFormat = info.formats.find(f => f.hasVideo && f.container === 'mp4' && f.qualityLabel === '720p')
      || info.formats.find(f => f.hasVideo && f.container === 'mp4')
    const audioFormat = info.formats.find(f => f.hasAudio && f.container === 'm4a')
      || info.formats.find(f => f.hasAudio)

    if (!videoFormat || !audioFormat) throw new Error('Format video/audio tidak ditemukan.')

    await m.reply(txt('YOUTUBE MP4', [
      `*Judul* : ${rawTitle}`,
      'Mengunduh video...'
    ]))

    const vStream = yt.download(info, { format: videoFormat, requestOptions: { headers: { 'User-Agent': USER_AGENT } } })
    await downloadToFile(vStream, tempVideo)

    const aStream = yt.download(info, { format: audioFormat, requestOptions: { headers: { 'User-Agent': USER_AGENT } } })
    await downloadToFile(aStream, tempAudio)

    await mergeVideoAudio(tempVideo, tempAudio, finalFile, ffmpegBin)

    const videoBuffer = await readFile(finalFile)

    if (videoBuffer.length > 64 * 1024 * 1024) {
      throw new Error('Ukuran video melebihi batas 64MB WhatsApp.')
    }

    await conn.sendMessage(m.from, {
      video: videoBuffer,
      mimetype: 'video/mp4',
      fileName: `${safeTitle}.mp4`,
      caption: txt('YTMP4 BERHASIL', [`*Judul* : ${rawTitle}`])
    }, { quoted: m })

    await conn.sendMessage(m.from, { react: { text: '✅', key: m.key } }).catch(() => {})

  } catch (e) {
    console.error('[YTMP4] Error:', e.message)
    await conn.sendMessage(m.from, { react: { text: '❌', key: m.key } }).catch(() => {})
    await m.reply(txt('ERROR', [`Gagal memproses: ${e.message}`]))
  } finally {
    if (existsSync(tempVideo)) try { unlinkSync(tempVideo) } catch {}
    if (existsSync(tempAudio)) try { unlinkSync(tempAudio) } catch {}
    if (existsSync(finalFile)) try { unlinkSync(finalFile) } catch {}
  }
}

handler.command = /^(ytmp4)$/i
handler.tags    = ['download']
handler.help    = ['ytmp4 <url>']
handler.owner   = false
handler.premium = false
handler.limit   = true

export default handler