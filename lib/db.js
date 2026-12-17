import fs from 'fs';
import path from 'path';

const DB_DIR = path.resolve(process.cwd(), 'database');
if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });

function getFile(key) {
  return path.join(DB_DIR, `${key}.json`);
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

export function readDb(key, fallback = null) {
  const file = getFile(key);
  if (!fs.existsSync(file)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

export function writeDb(key, data) {
  const file = getFile(key);
  const temp = `${file}.tmp`;
  fs.writeFileSync(temp, JSON.stringify(data, null, 2));
  fs.renameSync(temp, file);
}

function readLimits() {
  const data = readDb('limits', {});
  return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
}

export function getLimitEntry(jid) {
  if (!jid) return { count: 0, bonus: 0 };

  const limits = readLimits();
  const current = limits[jid] || { count: 0, bonus: 0, day: todayKey() };
  if (current.day !== todayKey()) {
    current.count = 0;
    current.day = todayKey();
    limits[jid] = current;
    writeDb('limits', limits);
  }

  return {
    count: Number(current.count) || 0,
    bonus: Number(current.bonus) || 0,
  };
}

function updateLimit(jid, updater) {
  if (!jid) return;
  const limits = readLimits();
  const entry = limits[jid] || { count: 0, bonus: 0, day: todayKey() };
  if (entry.day !== todayKey()) {
    entry.count = 0;
    entry.day = todayKey();
  }
  updater(entry);
  entry.count = Math.max(0, Number(entry.count) || 0);
  entry.bonus = Math.max(0, Number(entry.bonus) || 0);
  limits[jid] = entry;
  writeDb('limits', limits);
}

export function incrementLimit(jid, amount = 1) {
  updateLimit(jid, entry => {
    entry.count += Math.max(0, Number(amount) || 0);
  });
}

export function deductLimit(jid, amount = 1) {
  incrementLimit(jid, amount);
}

export function isLimitExceeded(jid, max) {
  const entry = getLimitEntry(jid);
  return entry.count >= Number(max || 0) + entry.bonus;
}

export function decrementLimit(jid, amount = 1) {
  updateLimit(jid, entry => {
    entry.count -= Math.max(0, Number(amount) || 0);
  });
}

export function setLimitBonus(jid, bonus) {
  updateLimit(jid, entry => {
    entry.bonus = Math.max(0, Number(bonus) || 0);
  });
}

export function resetAllLimits() {
  const limits = readLimits();
  for (const entry of Object.values(limits)) {
    entry.count = 0;
    entry.day = todayKey();
  }
  writeDb('limits', limits);
}
