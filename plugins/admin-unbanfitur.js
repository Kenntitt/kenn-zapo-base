import config from '../config.js'
import { isFeatureBanned, setFeatureBanned } from '../lib/database/groupdb.js'

const handler = async (m) => {
  if (!m.isGroup) return m.reply('Command ini hanya bisa dipakai di grup.')
  if (!m.isAdmin && !m.isOwner) return m.reply('Hanya admin grup yang bisa menggunakan command ini.')

  const target = m.text?.trim().toLowerCase()
  if (!target) {
    return m.reply(
      `*CARA PAKAI:*\n\n` +
      `- *${config.PREFIX}unbanfitur* <command> : Aktifkan kembali fitur\n\n` +
      `*Contoh:*\n` +
      `- ${config.PREFIX}unbanfitur sticker`
    )
  }

  if (!isFeatureBanned(m.from, target)) {
    return m.reply(`Fitur *${config.PREFIX}${target}* tidak ada di daftar ban.`)
  }

  setFeatureBanned(m.from, target, false)
  return m.reply(`Fitur *${config.PREFIX}${target}* berhasil diaktifkan kembali.\n\n> ${config.WM}`)
}

handler.command = /^(unbanfitur)$/i
handler.tags = ['admin']
handler.help = ['unbanfitur <command>']
handler.owner = false
handler.premium = false
handler.limit = false

export default handler
