import config from '../config.js'

const handler = async (m, { conn }) => {
  const { from, isGroup, isAdmin, isBotAdmin } = m

  if (!isGroup) return m.reply('Command ini hanya bisa dipakai di grup.')
  if (!isAdmin && !m.isOwner) return m.reply('Hanya admin grup yang bisa menggunakan command ini.')
  if (!isBotAdmin) return m.reply('Bot harus jadi admin grup untuk menggunakan command ini.')

  const isImg = m.type === 'imageMessage'
  const isQuotImg = m.quoted?.type === 'imageMessage'

  if (!isImg && !isQuotImg) {
    return m.reply(
      `*CARA PAKAI:*\n\n` +
      `Kirim/reply gambar + *${config.PREFIX}setppgc*`
    )
  }

  await conn.sendMessage(from, { react: { text: '⏳', key: m.key } })

  try {
    const buffer = isImg
      ? await m.download()
      : await m.quoted.download()

    if (!buffer || buffer.length < 10) throw new Error('Gagal download gambar')

    await conn.updateProfilePicture(from, buffer)

    await conn.sendMessage(from, { react: { text: '✅', key: m.key } })
    await m.reply(`Foto profil grup berhasil diubah!\n\n> ${config.WM}`)

  } catch (e) {
    await conn.sendMessage(from, { react: { text: '❌', key: m.key } })
    await m.reply(`Gagal mengubah foto profil grup.\nDetail: ${e.message}`)
  }
}

handler.command = /^(setppgc|setpfpgc)$/i
handler.tags = ['admin']
handler.help = ['setppgc']
handler.owner = false
handler.premium = false
handler.limit = false

export default handler