import { puticu } from '../lib/scrape.js'

const handler = async (m, { conn }) => {
  const isImage = m.type === 'imageMessage'
  const isQuotedImage = m.quoted?.type === 'imageMessage'
  const isUrl = m.q && /^https?:\/\//i.test(m.q.trim())

  if (!isImage && !isQuotedImage && !isUrl) {
    return m.reply('📸 *Cara Penggunaan:*\n\n1. Kirim gambar dengan caption *.hdr*\n2. Balas gambar dengan *.hdr*\n3. Kirim link gambar dengan *.hdr <url>*')
  }

  await conn.sendMessage(m.from, { react: { text: '⏳', key: m.key } })

  try {
    const imageUrl = isUrl ? m.q.trim() : await puticu(isImage ? await m.download() : await m.quoted.download(), 'image/jpeg')
    const response = await fetch(`https://apiii-xrina.my.id/ai-image/hd2?url=${encodeURIComponent(imageUrl)}`, {
      headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' },
    })
    const data = await response.json()
    if (!response.ok || !data?.status || !data?.data?.url) {
      throw new Error(data?.message || `API HTTP ${response.status}`)
    }

    await conn.sendMessage(m.from, {
      image: { url: data.data.url },
      caption: '✅ *Berhasil di-HD-kan! (v2)*',
    }, { quoted: m })
    await conn.sendMessage(m.from, { react: { text: '✅', key: m.key } })
  } catch (error) {
    console.error('[HDR Plugin]', error.message)
    await conn.sendMessage(m.from, { react: { text: '❌', key: m.key } }).catch(() => {})
    await m.reply(`❌ *Gagal memproses gambar.*\n\nAlasan: _${error.message}_`)
  }
}

handler.command = /^(hdr)$/i
handler.tags = ['tools']
handler.help = ['hdr (reply/kirim gambar)']
handler.owner = false
handler.premium = false
handler.limit = true

export default handler
