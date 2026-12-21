import config from '../config.js'

const handler = async (m, { conn }) => {
  if (!m.isGroup) return m.reply('Hanya bisa digunakan di grup.')
  if (!m.isAdmin && !m.isOwner) return m.reply('Hanya untuk admin grup.')

  let participants, groupName
  try {
    const meta   = await conn.groupMetadata(m.from)
    participants = meta.participants
    groupName    = meta.subject
  } catch {
    return m.reply('Gagal mengambil info grup.')
  }

  const customText = m.text?.trim() || ''
  const mentions = []

  const list = participants.map((p, i) => {
    const targetJid = p.id // LID atau Nomor HP
    const targetNum = targetJid.split('@')[0]

    mentions.push(targetJid)
    
    // Cukup panggil @nomornya aja, WhatsApp yang bakal ubah jadi nama
    return `${i + 1}. @${targetNum}`
  }).join('\n')

  const text =
    `*TAG ALL* — ${groupName}\n\n` +
    (customText ? `${customText}\n\n` : '') +
    `${list}\n\n` +
    `Total: ${participants.length} member\n\n` +
    `> ${config.WM}`

  await conn.sendMessage(m.from, {
    text,
    mentions,
  }, { quoted: m })
}

handler.command = /^tagall$/i
handler.tags    = ['admin']
handler.help    = ['tagall <pesan opsional>']
handler.owner   = false
handler.premium = false
handler.limit   = false

export default handler