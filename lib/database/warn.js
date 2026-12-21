import { readDb, writeDb } from '../db.js'

export const MAX_WARN = 3

function groupKey(jid) {
  return String(jid || '').split('@')[0].split(':')[0]
}

function memberKey(jid) {
  return String(jid || '').split('@')[0].split(':')[0].replace(/\D/g, '')
}

function readWarns() {
  const warns = readDb('warns', {})
  return warns && typeof warns === 'object' && !Array.isArray(warns) ? warns : {}
}

export function getWarn(groupJid, memberJid) {
  const group = groupKey(groupJid)
  const member = memberKey(memberJid)
  if (!group || !member) return 0
  const warns = readWarns()
  return Number(warns[group]?.[member]) || 0
}

export function addWarn(groupJid, memberJid) {
  const group = groupKey(groupJid)
  const member = memberKey(memberJid)
  if (!group || !member) return 0

  const warns = readWarns()
  const groupWarns = warns[group] || {}
  groupWarns[member] = Math.min(getWarn(groupJid, memberJid) + 1, MAX_WARN)
  warns[group] = groupWarns
  writeDb('warns', warns)
  return groupWarns[member]
}

export function resetWarn(groupJid, memberJid) {
  const group = groupKey(groupJid)
  const member = memberKey(memberJid)
  if (!group || !member) return

  const warns = readWarns()
  if (!warns[group]) return
  delete warns[group][member]
  if (!Object.keys(warns[group]).length) delete warns[group]
  writeDb('warns', warns)
}

export function capWarn(groupJid, memberJid) {
  const group = groupKey(groupJid)
  const member = memberKey(memberJid)
  if (!group || !member) return

  const warns = readWarns()
  warns[group] = { ...(warns[group] || {}), [member]: MAX_WARN }
  writeDb('warns', warns)
}

export function getGroupWarns(groupJid) {
  const group = groupKey(groupJid)
  if (!group) return {}
  const warns = readWarns()
  return { ...(warns[group] || {}) }
}
