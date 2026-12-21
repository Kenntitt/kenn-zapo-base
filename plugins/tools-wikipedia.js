import config from '../config.js'

async function fetchWiki(lang, query) {
  const url = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(query)}?redirect=true`
  const res = await fetch(url, {
    headers: { 'User-Agent': 'KennBot/1.0 (https://github.com/Kenntitt)' },
  })
  if (!res.ok) return null
  return await res.json()
}

async function fetchImage(url) {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } })
    if (!res.ok) return null
    return Buffer.from(await res.arrayBuffer())
  } catch {
    return null
  }
}

const handler = async (m, { conn }) => {
  const query = m.text?.trim()

  if (!query) {
    return m.reply(
      `*WIKIPEDIA*\n\n` +
      `Format: *${m.prefix}${m.command} <topik>*\n\n` +
      `Contoh:\n` +
      `◦ *${m.prefix}${m.command} Soekarno*\n` +
      `◦ *${m.prefix}${m.command} Artificial intelligence*\n\n` +
      `> ${config.WM}`
    )
  }

  await conn.sendMessage(m.from, { react: { text: '⏳', key: m.key } })

  try {
    let data = await fetchWiki('id', query)
    
    if (!data) {
      data = await fetchWiki('en', query)
    }

    if (!data) {
      await conn.sendMessage(m.from, { react: { text: '❌', key: m.key } })
      return m.reply(`Artikel *${query}* tidak ditemukan di Wikipedia.\n\n> ${config.WM}`)
    }

    if (data.type === 'disambiguation') {
      await conn.sendMessage(m.from, { react: { text: '⚠️', key: m.key } })
      return m.reply(`Topik *${query}* memiliki banyak arti. Silakan perjelas pencarianmu.\n\n> ${config.WM}`)
    }

    const title = data.title || query
    const extract = data.extract || 'Tidak ada ringkasan.'
    const description = data.description ? `◦ *Deskripsi* : ${data.description}\n` : ''
    const url = data.content_urls?.desktop?.page || `https://${data.lang || 'id'}.wikipedia.org/wiki/${encodeURIComponent(title)}`

    const shortExtract = extract.length > 1200 ? extract.slice(0, 1200) + '...' : extract

    const caption =
      `*WIKIPEDIA*\n\n` +
      `◦ *Judul* : ${title}\n` +
      description +
      `\n${shortExtract}\n\n` +
      `◦ *Sumber* : ${url}\n\n` +
      `> ${config.WM}`

    await conn.sendMessage(m.from, { react: { text: '✅', key: m.key } })

    if (data.thumbnail?.source) {
      const imgBuf = await fetchImage(data.thumbnail.source)
      if (imgBuf) {
        await conn.sendMessage(m.from, { image: imgBuf, caption }, { quoted: m })
        return
      }
    }

    await m.reply(caption)

  } catch (err) {
    console.error('[wikipedia] Error:', err.message)
    await conn.sendMessage(m.from, { react: { text: '❌', key: m.key } })
    await m.reply(`Gagal mengambil data dari Wikipedia.\n\nDetail: ${err.message}\n\n> ${config.WM}`)
  }
}

handler.command = /^(wiki|wikipedia)$/i
handler.tags    = ['tools']
handler.help    = ['wiki <topik>']
handler.owner   = false
handler.premium = false
handler.limit   = 1

export default handler