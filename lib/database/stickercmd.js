import { readDb, writeDb } from '../db.js'

function readCommands() {
  const commands = readDb('sticker_cmds', {})
  return commands && typeof commands === 'object' && !Array.isArray(commands) ? commands : {}
}

export function getStickerCmd(hash) {
  const entry = readCommands()[hash]
  return entry ? { ...entry } : null
}

export function setStickerCmd(hash, data) {
  const commands = readCommands()
  const current = commands[hash] || {}
  commands[hash] = {
    ...data,
    locked: Boolean(current.locked),
    at: Date.now(),
  }
  writeDb('sticker_cmds', commands)
  return { ...commands[hash] }
}

export function deleteStickerCmd(hash) {
  const commands = readCommands()
  if (!commands[hash]) return false
  delete commands[hash]
  writeDb('sticker_cmds', commands)
  return true
}

export function setStickerCmdLock(hash, locked) {
  const commands = readCommands()
  if (!commands[hash]) return null
  commands[hash].locked = Boolean(locked)
  writeDb('sticker_cmds', commands)
  return { ...commands[hash] }
}

export function getAllStickerCmd() {
  return Object.fromEntries(Object.entries(readCommands()).map(([hash, entry]) => [hash, { ...entry }]))
}
