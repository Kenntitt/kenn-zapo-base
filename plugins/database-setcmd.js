import crypto from 'node:crypto'
import { getStickerCmd, setStickerCmd } from '../lib/database/stickercmd.js'

const handler = async (m, { conn }) => {
  if (!m.quoted) return m.reply(`Balas stiker dengan perintah *${m.prefix}${m.command} <teks>*`)
  if (m.quoted.type !== 'stickerMessage') return m.reply('Pesan yang di-reply harus berupa stiker.')

  const text = m.text?.trim()
  if (!text) {
    return m.reply(
      `*PENGGUNAAN:*\n` +
      `*${m.prefix}${m.command} <teks>*\n\n` +
      `*Contoh:*\n` +
      `*${m.prefix}${m.command} tes*`
    )
  }

  try {
    const buffer = await m.quoted.download()
    const hash = crypto.createHash('sha256').update(buffer).digest('base64')

    const existing = getStickerCmd(hash)
    if (existing?.locked) {
      return m.reply('Kamu tidak memiliki izin untuk mengubah perintah stiker ini (terkunci).')
    }

    await setStickerCmd(hash, {
      text,
      mentionedJid: m.mentionedJid || [],
      creator: m.sender,
      locked: false,
    })

    await m.reply('Berhasil menyimpan perintah stiker.')

  } catch (err) {
    console.error('[setcmd] Error:', err.message)
    await m.reply(`Gagal menyimpan.\nDetail: ${err.message}`)
  }
}

handler.command = /^setcmd$/i
handler.tags = ['database']
handler.help = ['setcmd <teks>']
handler.owner = true
handler.premium = false
handler.limit = false

export default handler