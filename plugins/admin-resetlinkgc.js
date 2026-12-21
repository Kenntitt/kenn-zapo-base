import config from '../config.js'

const handler = async (m, { conn }) => {
  if (!m.isGroup) {
    return m.reply('Hanya bisa digunakan di grup.')
  }

  if (!m.isAdmin && !m.isOwner) {
    return m.reply('Hanya untuk admin grup.')
  }

  if (!m.isBotAdmin) {
    return m.reply('Bot harus jadi admin untuk mereset link.')
  }

  await conn.sendMessage(m.from, { react: { text: '⏳', key: m.key } })

  try {
    const newCode = await conn.groupRevokeInvite(m.from)
    
    if (!newCode) {
      throw new Error('Gagal mereset link grup')
    }

    await conn.sendMessage(m.from, {
      text:
        `*RESET LINK GRUP*\n\n` +
        `◦ *Status* : Berhasil direset\n` +
        `◦ *Link Baru* : https://chat.whatsapp.com/${newCode}\n\n` +
        `> ${config.WM}`
    }, { quoted: m })

    await conn.sendMessage(m.from, { react: { text: '✅', key: m.key } })

  } catch (err) {
    console.error('[resetlinkgc] Error:', err.message)
    await conn.sendMessage(m.from, { react: { text: '❌', key: m.key } })
    await m.reply(`Gagal mereset link grup.\n\nDetail: ${err.message}\n\n> ${config.WM}`)
  }
}

handler.command = /^resetlinkgc$/i
handler.tags    = ['admin']
handler.help    = ['resetlinkgc']
handler.owner   = false
handler.premium = false
handler.limit   = false

export default handler