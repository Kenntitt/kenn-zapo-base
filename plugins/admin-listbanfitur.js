import config from '../config.js'
import { getGroupSetting } from '../lib/database/groupdb.js'

const handler = async (m) => {
  if (!m.isGroup) return m.reply('Command ini hanya bisa dipakai di grup.')

  const list = getGroupSetting(m.from, 'banned_features', [])
  if (!Array.isArray(list) || !list.length) {
    return m.reply('Tidak ada fitur yang dinonaktifkan di grup ini.')
  }

  const text = list.map((feature, index) => `${index + 1}. ${config.PREFIX}${feature}`).join('\n')
  return m.reply(
    `*FITUR YANG DINONAKTIFKAN*\n\n${text}\n\n` +
    `Ketik *${config.PREFIX}unbanfitur <command>* untuk mengaktifkan kembali.\n\n` +
    `> ${config.WM}`
  )
}

handler.command = /^(listbanfitur)$/i
handler.tags = ['admin']
handler.help = ['listbanfitur']
handler.owner = false
handler.premium = false
handler.limit = false

export default handler
