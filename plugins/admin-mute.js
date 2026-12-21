import config from '../config.js'
import { getUser } from '../lib/database/userdb.js'
import { getGroupSetting, isMemberMuted, setMemberMuted } from '../lib/database/groupdb.js'

const handler = async (m, { conn }) => {
  const { from, sender, isGroup, isAdmin, command } = m
  const cmd = command.toLowerCase()

  if (!isGroup) return m.reply('Command ini hanya bisa dipakai di grup.')

  if (cmd === 'mutelist') {
    const list = getGroupSetting(from, 'muted_members', [])
    if (!Array.isArray(list) || !list.length) {
      return m.reply('Tidak ada member yang di-mute di grup ini.')
    }

    let participants = []
    try {
      const meta = await conn.groupMetadata(from)
      participants = meta.participants || []
    } catch {}

    const text = list.map((number, index) => {
      const normalized = String(number).replace(/\D/g, '')
      const participant = participants.find((item) => {
        const participantId = String(item.id || '').replace(/\D/g, '')
        const phoneNumber = String(item.phoneNumber || '').replace(/\D/g, '')
        return participantId === normalized || phoneNumber === normalized
      })
      const name = participant?.notify || participant?.name || participant?.verifiedName || normalized
      return `${index + 1}. ${name} (+${normalized})`
    }).join('\n')

    return m.reply(
      `*DAFTAR MEMBER MUTED*\n\n${text}\n\n` +
      `Ketik *${config.PREFIX}unmute @tag* untuk unmute.\n\n` +
      `> ${config.WM}`
    )
  }

  if (!isAdmin && !m.isOwner) return m.reply('Hanya admin grup yang bisa menggunakan command ini.')

  const target = m.mentionedJid?.[0] || m.quoted?.sender || null
  if (!target) {
    return m.reply(
      `*CARA PAKAI:*\n\n` +
      `- *${config.PREFIX}mute* @tag / reply pesan member\n` +
      `- *${config.PREFIX}unmute* @tag / reply pesan member\n` +
      `- *${config.PREFIX}mutelist* : Lihat daftar member yang di-mute`
    )
  }

  const targetNumber = target.split('@')[0].split(':')[0].replace(/\D/g, '')
  const senderNumber = sender.split('@')[0].split(':')[0].replace(/\D/g, '')
  const botNumber = (conn.user?.id || '').split('@')[0].split(':')[0].replace(/\D/g, '')

  if (targetNumber === senderNumber) return m.reply('Tidak bisa mute diri sendiri.')
  if (targetNumber && targetNumber === botNumber) return m.reply('Tidak bisa mute bot.')

  const userRecord = getUser(target)
  const targetName = userRecord?.name || m.quoted?.pushName || targetNumber

  if (cmd === 'mute') {
    if (isMemberMuted(from, target)) return m.reply(`*${targetName}* sudah di-mute di grup ini.`)
    setMemberMuted(from, target, true)
    return m.reply(
      `*${targetName}* berhasil di-mute!\n\n` +
      `Member ini tidak bisa menggunakan bot di grup ini.\n\n` +
      `> ${config.WM}`,
      { mentions: [target] }
    )
  }

  if (cmd === 'unmute') {
    if (!isMemberMuted(from, target)) return m.reply(`*${targetName}* tidak ada di daftar mute.`)
    setMemberMuted(from, target, false)
    return m.reply(
      `*${targetName}* berhasil di-unmute!\n\n` +
      `Member ini sudah bisa menggunakan bot kembali.\n\n` +
      `> ${config.WM}`,
      { mentions: [target] }
    )
  }
}

handler.command = /^(mute|unmute|mutelist)$/i
handler.tags = ['admin']
handler.help = ['mute']
handler.owner = false
handler.premium = false
handler.limit = false

export default handler
