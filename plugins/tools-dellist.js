import config from '../config.js'
import { deleteItem, getItem, clearItems, totalItems } from '../lib/database/listdb.js'

function normalizeKeyword(input) {
  return String(input || '').toLowerCase().trim().replace(/\s+/g, ' ')
}

const handler = async (m, { conn }) => {
  if (!m.isAdmin && !m.isOwner) return m.reply('Hanya untuk admin grup.')

  const keyword = normalizeKeyword(m.text)

  if (!keyword) {
    return m.reply(`*DEL LIST*\n\nFormat: *${m.prefix}${m.command} <keyword>*\n\nContoh: *${m.prefix}${m.command} sewa bot*\nHapus semua: *${m.prefix}${m.command} all*\n\n> ${config.WM}`)
  }

  try {
    if (keyword === 'all' || keyword === 'semua') {
      const total = totalItems(m.from)
      if (!total) return m.reply('Belum ada list di grup ini.')
      clearItems(m.from)
      return m.reply(`*DEL LIST*\n\n◦ *Mode*    : Semua\n◦ *Dihapus* : ${total} item\n\n> ${config.WM}`)
    }

    const existing = getItem(m.from, keyword)
    if (!existing) return m.reply(`Keyword *${keyword}* tidak ditemukan.\n\n> ${config.WM}`)

    deleteItem(m.from, keyword)

    await conn.sendMessage(m.from, {
      text: `*LIST DIHAPUS*\n\n◦ *Keyword* : ${keyword}\n` + (existing.content?.media ? `◦ *Media*   : Dihapus\n` : '') + `\n> ${config.WM}`,
    }, { quoted: m })

  } catch (error) {
    console.error('[DelList Error]', error)
    m.reply('Terjadi kesalahan saat menghapus list dari database.')
  }
}

handler.command = /^(dellist|hapuslist)$/i
handler.tags    = ['store']
handler.help    = ['dellist <keyword|all>']
handler.owner   = false
handler.premium = false
handler.limit   = false

export default handler