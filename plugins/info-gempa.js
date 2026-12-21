import https from 'https'
import config from '../config.js'

const BASE = 'https://bmkg.irawan.dev/v1'

const HEADERS = {
  'User-Agent'     : 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept'         : 'application/json, text/plain, */*',
  'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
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

function httpsGetBuffer(url, timeout = 15_000) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, {
      headers: {
        'User-Agent': HEADERS['User-Agent'],
        'Referer'   : 'https://www.bmkg.go.id/',
      },
      timeout,
    }, (res) => {
      if (res.statusCode < 200 || res.statusCode >= 300) {
        res.resume()
        return reject(new Error(`HTTP ${res.statusCode}`))
      }
      const chunks = []
      res.on('data', c => chunks.push(c))
      res.on('end', () => resolve(Buffer.concat(chunks)))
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
      console.log(`[gempa] ${path} attempt ${attempt}: ${e.message}`)
      if (attempt < 3) await sleep(1200 * attempt)
    }
  }

  throw lastErr || new Error('Gagal mengambil data')
}

function fmtWaktu(date, time) {
  return `${date} ${time}`
}

const handler = async (m, { conn }) => {
  const sub = (m.args[0] || '').toLowerCase()

  await conn.sendMessage(m.from, { react: { text: '⏳', key: m.key } })

  try {
    if (sub === '5' || sub === 'besar' || sub === 'm5') {
      const list = await fetchAPI('/earthquake/recent')
      if (!Array.isArray(list) || !list.length) throw new Error('Data kosong')

      let text = `*GEMPA M 5.0+ TERKINI*\n\n`
      list.slice(0, 10).forEach((g, i) => {
        text += `${i + 1}. *M${g.magnitude}* — ${g.region}\n`
        text += `    ${fmtWaktu(g.date_local, g.time_local)} · Kedalaman ${g.depth_km} km\n`
        text += `    ${g.tsunami_potential}\n\n`
      })
      text += `> ${config.WM}`

      await conn.sendMessage(m.from, { react: { text: '✅', key: m.key } })
      return m.reply(text)
    }

    if (sub === 'dirasakan' || sub === 'felt' || sub === 'dirasa') {
      const list = await fetchAPI('/earthquake/felt')
      if (!Array.isArray(list) || !list.length) throw new Error('Data kosong')

      let text = `*GEMPA DIRASAKAN TERKINI*\n\n`
      list.slice(0, 10).forEach((g, i) => {
        text += `${i + 1}. *M${g.magnitude}* — ${g.region}\n`
        text += `    ${fmtWaktu(g.date_local, g.time_local)} · Kedalaman ${g.depth_km} km\n`
        text += `    Dirasakan: ${g.felt_intensity || '-'}\n\n`
      })
      text += `> ${config.WM}`

      await conn.sendMessage(m.from, { react: { text: '✅', key: m.key } })
      return m.reply(text)
    }

    const g = await fetchAPI('/earthquake/latest')
    if (!g) throw new Error('Data gempa terbaru tidak ditemukan')

    const caption =
      `*GEMPA TERBARU*\n\n` +
      `◦ *Waktu*     : ${fmtWaktu(g.date_local, g.time_local)}\n` +
      `◦ *Magnitude* : M${g.magnitude}\n` +
      `◦ *Kedalaman* : ${g.depth_km} km\n` +
      `◦ *Koordinat* : ${g.latitude}, ${g.longitude}\n` +
      `◦ *Wilayah*   : ${g.region}\n` +
      `◦ *Potensi*   : ${g.tsunami_potential}\n` +
      (g.felt_intensity ? `◦ *Dirasakan* : ${g.felt_intensity}\n` : '') +
      `\n*Sumber:* BMKG\n\n` +
      `> ${config.WM}`

    if (g.shakemap_url) {
      try {
        const imgBuf = await httpsGetBuffer(g.shakemap_url)
        await conn.sendMessage(m.from, { react: { text: '✅', key: m.key } })
        return await conn.sendMessage(m.from, { image: imgBuf, caption }, { quoted: m })
      } catch (e) {
        console.log('[gempa] Shakemap gagal:', e.message)
      }
    }

    await conn.sendMessage(m.from, { react: { text: '✅', key: m.key } })
    return m.reply(caption)

  } catch (err) {
    console.error('[gempa] Error:', err.message)
    await conn.sendMessage(m.from, { react: { text: '❌', key: m.key } })
    await m.reply(
      `Gagal ambil data gempa.\n\n` +
      `Detail: ${err.message}\n\n` +
      `> ${config.WM}`
    )
  }
}

handler.command = /^(gempa|earthquake)$/i
handler.tags    = ['info']
handler.help    = ['gempa']
handler.owner   = false
handler.premium = false
handler.limit   = false

export default handler