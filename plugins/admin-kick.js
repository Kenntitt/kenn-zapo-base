const handler = async (m, { conn }) => {
  if (!m.isGroup) return m.reply('Hanya bisa digunakan di grup.')
  if (!m.isAdmin && !m.isOwner) return m.reply('Hanya untuk admin grup.')
  if (!m.isBotAdmin) return m.reply('Bot harus jadi admin.')

  const mentions = m.mentionedJid || []
  const quoted = m.quoted?.sender || null
  const rawTargets = mentions.length ? mentions : (quoted ? [quoted] : [])
  
  if (!rawTargets.length) return m.reply('Tag atau reply member yang ingin di-kick.')

  let participants = []
  try {
    const meta = await conn.groupMetadata(m.from)
    participants = meta.participants || []
  } catch {
    return m.reply('Gagal mengambil info grup.')
  }

  let kicked = 0

  for (const rawTarget of rawTargets) {
    const targetNum = rawTarget.split('@')[0].split(':')[0].replace(/\D/g, '')
    
    // Cari participant asli (cocokkan LID atau Nomor HP)
    const p = participants.find(x => {
      const pid = x.id.split('@')[0].split(':')[0].replace(/\D/g, '')
      const phone = (x.phoneNumber || '').split('@')[0].replace(/\D/g, '')
      return pid === targetNum || (phone && phone === targetNum)
    })

    if (!p) {
      await m.reply('Target tidak ditemukan di grup.')
      continue
    }

    // Cek admin
    if (p.admin) {
      await m.reply('Target adalah admin, tidak bisa di-kick.', { mentions: [p.id] })
      continue
    }

    try {
      // Eksekusi pakai p.id (LID asli grup)
      await conn.groupParticipantsUpdate(m.from, [p.id], 'remove')
      kicked++
    } catch (e) {
      console.error('[kick] gagal:', e.message)
    }
  }

  if (kicked > 0) {
    await m.reply(`Berhasil meng-kick ${kicked} member.`)
  }
}

handler.command = /^(kick)$/i
handler.tags = ['admin']
handler.help = ['kick (@tag/reply)']
handler.owner = false
handler.premium = false
handler.limit = false

export default handler