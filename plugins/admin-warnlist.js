import config from '../config.js'
import { getGroupWarns, MAX_WARN } from '../lib/database/warn.js'

const getNumber = (jid) => String(jid || '').split('@')[0].split(':')[0].replace(/\D/g, '')

const handler = async (m, { conn }) => {
  if (!m.isGroup) return m.reply('Command ini hanya bisa dipakai di grup.')

  const warns = getGroupWarns(m.from)
  const entries = Object.entries(warns).filter(([, count]) => Number(count) > 0)
  if (!entries.length) return m.reply('Tidak ada member yang punya warning di grup ini.')

  let participants = []
  try {
    const meta = await conn.groupMetadata(m.from)
    participants = meta.participants || []
  } catch {}

  const list = entries.map(([number, count]) => {
    const participant = participants.find((item) => {
      return getNumber(item.id) === number || getNumber(item.phoneNumber) === number
    })
    const name = participant?.notify || participant?.name || participant?.verifiedName || number
    return `- ${name} : ${count}/${MAX_WARN}`
  }).join('\n')

  return m.reply(`*DAFTAR WARNING*\n\n${list}\n\n> ${config.WM}`)
}

handler.command = /^warnlist$/i
handler.tags = ['admin']
handler.help = ['warnlist']
handler.owner = false
handler.premium = false
handler.limit = false

export default handler
