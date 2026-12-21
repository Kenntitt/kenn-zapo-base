import { getItem, readMedia } from '../lib/database/listdb.js'

function normalizeKeyword(input) {
  return String(input || '').toLowerCase().trim().replace(/\s+/g, ' ')
}

const handler = async (m, { conn }) => {
  if (!m.isGroup) return

  const raw = [m.command, m.text].filter(Boolean).join(' ')
  const fullKeyword = normalizeKeyword(raw)
  if (!fullKeyword) return

  const item = getItem(m.from, fullKeyword)
  if (!item) return

  const { text, media } = item.content || {}

  try {
    if (media && media.data) {
      const buffer = readMedia(media)
      if (!buffer) {
        if (text) await conn.sendMessage(m.from, { text }, { quoted: m })
        return
      }

      const ext = (media.ext || 'jpg').toLowerCase()

      if (ext === 'mp4' || ext === 'webm') {
        await conn.sendMessage(m.from, { video: buffer, caption: text || '', mimetype: 'video/mp4' }, { quoted: m })
      } else if (ext === 'mp3' || ext === 'ogg' || ext === 'opus') {
        await conn.sendMessage(m.from, { audio: buffer, mimetype: ext === 'mp3' ? 'audio/mpeg' : 'audio/ogg; codecs=opus', ptt: false }, { quoted: m })
        if (text) await conn.sendMessage(m.from, { text }, { quoted: m })
      } else {
        await conn.sendMessage(m.from, { image: buffer, caption: text || '' }, { quoted: m })
      }
    } else if (text) {
      await conn.sendMessage(m.from, { text }, { quoted: m })
    }
  } catch (err) {
    console.error('[getlist] Error:', err.message)
  }
}

handler.noPrefix = true
handler.command  = /^[\s\S]+$/
handler.tags     = ['store']
handler.help     = []
handler.owner    = false
handler.premium  = false
handler.limit    = false

export default handler