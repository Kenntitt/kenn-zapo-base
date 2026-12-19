import config from '../config.js'

const WM = config.WM
const USER_AGENT = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36'
const REQUEST_HEADERS = {
  'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'accept-language': 'en-US,en;q=0.8,id;q=0.6',
  'user-agent': USER_AGENT
}

const SKIP_KEYS = new Set([
  'id', 'shortId', 'secUid', 'uniqueId', 'uid',
  'avatarLarger', 'avatarMedium', 'avatarThumb', 'avatar'
])

const applyReadMore = (text) => {
  const lines = text.split('\n')
  if (lines.length <= 1) return text
  return `${lines[0]}\u200E\n${lines.slice(1).join('\n')}`
}

const cleanVal = (v) => {
  if (v === null || v === undefined) return null
  if (typeof v === 'string') return v.trim() || null
  if (typeof v === 'number' || typeof v === 'boolean') return String(v)
  if (Array.isArray(v)) {
    if (!v.length) return null
    const items = v.map(cleanVal).filter(Boolean)
    return items.length ? items.join(', ') : null
  }
  if (typeof v === 'object') {
    const entries = Object.entries(v).map(([k, val]) => {
      const c = cleanVal(val)
      return c !== null ? `${k}: ${c}` : null
    }).filter(Boolean)
    return entries.length ? entries.join(', ') : null
  }
  return null
}

const cleanUsername = (input) => {
  const value = String(input || '').trim().replace(/^@/, '')
  if (!value) throw new Error('Username wajib diisi.')

  let username = value
  if (/^https?:\/\//i.test(value)) {
    const url = new URL(value)
    if (!/(^|\.)tiktok\.com$/i.test(url.hostname)) {
      throw new Error('URL harus berasal dari tiktok.com.')
    }
    username = url.pathname.split('/').filter(Boolean)[0]?.replace(/^@/, '') || ''
  }

  if (!/^[a-zA-Z0-9._-]{1,64}$/.test(username)) {
    throw new Error('Username TikTok tidak valid.')
  }
  return username
}

const parseJsonScript = (html, id) => {
  const pattern = new RegExp(`<script[^>]+id=["']${id}["'][^>]*>([\\s\\S]*?)<\\/script>`, 'i')
  const match = html.match(pattern)
  if (!match) return null
  try { return JSON.parse(match[1].trim()) } catch { return null }
}

const findUserInfo = (value) => {
  if (!value || typeof value !== 'object') return null
  if (value.userInfo?.user && (value.userInfo.stats || value.userInfo.user.stats)) {
    return value.userInfo
  }
  if (value.user && (value.stats || value.user.stats)) {
    return { user: value.user, stats: value.stats || value.user.stats }
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findUserInfo(item)
      if (found) return found
    }
    return null
  }
  for (const item of Object.values(value)) {
    const found = findUserInfo(item)
    if (found) return found
  }
  return null
}

const parseProfile = (html, username) => {
  const universal = parseJsonScript(html, '__UNIVERSAL_DATA_FOR_REHYDRATION__')
  const sigi = parseJsonScript(html, 'SIGI_STATE')
  let info = findUserInfo(universal) || findUserInfo(sigi)

  if (!info && sigi?.UserModule?.users && sigi.UserModule.users[username]) {
    const user = sigi.UserModule.users[username]
    const stats = sigi.UserModule.stats?.[username] || user.stats || {}
    info = { user, stats }
  }

  if (!info) {
    throw new Error('Profil tidak ditemukan atau TikTok mengembalikan verifikasi/blokir.')
  }

  return { user: info.user || {}, stats: info.stats || {} }
}

const downloadAvatar = async (url) => {
  if (!url) return null
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        'Accept': 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        'Referer': 'https://www.tiktok.com/'
      }
    })
    if (!res.ok) return null
    const buffer = Buffer.from(await res.arrayBuffer())
    return buffer.length > 1000 ? buffer : null
  } catch {
    return null
  }
}

const handler = async (m, { conn }) => {
  const input = m.q?.trim()

  if (!input) {
    return m.reply(`*TIKTOK STALK*\n\n◦ Masukkan username atau URL profil TikTok.\n◦ Contoh: ${m.prefix}${m.command} kenn_store10\n\n> ${WM}`)
  }

  await conn.sendMessage(m.from, { react: { text: '⏳', key: m.key } }).catch(() => {})

  try {
    const username = cleanUsername(input)
    const profileUrl = `https://www.tiktok.com/@${encodeURIComponent(username)}`
    const response = await fetch(profileUrl, {
      headers: REQUEST_HEADERS,
      redirect: 'follow',
      signal: AbortSignal.timeout(20000)
    })

    const html = await response.text()
    if (!response.ok) throw new Error(`TikTok mengembalikan HTTP ${response.status}.`)
    if (/captcha|verify to continue|robot/i.test(html) && html.length < 100000) {
      throw new Error('TikTok meminta verifikasi/CAPTCHA.')
    }

    const { user, stats } = parseProfile(html, username)

    let body = `*TIKTOK STALK*\n`
    body += `_@${username}_\n\n`

    body += `*USER*\n`
    for (const [k, v] of Object.entries(user)) {
      if (SKIP_KEYS.has(k)) continue
      const val = cleanVal(v)
      if (val === null) continue
      body += `◦ *${k}* : ${val}\n`
    }

    body += `\n*STATS*\n`
    for (const [k, v] of Object.entries(stats)) {
      const val = cleanVal(v)
      if (val === null) continue
      body += `◦ *${k}* : ${val}\n`
    }

    body += `\n> ${WM}`

    const finalCaption = applyReadMore(body)
    const avatarBuffer = await downloadAvatar(user.avatarLarger || user.avatarMedium || user.avatarThumb)

    if (avatarBuffer) {
      await conn.sendMessage(m.from, {
        image: avatarBuffer,
        caption: finalCaption
      }, { quoted: m })
    } else {
      await m.reply(finalCaption)
    }

    await conn.sendMessage(m.from, { react: { text: '✅', key: m.key } }).catch(() => {})

  } catch (e) {
    console.error('[TTStalk] Error:', e.message)
    await conn.sendMessage(m.from, { react: { text: '❌', key: m.key } }).catch(() => {})
    await m.reply(`*ERROR*\n\n◦ Gagal memproses: ${e.message}\n\n> ${WM}`)
  }
}

handler.command = /^(ttstalk|stalktt)$/i
handler.tags    = ['tools']
handler.help    = ['ttstalk <username/url>']
handler.owner   = false
handler.premium = false
handler.limit   = true

export default handler
