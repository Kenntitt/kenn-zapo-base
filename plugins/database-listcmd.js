import { getAllStickerCmd } from '../lib/database/stickercmd.js'

const handler = async (m, { conn }) => {
  const all = getAllStickerCmd()
  const entries = Object.entries(all)

  if (!entries.length) {
    return m.reply('Belum ada perintah stiker yang di-set.')
  }

  const listText = entries
    .map(([hash, v], i) => `${i + 1}. ${v.locked ? '[LOCKED] ' : ''}${v.text}`)
    .join('\n')

  const mentions = entries
    .flatMap(([, v]) => v.mentionedJid || [])

  await m.reply(
    `*DAFTAR CMD STIKER*\n\n` +
    `\`\`\`\n${listText}\n\`\`\`\n\n` +
    `Total: ${entries.length} perintah`,
    { mentions }
  )
}

handler.command = /^listcmd$/i
handler.tags = ['database']
handler.help = ['listcmd']
handler.owner = true
handler.premium = false
handler.limit = false

export default handler