import config from '../config.js'

const handler = async (m, { conn }) => {
  if (!m.isGroup) {
    return m.reply('Hanya bisa digunakan di grup.')
  }

  if (!m.isAdmin && !m.isOwner) {
    return m.reply('Hanya untuk admin grup.')
  }

  await conn.sendMessage(m.from, { react: { text: '⏳', key: m.key } })

  try {
    const code = await conn.groupInviteCode(m.from)
    
    if (!code) {
      throw new Error('Gagal mendapatkan kode invite')
    }

    await conn.sendMessage(m.from, {
      text:
        `*LINK GRUP*\n\n` +
        `◦ *Link* : https://chat.whatsapp.com/${code}\n\n` +
        `> ${config.WM}`
    }, { quoted: m })

    await conn.sendMessage(m.from, { react: { text: '✅', key: m.key } })

  } catch (err) {
    console.error('[linkgc] Error:', err.message)
    await conn.sendMessage(m.from, { react: { text: '❌', key: m.key } })
    await m.reply(`Gagal mengambil link grup.\n\nDetail: ${err.message}\n\n> ${config.WM}`)
  }
}

handler.command = /^(linkgc|linkgrup)$/i
handler.tags    = ['admin']
handler.help    = ['linkgc']
handler.owner   = false
handler.premium = false
handler.limit   = false

export default handler