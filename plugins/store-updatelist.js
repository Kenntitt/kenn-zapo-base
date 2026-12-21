import config from '../config.js'
import { updateItem, getItem, saveMedia } from '../lib/database/listdb.js'

const MEDIA_TYPES = {
  imageMessage : 'jpg',
  videoMessage : 'mp4',
  audioMessage : 'mp3',
}

function normalizeKeyword(input) {
  return String(input || '').toLowerCase().trim().replace(/\s+/g, ' ')
}

const handler = async (m, { conn }) => {
  if (!m.isAdmin && !m.isOwner) return m.reply('Hanya untuk admin grup.')

  const input = m.text?.trim()
  if (!input) return m.reply('Masukkan keyword yang ingin diupdate.')

  const isDirectMedia = !!MEDIA_TYPES[m.type]
  const isQuotedMedia = m.quoted && !!MEDIA_TYPES[m.quoted.type]
  const hasMedia = isDirectMedia || isQuotedMedia

  let keyword = ''
  let text = undefined // undefined agar bot tahu kalau teks tidak diubah

  if (input.includes('|')) {
    const [rawKey, ...rest] = input.split('|')
    keyword = normalizeKeyword(rawKey)
    text = rest.join('|').trim()
  } else {
    keyword = normalizeKeyword(input)
  }

  if (!keyword) return m.reply('Keyword tidak boleh kosong.')
  if (text && text.length > 2000) return m.reply('Isi teks maksimal 2000 karakter.')

  try {
    const existing = getItem(m.from, keyword)
    if (!existing) {
      return m.reply(`Keyword *${keyword}* tidak ditemukan.\n\nGunakan *${m.prefix}addlist* untuk menambah.\n\n> ${config.WM}`)
    }

    let mediaObj = undefined

    if (hasMedia) {
      try {
        await conn.sendMessage(m.from, { react: { text: '⏳', key: m.key } })
        const source = isQuotedMedia ? m.quoted : m
        const buffer = await source.download()
        const type   = isQuotedMedia ? m.quoted.type : m.type
        mediaObj = saveMedia(buffer, MEDIA_TYPES[type] || 'jpg')
      } catch (err) {
        return m.reply(`Gagal menyimpan media: ${err.message}`)
      }
    }

    const update = {}
    if (text !== undefined && text !== existing.content?.text) update.text = text
    if (mediaObj !== undefined) update.media = mediaObj

    if (Object.keys(update).length === 0) {
      return m.reply('Tidak ada perubahan pada teks atau media. Format salah atau data sama.')
    }

    updateItem(m.from, keyword, update)

    await conn.sendMessage(m.from, {
      text:
        `*LIST DIUPDATE*\n\n◦ *Keyword* : ${keyword}\n` +
        (update.text !== undefined ? `◦ *Isi*     : ${update.text.length > 40 ? update.text.slice(0, 40) + '...' : update.text}\n` : '') +
        (update.media ? `◦ *Media*   : Diganti (${Math.round(update.media.size / 1024)} KB)\n` : '') +
        `\n> ${config.WM}`,
    }, { quoted: m })

  } catch (error) {
    console.error('[Updatelist Error]', error)
    m.reply('Terjadi kesalahan saat mengupdate list.')
  }
}

handler.command = /^(updatelist|updlist|updl)$/i
handler.tags    = ['store']
handler.help    = ['updatelist <keyword> | <isi baru>']
handler.owner   = false
handler.premium = false
handler.limit   = false

export default handler