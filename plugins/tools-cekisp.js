import config from '../config.js'

const WM = config.WM

const txt = (title, lines) =>
  `*${title}*\n\n` + lines.map(v => `◦ ${v}`).join('\n') + `\n\n> ${WM}`

const fetchJson = async (url, timeout = 10000) => {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeout)
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36' },
      signal: ctrl.signal
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await res.json()
  } finally {
    clearTimeout(timer)
  }
}

const getInfoIpApi = async (target) => {
  const q = target || ''
  const fields = 'status,message,country,countryCode,region,regionName,city,zip,lat,lon,timezone,isp,org,as,asname,reverse,mobile,proxy,hosting,query'
  const data = await fetchJson(`http://ip-api.com/json/${q}?fields=${fields}&lang=id`)
  if (data.status !== 'success') throw new Error(data.message || 'Gagal mengambil data')
  return {
    ip: data.query,
    isp: data.isp || '-',
    org: data.org || '-',
    asn: data.as || '-',
    asname: data.asname || '-',
    country: data.country,
    countryCode: data.countryCode,
    region: data.regionName,
    city: data.city,
    zip: data.zip || '-',
    lat: data.lat,
    lon: data.lon,
    timezone: data.timezone,
    reverse: data.reverse || '-',
    mobile: !!data.mobile,
    proxy: !!data.proxy,
    hosting: !!data.hosting
  }
}

const getInfoIpInfo = async (target) => {
  const url = target ? `https://ipinfo.io/${target}/json` : 'https://ipinfo.io/json'
  const data = await fetchJson(url)
  const [lat, lon] = (data.loc || ',').split(',')
  return {
    ip: data.ip,
    isp: data.org || '-',
    org: data.org || '-',
    asn: data.org || '-',
    asname: '-',
    country: data.country || '-',
    countryCode: data.country || '-',
    region: data.region || '-',
    city: data.city || '-',
    zip: data.postal || '-',
    lat: lat || '-',
    lon: lon || '-',
    timezone: data.timezone || '-',
    reverse: data.hostname || '-',
    mobile: null,
    proxy: null,
    hosting: null
  }
}

const handler = async (m, { conn }) => {
  const target = (m.q || '').trim()

  // Validasi kalau user input IP
  if (target && !/^(\d{1,3}\.){3}\d{1,3}$/.test(target) && !/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(target)) {
    return m.reply(txt('CEK ISP', [
      'Format tidak valid.',
      `Contoh: ${m.prefix}${m.command}`,
      `Atau: ${m.prefix}${m.command} 8.8.8.8`
    ]))
  }

  await conn.sendMessage(m.from, { react: { text: '🌐', key: m.key } }).catch(() => {})

  let info
  let source = 'ip-api.com'
  try {
    info = await getInfoIpApi(target)
  } catch (e) {
    try {
      info = await getInfoIpInfo(target)
      source = 'ipinfo.io'
    } catch (e2) {
      await conn.sendMessage(m.from, { react: { text: '❌', key: m.key } }).catch(() => {})
      return m.reply(txt('CEK ISP', [`Gagal mengambil data: ${e.message}`]))
    }
  }

  const flag = (info.countryCode || '')
    .toUpperCase()
    .replace(/./g, c => String.fromCodePoint(127397 + c.charCodeAt(0)))

  const lines = [
    `*IP* : ${info.ip}`,
    `*ISP* : ${info.isp}`,
    `*Org* : ${info.org}`,
    `*ASN* : ${info.asn}`,
  ]
  if (info.asname && info.asname !== '-') lines.push(`*AS Name* : ${info.asname}`)
  lines.push(
    `*Negara* : ${flag} ${info.country} (${info.countryCode})`,
    `*Provinsi* : ${info.region}`,
    `*Kota* : ${info.city}`,
    `*ZIP* : ${info.zip}`,
    `*Koordinat* : ${info.lat}, ${info.lon}`,
    `*Timezone* : ${info.timezone}`,
    `*Reverse* : ${info.reverse}`
  )

  if (info.mobile !== null) {
    lines.push(
      `*Tipe Koneksi* : ${info.mobile ? '📱 Mobile/Cellular' : '💻 Broadband/Static'}`,
      `*Proxy/VPN* : ${info.proxy ? '⚠️ Ya' : '✅ Tidak'}`,
      `*Hosting/DC* : ${info.hosting ? '⚠️ Ya' : '✅ Tidak'}`
    )
  }

  lines.push(`*Sumber* : ${source}`)

  await conn.sendMessage(m.from, {
    text: txt('INFO INTERNET / ISP', lines)
  }, { quoted: m })

  await conn.sendMessage(m.from, { react: { text: '✅', key: m.key } }).catch(() => {})
}

handler.command = /^(cekisp)$/i
handler.tags    = ['tools']
handler.help    = ['cekisp']
handler.owner   = false
handler.premium = false
handler.limit   = false

export default handler