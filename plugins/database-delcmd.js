import crypto from 'node:crypto'
import { getStickerCmd, deleteStickerCmd } from '../lib/database/stickercmd.js'

const handler = async (m, { conn }) => {
  if (!m.quoted) return m.reply(`Balas stiker dengan perintah *${m.prefix}${m.command}*`)
  if (m.quoted.type !== 'stickerMessage') return m.reply('Pesan yang di-reply harus berupa stiker.')

  try {
    const buffer = await m.quoted.download()
    const hash = crypto.createHash('sha256').update(buffer).digest('base64')

    const existing = getStickerCmd(hash)
    if (!existing) return m.reply('Stiker ini belum punya perintah yang di-set.')
    if (existing.locked) return m.reply('Kamu tidak memiliki izin untuk menghapus perintah stiker ini (terkunci).')

    await deleteStickerCmd(hash)
    await m.reply('Berhasil menghapus perintah stiker.')

  } catch (err) {
    console.error('[delcmd] Error:', err.message)
    await m.reply(`Gagal menghapus.\nDetail: ${err.message}`)
  }
}

handler.command = /^delcmd$/i
handler.tags = ['database']
handler.help = ['delcmd (reply stiker)']
handler.owner = true
handler.premium = false
handler.limit = false

export default handler