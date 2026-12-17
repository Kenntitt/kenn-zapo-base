import { readDb, writeDb } from '../db.js';

function readGroups() {
  const groups = readDb('groups', {});
  return groups && typeof groups === 'object' && !Array.isArray(groups) ? groups : {};
}

function getGroup(jid) {
  const groups = readGroups();
  if (!groups[jid]) {
    groups[jid] = {
      antitagsw: false,
      banned_features: [],
      muted_members: [],
      updated_at: Date.now(),
    };
    writeDb('groups', groups);
  }
  return { ...groups[jid] };
}

export function getGroupSetting(jid, key, fallback = false) {
  const value = getGroup(jid)[key];
  return value === undefined ? fallback : value;
}

export function setGroupSetting(jid, key, value) {
  const groups = readGroups();
  const group = groups[jid] || {};
  groups[jid] = { ...group, [key]: value, updated_at: Date.now() };
  writeDb('groups', groups);
  return groups[jid];
}

export function isFeatureBanned(jid, command) {
  const banned = getGroupSetting(jid, 'banned_features', []);
  return Array.isArray(banned) && banned
    .map(String)
    .map(value => value.toLowerCase())
    .includes(String(command || '').toLowerCase());
}

export function setFeatureBanned(jid, command, banned = true) {
  const current = getGroupSetting(jid, 'banned_features', []);
  const normalized = String(command || '').toLowerCase();
  const next = new Set(current.map(String).map(value => value.toLowerCase()));
  if (banned) next.add(normalized);
  else next.delete(normalized);
  return setGroupSetting(jid, 'banned_features', [...next].filter(Boolean));
}

export function isMemberMuted(jid, member) {
  const muted = getGroupSetting(jid, 'muted_members', []);
  const number = String(member || '').replace(/\D/g, '');
  return Array.isArray(muted) && muted.some(value => String(value).replace(/\D/g, '') === number);
}

export function setMemberMuted(jid, member, muted = true) {
  const current = getGroupSetting(jid, 'muted_members', []);
  const number = String(member || '').replace(/\D/g, '');
  const next = new Set(current.map(value => String(value).replace(/\D/g, '')).filter(Boolean));
  if (muted) next.add(number);
  else next.delete(number);
  return setGroupSetting(jid, 'muted_members', [...next]);
}

