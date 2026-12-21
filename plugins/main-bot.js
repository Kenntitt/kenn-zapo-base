import config from '../config.js'

const handler = async (m) => {
  await m.reply(`Halo, ${m.pushName}! Ada yang bisa ${config.BOTNAME} bantu?`)
}

handler.command = /^bot$/i
handler.tags = ['main']
handler.help = ['bot']
handler.owner = false
handler.premium = false
handler.limit = 1

export default handler
