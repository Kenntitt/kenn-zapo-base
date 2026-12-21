import config from '../config.js'
import { resetWarn } from '../lib/database/warn.js'

const handler = async (m) => {
  if (!m.isGroup) return m.reply('Command ini hanya bisa dipakai di grup.')
  if (!m.isAdmin && !m.isOwner) return m.reply('Hanya admin grup yang bisa menggunakan command ini.')
  if (!m.isBotAdmin) return m.reply('Bot harus jadi admin grup untuk menggunakan command ini.')

  const target = m.mentionedJid?.[0] || m.quoted?.sender || null
  if (!target) return m.reply(`*CARA PAKAI:*\n\n- *${config.PREFIX}resetwarn* @tag / reply pesan member`)

  const targetNumber = target.split('@')[0].split(':')[0].replace(/\D/g, '')
  resetWarn(m.from, target)
  return m.reply(`Warning @${targetNumber} telah direset.\n\n> ${config.WM}`, { mentions: [target] })
}

handler.command = /^resetwarn$/i
handler.tags = ['admin']
handler.help = ['resetwarn']
handler.owner = false
handler.premium = false
handler.limit = false

export default handler
