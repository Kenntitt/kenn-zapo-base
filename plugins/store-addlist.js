import config from '../config.js'
import { addItem, getItem, saveMedia } from '../lib/database/listdb.js'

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
  if (!input) return m.reply('Masukkan keyword untuk list.')

  const isDirectMedia = !!MEDIA_TYPES[m.type]
  const isQuotedMedia = m.quoted && !!MEDIA_TYPES[m.quoted.type]
  const hasMedia = isDirectMedia || isQuotedMedia

  let keyword = ''
  let text = ''

  if (input.includes('|')) {
    const [rawKey, ...rest] = input.split('|')
    keyword = normalizeKeyword(rawKey)
    text = rest.join('|').trim()
  } else {
    keyword = normalizeKeyword(input)
    text = ''
  }

  if (!text && !hasMedia) {
    return m.reply(
      `*ADD LIST*\n\n` +
      `Format 1: *${m.prefix}${m.command} <keyword> | <isi>*\n` +
      `Format 2: Reply media + *${m.prefix}${m.command} <keyword>*\n\n` +
      `Contoh:\n` +
      `◦ *${m.prefix}${m.command} pay | Transfer ke BCA 1234567*\n` +
      `◦ Reply foto + *${m.prefix}${m.command} logo*\n\n` +
      `> ${config.WM}`
    )
  }

  if (!keyword) return m.reply('Keyword tidak boleh kosong.')
  if (keyword.length > 50) return m.reply('Keyword maksimal 50 karakter.')
  if (!/^[\w\-.\s]+$/.test(keyword)) return m.reply('Keyword hanya boleh huruf, angka, spasi, dash, underscore, dan titik.')
  if (text.length > 2000) return m.reply('Isi teks maksimal 2000 karakter.')

  const existing = getItem(m.from, keyword)
  if (existing) {
    return m.reply(`Keyword *${keyword}* sudah ada.\n\nGunakan *${m.prefix}updatelist ${keyword} | <isi baru>* untuk update.\n\n> ${config.WM}`)
  }

  let mediaObj = null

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

  addItem(m.from, keyword, { text, media: mediaObj })

  await conn.sendMessage(m.from, {
    text:
      `*LIST DITAMBAH*\n\n◦ *Keyword* : ${keyword}\n` +
      (text ? `◦ *Isi*     : ${text.length > 40 ? text.slice(0, 40) + '...' : text}\n` : '') +
      (mediaObj ? `◦ *Media*   : Tersimpan (${Math.round(mediaObj.size / 1024)} KB)\n` : '') +
      `\nKetik *${keyword}* untuk melihat isinya.\n\n> ${config.WM}`,
  }, { quoted: m })
}

handler.command = /^addlist$/i
handler.tags    = ['store']
handler.help    = ['addlist <keyword> | <isi>']
handler.owner   = false
handler.premium = false
handler.limit   = false

export default handler