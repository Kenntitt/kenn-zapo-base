import config from '../config.js'
import { Ytdl, Quality } from '@distube/ytdl-core'

const WM = config.WM
const yt = new Ytdl()

const txt = (title, lines) =>
  `*${title}*\n\n` + lines.map(v => `◦ ${v}`).join('\n') + `\n\n> ${WM}`

const streamToBuffer = async (stream) => {
  const chunks = []
  for await (const chunk of stream) {
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

const handler = async (m, { conn }) => {
  const url = m.q?.trim()

  if (!url || !/youtube\.com|youtu\.be/i.test(url)) {
    return m.reply(txt('YOUTUBE MP3', [
      'Masukkan URL YouTube yang valid.',
      `Contoh: ${m.prefix}${m.command} https://youtu.be/xxxx`
    ]))
  }

  await conn.sendMessage(m.from, { react: { text: '⏳', key: m.key } }).catch(() => {})
  await m.reply(txt('YOUTUBE MP3', ['Sedang menganalisis video...']))

  try {
    const info = await yt.getInfo(url)
    const title = info.videoDetails.title
    const duration = info.videoDetails.lengthSeconds
    const channel = info.videoDetails.author?.name || '-'
    const safeTitle = title.replace(/[\\/:*?"<>|]/g, '_').substring(0, 50)

    await m.reply(txt('YOUTUBE MP3', [
      `*Judul* : ${title}`,
      `*Channel* : ${channel}`,
      `*Durasi* : ${duration} detik`,
      'Mengunduh audio...'
    ]))

    const stream = yt.download(info, {
      quality: Quality.HighestAudio,
      filter: { hasAudio: true, hasVideo: false }
    })

    const buffer = await streamToBuffer(stream)

    if (buffer.length < 1000) {
      throw new Error('File audio kosong atau gagal diunduh')
    }

    await conn.sendMessage(m.from, {
      audio: buffer,
      mimetype: 'audio/mp4',
      fileName: `${safeTitle}.m4a`,
      ptt: false
    }, { quoted: m })

    await conn.sendMessage(m.from, { react: { text: '✅', key: m.key } }).catch(() => {})

  } catch (e) {
    console.error('[YTMP3] Error:', e.message)
    await conn.sendMessage(m.from, { react: { text: '❌', key: m.key } }).catch(() => {})
    await m.reply(txt('ERROR', [`Gagal memproses: ${e.message}`]))
  }
}

handler.command = /^(ytmp3)$/i
handler.tags    = ['download']
handler.help    = ['ytmp3 <url>']
handler.owner   = false
handler.premium = false
handler.limit   = true

export default handler