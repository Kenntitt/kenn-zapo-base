import { catbox } from '../lib/scrape.js'

const handler = async (m, { conn }) => {
  const isImage = m.type === 'imageMessage'
  const isQuotedImage = m.quoted?.type === 'imageMessage'
  const isUrl = m.q && /^https?:\/\//i.test(m.q.trim())

  if (!isImage && !isQuotedImage && !isUrl) {
    return m.reply('📸 *Cara Penggunaan:*\n\n1. Kirim gambar dengan caption *.hd*\n2. Balas gambar dengan *.hd*\n3. Kirim link gambar dengan *.hd <url>*')
  }

  await conn.sendMessage(m.from, { react: { text: '⏳', key: m.key } })

  try {
    const imageUrl = isUrl ? m.q.trim() : await catbox(isImage ? await m.download() : await m.quoted.download(), 'jpg')
    const response = await fetch(`https://apiii-xrina.my.id/ai-image/hd?url=${encodeURIComponent(imageUrl)}`)
    const contentType = response.headers.get('content-type') || ''
    const data = Buffer.from(await response.arrayBuffer())
    if (!response.ok || contentType.includes('application/json') || data.length < 1000) {
      let message = `API HTTP ${response.status}`
      if (contentType.includes('application/json')) {
        try { message = (JSON.parse(data.toString()).message || message) } catch {}
      }
      throw new Error(message)
    }

    await conn.sendMessage(m.from, { image: data, caption: '✅ *Berhasil di-HD-kan!*' }, { quoted: m })
    await conn.sendMessage(m.from, { react: { text: '✅', key: m.key } })
  } catch (error) {
    console.error('[HD Plugin]', error.message)
    await conn.sendMessage(m.from, { react: { text: '❌', key: m.key } }).catch(() => {})
    await m.reply(`❌ *Gagal memproses gambar.*\n\nAlasan: _${error.message}_`)
  }
}

handler.command = /^(hd)$/i
handler.tags = ['tools']
handler.help = ['hd (reply/kirim gambar)']
handler.owner = false
handler.premium = false
handler.limit = true

export default handler
