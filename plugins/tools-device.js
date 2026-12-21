import config from '../config.js'

const DEVICE_MAP = {
  0: 'Android',
  2: 'iOS',
  3: 'Web',
  4: 'Desktop',
}

const getDeviceNumber = (jid) => {
  const match = String(jid || '').match(/:(\d+)@/)
  return match ? Number(match[1]) : null
}

const handler = async (m) => {
  const deviceNumber = m.senderDevice ?? getDeviceNumber(m.sender)
  const deviceType = deviceNumber === null ? 'Unknown' : (DEVICE_MAP[deviceNumber] || 'Unknown')
  const raw = deviceNumber === null ? 'unknown' : deviceNumber

  await m.reply(
    `*INFO DEVICE*\n\n` +
    `◦ *Sender* : ${m.senderNum}\n` +
    `◦ *Tipe* : ${deviceType}\n` +
    `◦ *Raw* : ${raw}\n` +
    `◦ *Chat* : ${m.isGroup ? 'Grup' : 'Private'}\n\n` +
    `> ${config.WM}`
  )
}

handler.command = /^(device|mydevice)$/i
handler.tags = ['tools']
handler.help = ['device']
handler.owner = false
handler.premium = false
handler.limit = false

export default handler
