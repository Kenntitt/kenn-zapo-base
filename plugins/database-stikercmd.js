import crypto from 'node:crypto'
import { getStickerCmd } from '../lib/database/stickercmd.js'
import config from '../config.js'

const handler = async (m, { conn, plugins }) => {
  if (m.type !== 'stickerMessage' || m.fromMe) return

  try {
    const buffer = await m.download()
    const hash = crypto.createHash('sha256').update(buffer).digest('base64')
    const entry = getStickerCmd(hash)
    if (!entry) return

    const rawText = entry.text || ''
    const prefixes = Array.isArray(config.PREFIX) ? config.PREFIX : [config.PREFIX || '.']
    const prefix = prefixes.find((value) => rawText.startsWith(value))

    if (prefix) {
      const withoutPrefix = rawText.slice(prefix.length).trim()
      const [command, ...rest] = withoutPrefix.split(/\s+/)
      const argsText = rest.join(' ')
      const target = plugins.find(({ regex, plugin }) => {
        return !plugin.noPrefix && regex.test(command)
      })

      if (!target) return m.reply(`Perintah *${prefix}${command}* tidak ditemukan dari sticker command.`)

      m.command = command.toLowerCase()
      m.text = argsText
      m.args = argsText ? argsText.split(/\s+/) : []
      m.q = argsText
      m.prefix = prefix

      try {
        await target.plugin(m, { conn, plugins })
      } catch (error) {
        console.error('[StickerCmd] Error:', error.message)
      }
      return
    }

    await m.reply(rawText, { mentions: entry.mentionedJid || [] })
  } catch (error) {
    console.error('[StickerCmd] Error:', error.message)
  }
}

handler.command = /^$/
handler.noPrefix = true
handler.tags = []
handler.help = []
handler.owner = false
handler.premium = false
handler.limit = false

export default handler
