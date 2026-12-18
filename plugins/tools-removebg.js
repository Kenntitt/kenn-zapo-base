import config from '../config.js'
import { puticu, uguu, catbox, litterbox, quax } from '../lib/scrape.js'

const WM = config.WM

const txt = (title, lines) =>
  `*${title}*\n\n` + lines.map(v => `◦ ${v}`).join('\n') + `\n\n> ${WM}`

const uploadWithFallback = async (buffer) => {
  const uploaders = [
    { name: 'puticu', fn: () => puticu(buffer, 'image/jpeg') },
    { name: 'uguu', fn: () => uguu(buffer, 'jpg') },
    { name: 'catbox', fn: () => catbox(buffer, 'jpg') },
    { name: 'litterbox', fn: () => litterbox(buffer, 'jpg') },
    { name: 'quax', fn: () => quax(buffer, 'jpg') }
  ]

  let lastErr = null

  for (const u of uploaders) {
    try {
      const url = await u.fn()
      if (url && /^https?:\/\//.test(url)) {
        console.log(`[removebg] upload berhasil via ${u.name}`)
        return url
      }
    } catch (e) {
      lastErr = e
      console.log(`[removebg] ${u.name} gagal: ${e.message}`)
    }
  }

  throw lastErr || new Error('Semua uploader gagal')
}

const handler = async (m, { conn }) => {
  const isImage = (type) => type === 'imageMessage'

  const hasDirectImg = isImage(m.type)
  const hasQuotedImg = m.quoted && isImage(m.quoted.type)
  const isUrl = m.q && /^https?:\/\//i.test(m.q.trim())

  if (!hasDirectImg && !hasQuotedImg && !isUrl) {
    return m.reply(txt('REMOVE BG', [
      'Kirim atau reply gambar dengan command ini.',
      `Contoh: ${m.prefix}${m.command} (reply gambar)`,
      `Atau: ${m.prefix}${m.command} https://link-gambar.com/x.jpg`
    ]))
  }

  await conn.sendMessage(m.from, { react: { text: '⏳', key: m.key } }).catch(() => {})

  try {
    let imageUrl = ''

    if (isUrl) {
      imageUrl = m.q.trim()
    } else {
      const source = hasQuotedImg ? m.quoted : m
      const imgBuf = await source.download()

      if (!imgBuf || imgBuf.length < 100) {
        throw new Error('Gagal download gambar dari WhatsApp')
      }

      imageUrl = await uploadWithFallback(imgBuf)
    }

    const apiUrl = `https://apiii-xrina.my.id/tools/removebg?url=${encodeURIComponent(imageUrl)}`
    const res = await fetch(apiUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } })

    if (!res.ok) throw new Error(`HTTP ${res.status}`)

    const contentType = res.headers.get('content-type') || ''
    if (contentType.includes('application/json')) {
      const json = await res.json().catch(() => ({}))
      throw new Error(json.message || 'API mengembalikan error')
    }

    const resultBuffer = Buffer.from(await res.arrayBuffer())
    if (resultBuffer.length < 100) throw new Error('Hasil gambar tidak valid')

    await conn.sendMessage(m.from, {
      image: resultBuffer,
      caption: txt('REMOVE BG', ['Berhasil menghapus background.'])
    }, { quoted: m })

    await conn.sendMessage(m.from, { react: { text: '✅', key: m.key } }).catch(() => {})

  } catch (e) {
    console.error('[removebg] Error:', e.message)
    await conn.sendMessage(m.from, { react: { text: '❌', key: m.key } }).catch(() => {})
    await m.reply(txt('ERROR', [`Gagal memproses: ${e.message}`]))
  }
}

handler.command = /^(removebg|rmbg|rbg)$/i
handler.tags    = ['tools']
handler.help    = ['removebg (reply gambar)']
handler.owner   = false
handler.premium = false
handler.limit   = true

export default handler