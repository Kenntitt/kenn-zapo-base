import crypto from 'node:crypto'
import { readDb, writeDb } from '../db.js'

const MAX_MEDIA = 3 * 1024 * 1024
const KEY = crypto.createHash('sha256').update('kenn-bot-zapo-list-v1').digest()

function readLists() {
  const lists = readDb('lists', {})
  return lists && typeof lists === 'object' && !Array.isArray(lists) ? lists : {}
}

function normalizeKeyword(keyword) {
  return String(keyword || '').toLowerCase().trim().replace(/\s+/g, ' ')
}

function encrypt(buffer) {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', KEY, iv)
  const encrypted = Buffer.concat([cipher.update(buffer), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted])
}

function decrypt(data) {
  if (!data) return null
  const raw = Buffer.isBuffer(data)
    ? data
    : typeof data === 'string'
      ? Buffer.from(data, 'base64')
      : Array.isArray(data)
        ? Buffer.from(data)
        : data?.type === 'Buffer' && Array.isArray(data.data)
          ? Buffer.from(data.data)
          : null
  if (!raw || raw.length < 28) return null

  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', KEY, raw.subarray(0, 12))
    decipher.setAuthTag(raw.subarray(12, 28))
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()])
  } catch {
    return null
  }
}

function serializeMedia(media) {
  if (!media) return null
  const data = Buffer.isBuffer(media.data) ? media.data.toString('base64') : media.data
  return { ext: media.ext || 'jpg', size: Number(media.size) || 0, data }
}

function deserializeItem(item) {
  if (!item) return null
  return {
    content: {
      text: item.content?.text || '',
      media: item.content?.media
        ? {
            ext: item.content.media.ext || 'jpg',
            size: Number(item.content.media.size) || 0,
            data: item.content.media.data || null,
          }
        : null,
    },
    addedAt: item.addedAt || new Date().toISOString(),
    updatedAt: item.updatedAt || new Date().toISOString(),
  }
}

export function saveMedia(buffer, ext = 'jpg') {
  if (!Buffer.isBuffer(buffer)) throw new TypeError('Buffer tidak valid')
  if (buffer.length > MAX_MEDIA) throw new Error('Media terlalu besar (max 3 MB)')
  return { ext, size: buffer.length, data: encrypt(buffer) }
}

export function readMedia(media) {
  return decrypt(media?.data ?? media)
}

export function addItem(jid, keyword, { text = '', media = null } = {}) {
  const key = normalizeKeyword(keyword)
  if (!jid || !key) return key

  const lists = readLists()
  const group = lists[jid] || {}
  const existing = group[key]
  const now = new Date().toISOString()
  group[key] = {
    content: { text: String(text || ''), media: serializeMedia(media) },
    addedAt: existing?.addedAt || now,
    updatedAt: now,
  }
  lists[jid] = group
  writeDb('lists', lists)
  return key
}

export function getItem(jid, keyword) {
  const key = normalizeKeyword(keyword)
  const item = readLists()[jid]?.[key]
  return deserializeItem(item)
}

export function getItems(jid) {
  const group = readLists()[jid] || {}
  return Object.fromEntries(Object.entries(group).map(([key, item]) => [key, deserializeItem({
    ...item,
    content: {
      ...item.content,
      media: item.content?.media ? { ...item.content.media, data: null } : null,
    },
  })]))
}

export function hasItems(jid) {
  return totalItems(jid) > 0
}

export function deleteItem(jid, keyword) {
  const key = normalizeKeyword(keyword)
  const lists = readLists()
  const item = lists[jid]?.[key]
  if (!item) return null
  const result = deserializeItem(item)
  delete lists[jid][key]
  if (!Object.keys(lists[jid]).length) delete lists[jid]
  writeDb('lists', lists)
  return result
}

export function updateItem(jid, keyword, { text, media } = {}) {
  const key = normalizeKeyword(keyword)
  const lists = readLists()
  const existing = lists[jid]?.[key]
  if (!existing) return false

  const nextMedia = media === undefined ? existing.content?.media : serializeMedia(media)
  lists[jid][key] = {
    ...existing,
    content: {
      text: text === undefined ? existing.content?.text || '' : String(text),
      media: nextMedia,
    },
    updatedAt: new Date().toISOString(),
  }
  writeDb('lists', lists)
  return true
}

export function renameItem(jid, oldKey, newKey) {
  const from = normalizeKeyword(oldKey)
  const to = normalizeKeyword(newKey)
  const lists = readLists()
  const group = lists[jid]
  if (!group?.[from] || !to || (group[to] && from !== to)) return false
  group[to] = { ...group[from], updatedAt: new Date().toISOString() }
  delete group[from]
  writeDb('lists', lists)
  return true
}

export function clearItems(jid) {
  const lists = readLists()
  const count = Object.keys(lists[jid] || {}).length
  delete lists[jid]
  writeDb('lists', lists)
  return count
}

export function getAllKeywords(jid) {
  return Object.keys(readLists()[jid] || {}).sort()
}

export function totalItems(jid) {
  return Object.keys(readLists()[jid] || {}).length
}

export function getStats() {
  const lists = readLists()
  let totalItemsCount = 0
  let totalMediaBytes = 0
  for (const group of Object.values(lists)) {
    for (const item of Object.values(group)) {
      totalItemsCount++
      totalMediaBytes += Number(item.content?.media?.size) || 0
    }
  }
  return {
    total_items: totalItemsCount,
    total_groups: Object.keys(lists).length,
    total_media_bytes: totalMediaBytes,
  }
}

export default { addItem, getItem, getItems, deleteItem, updateItem, renameItem, clearItems }
