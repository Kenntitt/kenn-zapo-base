import config from '../config.js'

const API_URL = 'https://api-kennx.vercel.app/api/qr'

async function fetchBuffer(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return Buffer.from(await res.arrayBuffer())
}

const handler = async (m, { conn }) => {
  const text = m.text?.trim()

  if (!text) {
    return m.reply(
      `*QR CODE*\n\n` +
      `Format: *${m.prefix}${m.command} <teks/url>*\n\n` +
      `Contoh:\n` +
      `◦ *${m.prefix}${m.command} https://kenn-store.my.id*\n` +
      `◦ *${m.prefix}${m.command} Halo Dunia*\n\n` +
      `> ${config.WM}`
    )
  }

  await conn.sendMessage(m.from, { react: { text: '⏳', key: m.key } })

  try {
    const apiUrl = `${API_URL}?text=${encodeURIComponent(text)}`
    const res = await fetch(apiUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
    })

    if (!res.ok) throw new Error(`HTTP ${res.status}`)

    const json = await res.json()

    if (!json.success || !json.data?.image) {
      throw new Error(json.message || 'Gagal membuat QR Code')
    }

    const imgBuf = await fetchBuffer(json.data.image)

    await conn.sendMessage(m.from, {
      image  : imgBuf,
      caption: `*QR CODE*\n\n◦ *Teks* : ${json.data.text}\n\n> ${config.WM}`,
    }, { quoted: m })

    await conn.sendMessage(m.from, { react: { text: '✅', key: m.key } })

  } catch (err) {
    console.error('[qr] Error:', err.message)
    await conn.sendMessage(m.from, { react: { text: '❌', key: m.key } })
    await m.reply(`Gagal membuat QR Code.\n\nDetail: ${err.message}\n\n> ${config.WM}`)
  }
}

handler.command = /^(qr|qrcode)$/i
handler.tags    = ['tools']
handler.help    = ['qr <teks/url>']
handler.owner   = false
handler.premium = false
handler.limit   = 1

export default handler