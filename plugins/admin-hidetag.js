const handler = async (m, { conn }) => {
  if (!m.isGroup) return m.reply('Perintah ini hanya dapat digunakan di dalam grup.')
  if (!m.isAdmin && !m.isOwner) return m.reply('Perintah ini hanya untuk admin grup.')

  let text = m.q || ''
  let media = null
  let mediaType = null
  let mimetype = null
  let ptt = false
  const target = m.quoted || m

  if (m.quoted && !text) text = m.quoted.body || ''

  try {
    if (target.type === 'imageMessage') {
      mediaType = 'image'
      media = await target.download()
    } else if (target.type === 'videoMessage') {
      mediaType = 'video'
      media = await target.download()
    } else if (target.type === 'audioMessage') {
      mediaType = 'audio'
      media = await target.download()
      mimetype = target.mimetype || 'audio/mp4'
      ptt = target.message?.audioMessage?.ptt || target.content?.ptt || false
    }
  } catch {
    return m.reply('Gagal mengunduh media.')
  }

  if (!media && !text) return m.reply('Masukkan teks atau balas gambar/video/audio yang ingin dikirim.')

  const mentions = m.groupMetadata?.participants?.map((participant) => participant.id).filter(Boolean) || []
  const payload = { mentions }
  if (mediaType === 'image') {
    payload.image = media
    payload.caption = text
  } else if (mediaType === 'video') {
    payload.video = media
    payload.caption = text
  } else if (mediaType === 'audio') {
    payload.audio = media
    payload.mimetype = mimetype
    payload.ptt = ptt
  } else {
    payload.text = text
  }

  await conn.sendMessage(m.from, payload, { quoted: m })
}

handler.command = /^ht$/i
handler.tags = ['admin']
handler.help = ['ht <teks>']
handler.owner = false
handler.premium = false
handler.limit = false

export default handler
