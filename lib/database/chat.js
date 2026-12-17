import { readDb, writeDb } from '../db.js';

export function incrementChat(groupJid, senderJid) {
  const chats = readDb('chats', {});
  const group = chats[groupJid] || { total: 0, users: {} };
  group.total += 1;
  group.users[senderJid] = (group.users[senderJid] || 0) + 1;
  chats[groupJid] = group;
  writeDb('chats', chats);
  return group;
}

export function getChat(groupJid) {
  const chats = readDb('chats', {});
  return chats[groupJid] || { total: 0, users: {} };
}

