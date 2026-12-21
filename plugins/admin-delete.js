import config from '../config.js'

const handler = async (m, { conn }) => {
  const { from, isGroup, isBotAdmin } = m

  if (!m.quoted) {
    return m.reply(
      `*CARA PAKAI:*\n\n` +
      `- Reply pesan yang mau dihapus + *${config.PREFIX}del*`
    )
  }

  const botJid = conn.user?.id?.replace(/:.*@/, '@') || ''
  const botNum = botJid.split('@')[0]
  const quotedSenderNum = m.quoted?.sender?.split('@')[0].split(':')[0] || ''

  const isBotMsg = quotedSenderNum === botNum

  if (!isBotMsg && isGroup && !isBotAdmin) {
    return m.reply('Bot harus jadi admin untuk menghapus pesan orang lain.')
  }

  if (!isBotMsg && !isGroup) {
    return m.reply('Hanya bisa menghapus pesan bot sendiri di chat pribadi.')
  }

  try {
    await conn.sendMessage(from, { delete: m.quoted.key })
    await conn.sendMessage(from, { delete: m.key })
  } catch (e) {
    await m.reply(`Gagal menghapus pesan: ${e.message}`)
  }
}

handler.command = /^(del|delete)$/i
handler.tags = ['admin']
handler.help = ['del']
handler.owner = false
handler.premium = false
handler.limit = false

export default handler