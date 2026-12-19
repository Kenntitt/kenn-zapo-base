import config from '../config.js'
import { Ytdl, Quality } from '@distube/ytdl-core'
import { sendFakeLinkPreview } from '../lib/interactive.js'

const WM = config.WM
const yt = new Ytdl()

const txt = (title, lines) =>
  `*${title}*\n\n` + lines.map(v => `◦ ${v}`).join('\n') + `\n\n> ${WM}`

const streamToBuffer = async (stream) => {
  const chunks = []
  for await (const chunk of stream) chunks.push(chunk)
  return Buffer.concat(chunks)
}

const searchYouTube = async (query) => {
  try {
    const videos = await yt.search(query, { limit: 1 })
    if (videos && videos.length > 0) return videos[0]
  } catch {}

  const { default: yts } = await import('yt-search')
  const res = await yts(query)
  if (!res?.videos?.length) throw new Error('Lagu tidak ditemukan di YouTube.')
  const v = res.videos[0]
  return {
    title: v.title,
    url: v.url,
    videoId: v.videoId,
    thumbnail: v.thumbnail,
    duration_raw: v.timestamp,
    views: v.views,
    author: { name: v.author?.name || '-' }
  }
}

const handler = async (m, { conn }) => {
  const query = m.q?.trim()
  if (!query) {
    return m.reply(txt('YOUTUBE PLAY', [
      'Masukkan judul lagu.',
      `Contoh: ${m.prefix}${m.command} Tri Puspa Sakit`
    ]))
  }

  await conn.sendMessage(m.from, { react: { text: '🔍', key: m.key } }).catch(() => {})

  try {
    const result = await searchYouTube(query)
    const title = result.title
    const author = result.author?.name || '-'
    const thumbnail = result.thumbnail || ''
    const videoUrl = result.url
    const duration = result.duration_raw || '-'
    const views = result.views || 0

    const safeTitle = title.replace(/[\\/:*?"<>|]/g, '_').substring(0, 80)

    await sendFakeLinkPreview(conn, m.from, {
      text: txt('YOUTUBE PLAY', [
        `*Judul* : ${title}`,
        `*Channel* : ${author}`,
        `*Durasi* : ${duration}`,
        `*Views* : ${Number(views).toLocaleString('id-ID')}`,
        '',
        'Mengunduh audio...'
      ]),
      title: title,
      body: `${author} • ${duration}`,
      thumbnailUrl: thumbnail,
      sourceUrl: videoUrl,
      mediaType: 1,
      quoted: m
    })

    const info = await yt.getInfo(videoUrl)
    const stream = yt.download(info, {
      quality: Quality.HighestAudio,
      filter: { hasAudio: true, hasVideo: false }
    })

    const buffer = await streamToBuffer(stream)

    if (buffer.length < 1000) throw new Error('File audio kosong atau gagal diunduh')

    await conn.sendMessage(m.from, {
      audio: buffer,
      mimetype: 'audio/mp4',
      fileName: `${safeTitle}.m4a`,
      ptt: false
    }, { quoted: m })

    await conn.sendMessage(m.from, { react: { text: '✅', key: m.key } }).catch(() => {})

  } catch (e) {
    console.error('[Play] Error:', e.message)
    await conn.sendMessage(m.from, { react: { text: '❌', key: m.key } }).catch(() => {})
    await m.reply(txt('ERROR', [`Gagal memproses: ${e.message}`]))
  }
}

handler.command = /^(play)$/i
handler.tags    = ['download']
handler.help    = ['play <judul lagu>']
handler.owner   = false
handler.premium = false
handler.limit   = true

export default handler