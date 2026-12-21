import crypto from 'node:crypto'
import { getStickerCmd, setStickerCmdLock } from '../lib/database/stickercmd.js'

const handler = async (m, { conn }) => {
  if (!m.quoted) return m.reply('Reply stiker yang mau dikunci/dibuka.')
  if (m.quoted.type !== 'stickerMessage') return m.reply('Pesan yang di-reply harus berupa stiker.')

  try {
    const buffer = await m.quoted.download()
    const hash = crypto.createHash('sha256').update(buffer).digest('base64')

    const existing = getStickerCmd(hash)
    if (!existing) return m.reply('Stiker ini belum punya perintah yang di-set.')

    const willLock = !/^un/i.test(m.command)
    await setStickerCmdLock(hash, willLock)

    await m.reply(willLock ? 'Perintah stiker dikunci.' : 'Perintah stiker dibuka.')

  } catch (err) {
    console.error('[lockcmd] Error:', err.message)
    await m.reply(`Gagal.\nDetail: ${err.message}`)
  }
}

handler.command = /^(un)?lockcmd$/i
handler.tags = ['database']
handler.help = ['lockcmd (reply stiker)', 'unlockcmd (reply stiker)']
handler.owner = true
handler.premium = false
handler.limit = false

export default handler