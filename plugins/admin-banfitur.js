import config from '../config.js'
import { isFeatureBanned, setFeatureBanned } from '../lib/database/groupdb.js'

const handler = async (m) => {
  if (!m.isGroup) return m.reply('Command ini hanya bisa dipakai di grup.')
  if (!m.isAdmin && !m.isOwner) return m.reply('Hanya admin grup yang bisa menggunakan command ini.')

  const target = m.text?.trim().toLowerCase()
  if (!target) {
    return m.reply(
      `*CARA PAKAI:*\n\n` +
      `- *${config.PREFIX}banfitur* <command> : Nonaktifkan fitur\n\n` +
      `*Contoh:*\n` +
      `- ${config.PREFIX}banfitur sticker`
    )
  }

  const protectedCommands = ['banfitur', 'unbanfitur', 'listbanfitur', 'owner', 'eval', 'exec']
  if (protectedCommands.includes(target)) {
    return m.reply(`Command *${config.PREFIX}${target}* tidak bisa dinonaktifkan.`)
  }

  if (isFeatureBanned(m.from, target)) {
    return m.reply(`Fitur *${config.PREFIX}${target}* sudah dinonaktifkan di grup ini.`)
  }

  setFeatureBanned(m.from, target, true)
  return m.reply(`Fitur *${config.PREFIX}${target}* berhasil dinonaktifkan di grup ini.\n\n> ${config.WM}`)
}

handler.command = /^(banfitur)$/i
handler.tags = ['admin']
handler.help = ['banfitur <command>']
handler.owner = false
handler.premium = false
handler.limit = false

export default handler
