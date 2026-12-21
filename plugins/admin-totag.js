const MEDIA_TYPES = ['imageMessage', 'videoMessage', 'audioMessage', 'stickerMessage']

const handler = async (m, { conn }) => {
  if (!m.isGroup) return m.reply('Hanya bisa digunakan di grup.')
  if (!m.isAdmin && !m.isOwner) return m.reply('Hanya untuk admin grup.')

  let participants
  try {
    const meta = await conn.groupMetadata(m.from)
    participants = meta.participants
  } catch {
    return m.reply('Gagal mengambil info grup.')
  }

  const mentions = participants.map(p => p.id)
  const typedText = m.text?.trim() || ''

  const isQuotedMedia = m.quoted && MEDIA_TYPES.includes(m.quoted.type)
  const isDirectMedia = MEDIA_TYPES.includes(m.type)

  if (isQuotedMedia || isDirectMedia) {
    try {
      const buffer = isQuotedMedia ? await m.quoted.download() : await m.download()
      const realType = isQuotedMedia ? m.quoted.type : m.type

      if (realType === 'videoMessage') {
        return conn.sendMessage(m.from, { video: buffer, caption: typedText, mentions }, { quoted: m })
      }
      if (realType === 'audioMessage') {
        return conn.sendMessage(m.from, { audio: buffer, mimetype: 'audio/mpeg', mentions }, { quoted: m })
      }
      if (realType === 'stickerMessage') {
        return conn.sendMessage(m.from, { sticker: buffer, mentions }, { quoted: m })
      }
      
      return conn.sendMessage(m.from, { image: buffer, caption: typedText, mentions }, { quoted: m })

    } catch {
      // fallback ke mode teks jika download gagal
    }
  }

  const quotedText = m.quoted?.body || m.quoted?.caption || ''
  const finalText = [quotedText, typedText].filter(Boolean).join('\n')

  if (!finalText) return m.reply('Reply pesan yang ingin dikirim ulang, atau ketik pesannya.')

  return conn.sendMessage(m.from, { text: finalText, mentions }, { quoted: m })
}

handler.command = /^totag$/i
handler.tags = ['admin']
handler.help = ['totag <pesan>']
handler.owner = false
handler.premium = false
handler.group = true

export default handler