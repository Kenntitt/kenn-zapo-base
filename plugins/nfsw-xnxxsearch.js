import { parseArgs } from 'node:util'
import * as cheerio from 'cheerio'

const BASE = 'https://www.xnxx.com'
const USAGE = '.xnxxs kata kunci [-p halaman] [-l jumlah]'

const txt = (title, lines) =>
  `*${title}*\n\n${lines.map(line => `◦ ${line}`).join('\n')}\n\n> © Kenn`

function positiveInt(value, label, max = Number.MAX_SAFE_INTEGER) {
  const n = Number(value)
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(n) || n < 1 || n > max) {
    throw new Error(`${label} harus berupa bilangan bulat dari 1${max === Number.MAX_SAFE_INTEGER ? ' ke atas' : ` sampai ${max}`}.`)
  }
  return n
}

function readItems(html, limit) {
  const $ = cheerio.load(html)
  const items = new Map()

  function collect(el) {
    const a = $(el)
    const url = URL.parse(a.attr('href') || '', BASE)
    if (!url || url.origin !== BASE) return

    const id = url.pathname.match(/^\/video-([a-z0-9]+)(?:\/|$)/i)?.[1]
      || url.pathname.match(/^\/video(\d+)(?:\/|$)/)?.[1]
    if (!id || items.has(id)) return

    const card = a.closest('div[id^="video_"], .thumb-block')
    const title = card.find('.title a').first()
    const clean = value => (value || '').replace(/\s+/g, ' ').trim()

    items.set(id, {
      title: clean(title.attr('title')) || clean(title.text()) || clean(a.attr('title')) || clean(a.text()) || `Video ${id}`,
      duration: clean(card.find('.duration').first().text()),
      quality: clean(card.find('.video-hd-mark').first().text()),
      url: `${BASE}${url.pathname}`
    })
    if (items.size >= limit) return false
  }

  $('.mozaique a[href*="/video"], .thumb-block a[href*="/video"], div[id^="video_"] a[href*="/video"]').each((_, el) => collect(el))
  if (!items.size) $('a[href*="/video"]').each((_, el) => collect(el))
  return [...items.values()]
}

const handler = async (m, { conn }) => {
  await conn.sendMessage(m.from, { react: { text: '⏳', key: m.key } }).catch(() => {})

  try {
    const { values, positionals } = parseArgs({
      args: (m.q || '').trim().split(/\s+/).filter(Boolean),
      allowPositionals: true,
      options: {
        page: { type: 'string', short: 'p', default: '1' },
        limit: { type: 'string', short: 'l', default: '5' }
      }
    })

    const query = positionals.join(' ').replace(/^"(.*)"$/, '$1').trim()
    if (!query) return await m.reply(txt('CARA PAKAI', [USAGE]))

    const page = positiveInt(values.page, 'Halaman')
    const limit = positiveInt(values.limit, 'Jumlah hasil', 20)
    const key = encodeURIComponent(query).replace(/%20/g, '+')
    const url = `${BASE}/search/${key}${page === 1 ? '' : `/${page}`}`
    const res = await fetch(url, {
      headers: {
        'user-agent': 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
        'accept': 'text/html,application/xhtml+xml',
        'accept-language': 'id-ID,id;q=0.9,en;q=0.7',
        'referer': `${BASE}/`
      }
    })
    if (!res.ok) throw new Error(`Situs mengembalikan HTTP ${res.status}.`)

    const items = readItems(await res.text(), limit)
    if (!items.length) {
      return await m.reply(txt('HASIL KOSONG', [`Tidak ada hasil yang terbaca untuk “${query}” di halaman ${page}.`]))
    }

    const rows = items.map((item, i) => {
      const meta = [item.duration, item.quality].filter(Boolean).join(' · ')
      return `*${i + 1}. ${item.title}*${meta ? `\n${meta}` : ''}\n${item.url}`
    })
    await conn.sendMessage(m.from, { react: { text: '✅', key: m.key } }).catch(() => {})
await m.reply(txt('PENCARIAN XNXX', [`*Kata kunci*: ${query}`, `*Halaman*: ${page} · *Hasil*: ${items.length}`, ...rows]))
  } catch (e) {
  await conn.sendMessage(m.from, { react: { text: '❌', key: m.key } }).catch(() => {})
  const message = e.code?.startsWith('ERR_PARSE_ARGS') ? `Format opsi salah. Gunakan ${USAGE}` : e.message
  await m.reply(txt('PENCARIAN GAGAL', [message || 'Terjadi kesalahan saat memproses pencarian.']))
}
}

handler.command = /^xnxxs$/i
handler.tags = ['nfsw']
handler.help = ['xnxxs <kata kunci> [-p halaman] [-l jumlah]']
handler.owner = false
handler.premium = false
handler.limit = true

export default handler