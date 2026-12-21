import config from '../config.js'

const WM = config.WM

const ANSWERS = [
  'Iya, pasti bisa.', 
  'Nggak, mimpi lo.', 
  'Mungkin aja.', 
  'Tanya aja sama kipas angin.', 
  'Jangan harap.', 
  'Yakin nih? Coba lagi besok.', 
  'Tentu saja, siapa dulu dong.', 
  'Nggak tahu, gw cuma bot.', 
  'Bisa banget, tinggal usaha.', 
  'Ragu-ragu itu wajar, tapi ini gabisa.', 
  'Lakukan saja, nanti juga tau hasilnya.', 
  'Dilihat dari muka lo, sepertinya iya.',
  'Sangat mungkin, asal ada niat.',
  'Gas aja, gw dukung dari belakang.',
  '100% iya, jangan ragu.',
  'Bisa, kalau lo percaya sama proses.',
  'Jelas bisa, siapa takut?',
  'Iya, dan itu udah pasti.',
  'Mantap, bisa banget.',
  'Pasti bisa, tinggal jalanin.',
  'Bisa, udah ditakdirkan kayaknya.',
  'Mana mungkin, sadar diri dikit.',
  'Nggak akan, mending tidur.',
  'Ragu-ragu aja terus, nggak bakal terwujud.',
  'Mustahil, kayak lo dapet dia.',
  'Nol besar.',
  'Nggak usah dibawa mimpi.',
  'Gak mungkin, udah takdirnya enggak.',
  'Jangan banyak harap, nanti kecewa.',
  'Mungkin, mungkin juga enggak.',
  'Gw aja bingung ngejawabnya.',
  'Bisa iya, bisa enggak, yang penting seneng.',
  'Tunggu kiamat aja.',
  'Coba tanya lagi besok, siapa tau nasib berubah.',
  'Rahasia Illuminati, gak bisa dikasih tau.',
  'Tergantung mood alam semesta.',
  'Bisa jadi, asal lo bayar gw pake pulsa.',
  'Bodo amat, yang penting lo seneng.',
  'Ngaca dulu sana.',
  'Bisa, kalau matahari terbit dari barat.',
  'Iya, tapi boong.',
  'Nggak tahu, gw cuma bot yang gak digaji.',
  'Jangan tanya bot, tanya ke mamah lo.',
  'Bisa banget, kalau lo ganti muka.',
  'Sebelumnya bisa, tapi setelah liat muka lo? Nggak.',
  'Iya, di dunia khayalan.',
  'Bisa aja, kalau lo rajin berdoa dan usaha (dan punya duit banyak).',
  'Tentu, asal lo mau jadi hamba sahaya gw.',
  'Iya, asal jangan lupa traktir gw.',
  'Bisa, tapi tunggu gw pensiun dulu.',
  'Nggak, karena gw lagi fokus sama hidup gw sendiri.',
  'Coba tanya ke rumput yang bergoyang.',
  'Iya, kalau lo bisa nahan ketawa liat muka lo sendiri.',
  'Bisa dong, masa iya bot gak bisa.',
  'Jangan tanya, gw juga lagi galau.',
  'Iya, tapi cuma di mimpi indah lo.',
  'Nggak akan, mending lo tidur aja.',
  'Bisa banget, syaratnya jangan males.',
  'Mustahil, mending lo nyerah aja dari sekarang.',
  'Mungkin aja kalau lo berubah jadi orang lain.',
  'Iya, asalkan lo mau berusaha lebih keras lagi.',
  'Nggak tahu, coba lempar koin aja.',
  'Tergantung, lo udah mandi belum?',
  'Bisa, asalkan lo bisa nyelesein masalah lo sendiri dulu.'
]

const txt = (title, lines) =>
  `*${title}*\n\n` + lines.map(v => `◦ ${v}`).join('\n') + `\n\n> ${WM}`

const handler = async (m, { conn }) => {
  const q = m.q?.trim()
  
  if (!q) {
    return m.reply(txt('BISAKAH?', [
      'Masukkan pertanyaan.',
      `Contoh: ${m.prefix}${m.command} gw jodoh sama dia?`
    ]))
  }

  const ans = ANSWERS[Math.floor(Math.random() * ANSWERS.length)]
  
  await m.reply(txt('JAWABAN', [
    `*Pertanyaan* : ${q}`,
    `*Jawaban* : ${ans}`
  ]))
}

handler.command = /^(bisakah|apakah)$/i
handler.tags    = ['fun']
handler.help    = ['bisakah <pertanyaan>']
handler.owner   = false
handler.premium = false
handler.limit   = false

export default handler