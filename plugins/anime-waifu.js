const handler = async (m, { conn }) => {
  const isNsfw = m.args[0]?.toLowerCase() === 'nsfw'

  if (isNsfw && !m.isPremium && !m.isOwner) {
    return m.reply(`Mode NSFW khusus user Premium.\n\nGunakan *${m.prefix}waifu* untuk mode SFW (gratis).`)
  }

  await conn.sendMessage(m.from, { react: { text: '⏳', key: m.key } })

  try {
    const params = new URLSearchParams({
      isNsfw: String(isNsfw),
      orderBy: 'Random',
      page: '1',
      pageSize: '1',
    })
    const response = await fetch(`https://api.waifu.im/images?${params}`)
    if (!response.ok) throw new Error(`API HTTP ${response.status}`)
    const data = await response.json()
    const imageUrl = data?.items?.[0]?.url
    if (!imageUrl) throw new Error('Tidak ada gambar ditemukan')

    const imageResponse = await fetch(imageUrl)
    if (!imageResponse.ok) throw new Error(`Gambar HTTP ${imageResponse.status}`)
    const image = Buffer.from(await imageResponse.arrayBuffer())

    await conn.sendMessage(m.from, { react: { text: '✅', key: m.key } })
    await conn.sendMessage(m.from, {
      image,
      caption: isNsfw ? 'Waifu NSFW' : 'Waifu',
    }, { quoted: m })
  } catch (error) {
    await conn.sendMessage(m.from, { react: { text: '❌', key: m.key } }).catch(() => {})
    await m.reply(`Gagal mengambil waifu: ${error.message}`)
  }
}

handler.command = /^waifu$/i
handler.tags = ['anime']
handler.help = ['waifu']
handler.owner = false
handler.premium = false
handler.limit = 1

export default handler
