import config from '../config.js'

const handler = async (m, { conn }) => {
  if (!m.isGroup) {
    return m.reply('Perintah ini hanya bisa digunakan di grup.')
  }

  if (!m.isAdmin && !m.isOwner) {
    return m.reply('Hanya untuk admin grup.')
  }

  let groupMeta
  try {
    groupMeta = await conn.groupMetadata(m.from)
  } catch {
    return m.reply('Gagal mengambil info grup.')
  }

  const admins = (groupMeta.participants || [])
    .filter(p => p.admin === 'admin' || p.admin === 'superadmin')
    .map(p => p.id)
    .filter(Boolean)

  if (!admins.length) {
    return m.reply('Tidak ada admin di grup ini.')
  }

  const customText = m.text?.trim() || ''
  const list = admins.map((jid, i) => `${i + 1}. @${jid.split('@')[0].split(':')[0]}`).join('\n')

  const text =
    `*TAG ADMIN*\n\n` +
    `Grup: ${groupMeta.subject || '-'}\n` +
    `Total: ${admins.length} admin\n\n` +
    (customText ? `${customText}\n\n` : '') +
    `${list}\n\n` +
    `> ${config.WM}`

  await conn.sendMessage(m.from, {
    text,
    mentions: admins,
  }, { quoted: m })
}

handler.command = /^(tagadmin|tagadmins)$/i
handler.tags    = ['admin']
handler.help    = ['tagadmin <pesan opsional>']
handler.owner   = false
handler.premium = false
handler.limit   = false

export default handler