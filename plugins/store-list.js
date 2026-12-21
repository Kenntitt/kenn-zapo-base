import config from '../config.js'
import { getAllKeywords, totalItems } from '../lib/database/listdb.js'

const handler = async (m, { conn }) => {
  if (!m.isGroup) return m.reply('Perintah ini hanya untuk di dalam grup.')

  const keywords = getAllKeywords(m.from)
  const total    = totalItems(m.from)

  if (!total) {
    return m.reply(`*LIST*\n\nBelum ada list di grup ini.\n\nTambahkan dengan *${m.prefix}addlist <keyword> | <isi>*\n\n> ${config.WM}`)
  }

  let groupName = m.from.split('@')[0]
  if (m.groupMetadata?.subject) groupName = m.groupMetadata.subject

  const displayLimit = 150
  const displayedKeywords = keywords.slice(0, displayLimit)
  
  let listText = displayedKeywords.map((kw, i) => `${i + 1}. ${kw}`).join('\n')
  if (keywords.length > displayLimit) listText += `\n... dan ${keywords.length - displayLimit} item lainnya.`

  const text =
    `*LIST*\n\n◦ *Grup*  : ${groupName}\n◦ *Total* : ${total} item\n\n` +
    `${listText}\n\nKetik keyword untuk melihat isinya.\n\n> ${config.WM}`

  await conn.sendMessage(m.from, { text }, { quoted: m })
}

handler.command = /^(list|listall)$/i
handler.tags    = ['store']
handler.help    = ['list']
handler.owner   = false
handler.premium = false
handler.limit   = false

export default handler