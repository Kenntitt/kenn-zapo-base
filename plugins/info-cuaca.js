import https from 'https'
import config from '../config.js'

const BASE = 'https://bmkg.irawan.dev/v1'

const KOTA = {
  'jakarta'        : '31.71.03.1001',
  'jakartapusat'   : '31.71.03.1001',
  'jakartaselatan' : '31.74.04.1001',
  'jakartautara'   : '31.72.01.1001',
  'jakartabarat'   : '31.73.01.1001',
  'jakartatimur'   : '31.75.01.1001',
  'bandung'        : '32.73.11.1001',
  'bekasi'         : '32.75.02.1001',
  'bogor'          : '32.01.01.1001',
  'depok'          : '32.76.01.1001',
  'tangerang'      : '36.71.01.1001',
  'serang'         : '36.73.01.1001',
  'surabaya'       : '35.78.22.1001',
  'malang'         : '35.73.01.1001',
  'semarang'       : '33.74.01.1001',
  'solo'           : '33.72.01.1001',
  'surakarta'      : '33.72.01.1001',
  'yogyakarta'     : '34.71.01.1001',
  'jogja'          : '34.71.01.1001',
  'medan'          : '12.71.01.1001',
  'palembang'      : '16.71.01.1001',
  'pekanbaru'      : '14.71.01.1001',
  'padang'         : '13.71.01.1001',
  'bandarlampung'  : '18.71.01.1001',
  'lampung'        : '18.71.01.1001',
  'bandaaceh'      : '11.71.01.1001',
  'aceh'           : '11.71.01.1001',
  'batam'          : '21.71.01.1001',
  'makassar'       : '73.71.01.1001',
  'manado'         : '71.71.01.1001',
  'denpasar'       : '51.71.01.1001',
  'bali'           : '51.71.01.1001',
  'mataram'        : '52.71.01.1001',
  'kupang'         : '53.71.01.1001',
  'samarinda'      : '64.72.01.1001',
  'balikpapan'     : '64.71.01.1001',
  'banjarmasin'    : '63.71.01.1001',
  'pontianak'      : '61.71.01.1001',
  'palangkaraya'   : '62.71.01.1001',
  'jayapura'       : '94.71.01.1001',
  'ambon'          : '81.71.01.1001',
  'ternate'        : '82.71.01.1001',
  'kendari'        : '74.71.01.1001',
  'palu'           : '72.71.01.1001',
  'gorontalo'      : '75.71.01.1001',
}

const HEADERS = {
  'User-Agent'     : 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept'         : 'application/json, text/plain, */*',
  'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
}

function resolveKota(input) {
  if (!input) return null
  const clean = input.toLowerCase().replace(/[\s\-_]/g, '')
  if (KOTA[clean]) return { adm4: KOTA[clean], label: input }
  if (/^\d{2}\.\d{2}\.\d{2}\.\d{4}$/.test(input)) return { adm4: input, label: input }
  return null
}

function httpsGetJSON(url, timeout = 20_000) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers: HEADERS, timeout }, (res) => {
      if (res.statusCode < 200 || res.statusCode >= 300) {
        res.resume()
        return reject(new Error(`HTTP ${res.statusCode}`))
      }
      let data = ''
      res.setEncoding('utf8')
      res.on('data', c => data += c)
      res.on('end', () => {
        try {
          const json = JSON.parse(data)
          if (!json.ok) return reject(new Error(json.error?.message || 'API error'))
          resolve(json.data)
        } catch (e) { reject(e) }
      })
    })

    req.on('timeout', () => { req.destroy(); reject(new Error('Timeout')) })
    req.on('error', reject)
  })
}

const sleep = ms => new Promise(r => setTimeout(r, ms))

async function fetchAPI(path) {
  let lastErr = null

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      return await httpsGetJSON(`${BASE}${path}`)
    } catch (e) {
      lastErr = e
      console.log(`[cuaca] ${path} attempt ${attempt}: ${e.message}`)
      if (attempt < 3) await sleep(1200 * attempt)
    }
  }

  throw lastErr || new Error('Gagal mengambil data')
}

function formatSlot(s) {
  const time = s.datetime_local?.split(' ')[1]?.slice(0, 5) || ''
  return (
    `◦ ${time} · ${s.weather_id || s.weather} · ${s.temperature_c}°C · ${s.humidity_percent}% RH\n` +
    `   Angin ${s.wind_speed_kmh} km/jam dari ${s.wind_from}\n`
  )
}

const handler = async (m, { conn }) => {
  const query = m.text?.trim()

  if (!query) {
    const listKota = Object.keys(KOTA).slice(0, 12).map(k => k.replace(/^./, c => c.toUpperCase())).join(', ')
    return m.reply(
      `*CUACA BMKG*\n\n` +
      `Format: *${m.prefix}${m.command} <kota>*\n\n` +
      `Contoh:\n` +
      `◦ *${m.prefix}${m.command} jakarta*\n` +
      `◦ *${m.prefix}${m.command} bandung*\n` +
      `◦ *${m.prefix}${m.command} tebet* (nama kelurahan/kecamatan)\n` +
      `◦ *${m.prefix}${m.command} 31.71.03.1001* (kode adm4)\n\n` +
      `Kota populer:\n${listKota}, dll.\n\n` +
      `> ${config.WM}`
    )
  }

  await conn.sendMessage(m.from, { react: { text: '⏳', key: m.key } })

  try {
    let forecast
    let location

    const resolved = resolveKota(query)

    if (resolved) {
      const data = await fetchAPI(`/weather/${encodeURIComponent(resolved.adm4)}`)
      forecast = data.slots || []
      location = data.location
    } else {
      const data = await fetchAPI(`/weather/search?q=${encodeURIComponent(query)}`)
      if (!data?.matched) throw new Error('Lokasi tidak ditemukan')
      forecast = data.forecast?.slots || []
      location = data.forecast?.location
    }

    if (!forecast.length || !location) {
      throw new Error('Data cuaca tidak tersedia')
    }

    let text =
      `*CUACA BMKG*\n\n` +
      `◦ *Lokasi*   : ${location.village || '-'}\n` +
      `◦ *Kecamatan*: ${location.district || '-'}\n` +
      `◦ *Kota*     : ${location.city || '-'}\n` +
      `◦ *Provinsi* : ${location.province || '-'}\n\n`

    forecast.slice(0, 8).forEach(s => {
      text += formatSlot(s)
    })

    text += `\n*Sumber:* BMKG\n\n`
    text += `> ${config.WM}`

    await conn.sendMessage(m.from, { react: { text: '✅', key: m.key } })
    await m.reply(text)

  } catch (err) {
    console.error('[cuaca] Error:', err.message)
    await conn.sendMessage(m.from, { react: { text: '❌', key: m.key } })
    await m.reply(
      `Gagal ambil data cuaca.\n\n` +
      `Detail: ${err.message}\n\n` +
      `> ${config.WM}`
    )
  }
}

handler.command = /^cuaca$/i
handler.tags    = ['info']
handler.help    = ['cuaca <kota>']
handler.owner   = false
handler.premium = false
handler.limit   = false

export default handler