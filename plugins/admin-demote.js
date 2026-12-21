const handler = async (m, { conn }) => {
  if (!m.isGroup) return m.reply('Hanya bisa digunakan di grup.')
  if (!m.isAdmin && !m.isOwner) return m.reply('Hanya untuk admin grup.')
  if (!m.isBotAdmin) return m.reply('Bot harus jadi admin.')

  const mentions = m.mentionedJid || []
  const quoted = m.quoted?.sender || null
  const rawTargets = mentions.length ? mentions : (quoted ? [quoted] : [])
  
  if (!rawTargets.length) return m.reply('Tag atau reply member yang ingin di-demote.')

  let participants = []
  try {
    const meta = await conn.groupMetadata(m.from)
    participants = meta.participants || []
  } catch {
    return m.reply('Gagal mengambil info grup.')
  }

  const targetIds = []
  for (const rawTarget of rawTargets) {
    const targetNum = rawTarget.split('@')[0].split(':')[0].replace(/\D/g, '')
    const p = participants.find(x => {
      const pid = x.id.split('@')[0].split(':')[0].replace(/\D/g, '')
      const phone = (x.phoneNumber || '').split('@')[0].replace(/\D/g, '')
      return pid === targetNum || (phone && phone === targetNum)
    })
    if (p) targetIds.push(p.id)
  }

  if (!targetIds.length) return m.reply('Target tidak ditemukan di grup.')

  await conn.groupParticipantsUpdate(m.from, targetIds, 'demote').catch(e =>
    console.error('[demote] error:', e.message)
  )

  await m.reply('Berhasil mendemote admin jadi member.')
}

handler.command = /^(demote|dem)$/i
handler.tags = ['admin']
handler.help = ['demote (@tag/reply)']
handler.owner = false
handler.premium = false
handler.limit = false

export default handler