import config from '../config.js'
import * as cheerio from 'cheerio'

const WM = config.WM
const BASE_URL = 'https://kingbokep.tv'

const txt = (title, lines) =>
  `*${title}*\n\n` + lines.map(value => `◦ ${value}`).join('\n') + `\n\n> ${WM}`

const absoluteUrl = (value, base = BASE_URL) => {
  if (!value) return null

  try {
    return new URL(value, base).href
  } catch {
    return null
  }
}

const requestHtml = async url => {
  const response = await fetch(url, {
    headers: {
      accept: 'text/html,application/xhtml+xml',
      'user-agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36'
    }
  })

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`)
  }

  return response.text()
}

const titleFromSlug = url => {
  try {
    const pathname = new URL(url).pathname
    const slug = pathname.split('/').filter(Boolean).pop() || ''

    return decodeURIComponent(slug)
      .replace(/[-_]+/g, ' ')
      .replace(/\s+/g, ' ')
      .replace(/\b\w/g, value => value.toUpperCase())
      .trim() || 'Video tanpa judul'
  } catch {
    return 'Video tanpa judul'
  }
}

const getTitle = (link, card, url) => {
  const values = [
    link.attr('title'),
    link.attr('aria-label'),
    link.attr('data-title'),
    card.find('h1, h2, h3, h4, .video-title, .card-title').first().text(),
    card.find('img').first().attr('alt'),
    link.text()
  ]
    .map(value => value?.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .filter(value => !/^(video|lihat video|play|watch)$/i.test(value))

  return values[0] || titleFromSlug(url)
}

const searchVideos = async keyword => {
  const searchUrl = `${BASE_URL}/search/?keyword=${encodeURIComponent(keyword)}`
  const html = await requestHtml(searchUrl)
  const $ = cheerio.load(html)
  const results = []

  $('a[href*="/view/"]').each((index, element) => {
    const link = $(element)
    const href = link.attr('href')
    const url = absoluteUrl(href, searchUrl)

    if (!url) return
    if (results.some(item => item.url === url)) return

    const card = link.closest('li, article, .video-card, .card').first()
    const image = card.find('img').first()
    const title = getTitle(link, card, url)
    const thumbnail = absoluteUrl(
      image.attr('data-src') || image.attr('src'),
      searchUrl
    )

    results.push({
      title,
      url,
      thumbnail
    })
  })

  return results
}

const handler = async (m, { conn }) => {
  const query = m.q?.trim()

  if (!query) {
    return m.reply(txt('FORMAT', [
      'Masukkan kata kunci pencarian.',
      'Contoh: .cari pramugari'
    ]))
  }

  await conn.sendMessage(m.from, {
    react: {
      text: '⏳',
      key: m.key
    }
  }).catch(() => {})

  try {
    const results = await searchVideos(query)

    if (!results.length) {
      await conn.sendMessage(m.from, {
        react: {
          text: '❌',
          key: m.key
        }
      }).catch(() => {})

      return m.reply(txt('TIDAK DITEMUKAN', [
        `Tidak ada hasil untuk: ${query}`
      ]))
    }

    const lines = results.slice(0, 8).map((item, index) => {
      return `${index + 1}. *${item.title}*\n${item.url}`
    })

    await conn.sendMessage(m.from, {
      react: {
        text: '✅',
        key: m.key
      }
    }).catch(() => {})

    await m.reply(txt('HASIL PENCARIAN', lines))
  } catch (error) {
    await conn.sendMessage(m.from, {
      react: {
        text: '❌',
        key: m.key
      }
    }).catch(() => {})

    await m.reply(txt('ERROR', [
      `Gagal mencari video: ${error.message}`
    ]))
  }
}

handler.command = /^(kbs)$/i
handler.tags = ['nfsw']
handler.help = ['kbs <keyword>']
handler.owner = false
handler.premium = false
handler.limit = true

export default handler