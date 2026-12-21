import config from '../config.js'
import { addWarn, resetWarn, capWarn, MAX_WARN } from '../lib/database/warn.js'

const getNumber = (jid) => String(jid || '').split('@')[0].split(':')[0].replace(/\D/g, '')

const handler = async (m, { conn }) => {
  if (!m.isGroup) return m.reply('Command ini hanya bisa dipakai di grup.')
  if (!m.isAdmin && !m.isOwner) return m.reply('Hanya admin grup yang bisa menggunakan command ini.')
  if (!m.isBotAdmin) return m.reply('Bot harus jadi admin grup untuk menggunakan command ini.')

  const rawTarget = m.mentionedJid?.[0] || m.quoted?.sender || null
  if (!rawTarget) return m.reply(`*CARA PAKAI:*\n\n- *${config.PREFIX}warn* @tag / reply pesan member`)

  let participants
  try {
    const meta = await conn.groupMetadata(m.from)
    participants = meta.participants || []
  } catch {
    return m.reply('Gagal mengambil info grup.')
  }

  const targetNumber = getNumber(rawTarget)
  const target = participants.find((participant) => {
    return getNumber(participant.id) === targetNumber || getNumber(participant.phoneNumber) === targetNumber
  })
  if (!target) return m.reply('Target tidak ditemukan di grup.')

  const targetJid = target.id
  const botNumber = getNumber(conn.user?.id)
  if (getNumber(targetJid) === getNumber(m.sender)) return m.reply('Kamu tidak bisa warn dirimu sendiri.')
  if (targetNumber && targetNumber === botNumber) return m.reply('Tidak bisa warn bot.')

  const displayNumber = getNumber(target.phoneNumber || target.id)
  const name = target.notify || target.name || target.verifiedName || displayNumber
  const count = addWarn(m.from, targetJid)

  if (count >= MAX_WARN) {
    if (target.admin) {
      capWarn(m.from, targetJid)
      return m.reply(
        `@${displayNumber} telah mendapat ${MAX_WARN}/${MAX_WARN} warning tapi tidak bisa di-kick karena dia adalah admin grup.\n\n> ${config.WM}`,
        { mentions: [targetJid] }
      )
    }

    resetWarn(m.from, targetJid)
    await m.reply(
      `@${displayNumber} telah mendapat ${MAX_WARN}/${MAX_WARN} warning dan di-kick dari grup.\n\n> ${config.WM}`,
      { mentions: [targetJid] }
    )
    await conn.groupParticipantsUpdate(m.from, [targetJid], 'remove').catch(() => {
      m.reply('Gagal kick member. Pastikan bot adalah admin.')
    })
    return
  }

  return m.reply(
    `*${name}* mendapat peringatan!\n\n` +
    `- Warning : ${count}/${MAX_WARN}\n` +
    `- Sisa    : ${MAX_WARN - count}x lagi sebelum di-kick\n\n` +
    `Harap patuhi peraturan grup.\n\n> ${config.WM}`,
    { mentions: [targetJid] }
  )
}

handler.command = /^warn$/i
handler.tags = ['admin']
handler.help = ['warn']
handler.owner = false
handler.premium = false
handler.limit = false

export default handler
