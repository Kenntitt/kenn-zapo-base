import { readDb, writeDb } from '../db.js';

const DAY = 24 * 60 * 60 * 1000;

function readSewa() {
  const data = readDb('sewa', {});
  return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
}

export function getSewaInfo(jid) {
  return readSewa()[jid] || null;
}

export function isSewa(jid) {
  const entry = getSewaInfo(jid);
  return Boolean(entry && (entry.expired_at === 0 || entry.expired_at > Date.now()));
}

export function addSewa(jid, ownerJid, days = 30, paket = 'basic') {
  const data = readSewa();
  const current = data[jid];
  const duration = Number(days) || 0;
  const now = Date.now();
  const base = current && current.expired_at > now ? current.expired_at : now;
  const expiredAt = duration <= 0 ? 0 : base + duration * DAY;

  const entry = {
    jid,
    owner: ownerJid || current?.owner || '',
    paket: String(paket || current?.paket || 'basic'),
    expired_at: expiredAt,
    created_at: current?.created_at || now,
    updated_at: now,
  };
  data[jid] = entry;
  writeDb('sewa', data);
  return entry;
}

export function removeSewa(jid) {
  const data = readSewa();
  const removed = Boolean(data[jid]);
  delete data[jid];
  if (removed) writeDb('sewa', data);
  return removed;
}

export function getAllSewa() {
  return Object.values(readSewa());
}

export function getSisaWaktu(jid) {
  const entry = getSewaInfo(jid);
  if (!entry) return 'Tidak aktif';
  if (entry.expired_at === 0) return 'Permanent';

  const remaining = entry.expired_at - Date.now();
  if (remaining <= 0) return 'Expired';

  const days = Math.floor(remaining / DAY);
  const hours = Math.floor((remaining % DAY) / (60 * 60 * 1000));
  const minutes = Math.floor((remaining % (60 * 60 * 1000)) / (60 * 1000));
  if (days) return `${days} hari ${hours} jam`;
  if (hours) return `${hours} jam ${minutes} menit`;
  return `${Math.max(1, minutes)} menit`;
}

