import { readDb, writeDb } from '../db.js';
import config from '../../config.js';

function normalizeJid(jid) {
  return String(jid || '').replace(/:\d+@/, '@');
}

function readUsers() {
  const users = readDb('users', {});
  return users && typeof users === 'object' && !Array.isArray(users) ? users : {};
}

function defaultUser(jid) {
  const now = Date.now();
  return {
    jid,
    name: '',
    premium: 0,
    banned: 0,
    balance: Number(config.STARTING_BALANCE) || 0,
    level: 1,
    exp: Number(config.STARTING_EXP) || 0,
    afk_since: 0,
    afk_reason: '',
    registered_at: now,
    updated_at: now,
  };
}

export function getUser(jid) {
  const key = normalizeJid(jid);
  if (!key) return defaultUser('');

  const users = readUsers();
  if (!users[key]) {
    users[key] = defaultUser(key);
    writeDb('users', users);
  }
  return { ...defaultUser(key), ...users[key] };
}

export function updateUser(jid, changes = {}) {
  const key = normalizeJid(jid);
  if (!key) return null;

  const users = readUsers();
  const current = users[key] || defaultUser(key);
  users[key] = { ...current, ...changes, jid: key, updated_at: Date.now() };
  writeDb('users', users);
  return users[key];
}

export function getLimitBonus(jid) {
  return Number(getUser(jid).limit_bonus) || 0;
}

export function setLimitBonus(jid, bonus) {
  return updateUser(jid, { limit_bonus: Math.max(0, Number(bonus) || 0) });
}

export function isAfk(jid) {
  return Boolean(getUser(jid).afk_since);
}

export function getAfk(jid) {
  const user = getUser(jid);
  return {
    reason: user.afk_reason || 'Tanpa alasan',
    since: Number(user.afk_since) || Date.now(),
  };
}

export function setAfk(jid, reason = 'Tanpa alasan') {
  return updateUser(jid, {
    afk_since: Date.now(),
    afk_reason: String(reason).trim() || 'Tanpa alasan',
  });
}

export function unsetAfk(jid) {
  return updateUser(jid, { afk_since: 0, afk_reason: '' });
}

export function getAfkMentions(jids = []) {
  return jids
    .map(jid => normalizeJid(jid))
    .filter(Boolean)
    .filter(jid => isAfk(jid))
    .map(jid => ({ jid, data: getAfk(jid) }));
}

export function isBanned(jid) {
  return getUser(jid).banned === 1;
}

