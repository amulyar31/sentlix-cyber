import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  DATA_FILE_PATH,
  MAX_AUDIT_LOGS,
  MAX_SCAN_RECORDS,
} from './env.ts';
import type {
  AuditLogEntry,
  CustomKeywordRule,
  ScanRecord,
  SentlixStoreData,
  StoredAdminAccount,
  StoredUserAccount,
} from './types.ts';

function createEmptyStore(): SentlixStoreData {
  return {
    version: 1,
    adminAccount: null,
    users: [],
    scans: [],
    customKeywords: [
      {
        id: 'kw-default-1',
        term: 'kyc-update',
        scope: 'url',
        severity: 'high',
        note: 'Common phishing path impersonating bank verification portals.',
        createdAt: new Date().toISOString(),
        createdBy: 'system',
      },
      {
        id: 'kw-default-2',
        term: 'anydesk',
        scope: 'message',
        severity: 'high',
        note: 'Remote access tool frequently requested in tech-support and bank scams.',
        createdAt: new Date().toISOString(),
        createdBy: 'system',
      },
      {
        id: 'kw-default-3',
        term: 'customs clearance fee',
        scope: 'message',
        severity: 'medium',
        note: 'Common lure in fraudulent parcel delivery SMS messages.',
        createdAt: new Date().toISOString(),
        createdBy: 'system',
      },
    ],
    auditLogs: [],
  };
}

let storeCache: SentlixStoreData | null = null;

function ensureDirectoryExists(filePath: string): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function loadStore(): SentlixStoreData {
  if (storeCache) {
    return storeCache;
  }

  try {
    ensureDirectoryExists(DATA_FILE_PATH);
    if (fs.existsSync(DATA_FILE_PATH)) {
      const raw = fs.readFileSync(DATA_FILE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<SentlixStoreData>;
      storeCache = {
        version: 1,
        adminAccount: parsed.adminAccount ?? null,
        users: Array.isArray(parsed.users) ? parsed.users : [],
        scans: Array.isArray(parsed.scans) ? parsed.scans : [],
        customKeywords: Array.isArray(parsed.customKeywords)
          ? parsed.customKeywords
          : createEmptyStore().customKeywords,
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      };
      return storeCache;
    }
  } catch (err) {
    console.error('[SENTLIX Store] Failed to read data file, initializing fresh store:', err);
  }

  storeCache = createEmptyStore();
  saveStore(storeCache);
  return storeCache;
}

export function saveStore(data: SentlixStoreData): void {
  storeCache = data;
  try {
    ensureDirectoryExists(DATA_FILE_PATH);
    const tmpPath = `${DATA_FILE_PATH}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, DATA_FILE_PATH);
  } catch (err) {
    console.error('[SENTLIX Store] Failed to persist store atomically:', err);
  }
}

export function appendAuditLog(entry: {
  action: string;
  actor: string;
  role: 'admin' | 'user' | 'system';
  detail: string;
}): AuditLogEntry {
  const store = loadStore();
  const record: AuditLogEntry = {
    id: crypto.randomUUID(),
    action: entry.action,
    actor: entry.actor,
    role: entry.role,
    detail: entry.detail.slice(0, 400),
    createdAt: new Date().toISOString(),
  };
  store.auditLogs.unshift(record);
  if (store.auditLogs.length > MAX_AUDIT_LOGS) {
    store.auditLogs = store.auditLogs.slice(0, MAX_AUDIT_LOGS);
  }
  saveStore(store);
  return record;
}

export function addScanRecord(record: ScanRecord): ScanRecord {
  const store = loadStore();
  store.scans.unshift(record);
  if (store.scans.length > MAX_SCAN_RECORDS) {
    store.scans = store.scans.slice(0, MAX_SCAN_RECORDS);
  }
  saveStore(store);
  return record;
}

export function getCustomKeywords(): CustomKeywordRule[] {
  return loadStore().customKeywords;
}

export function addCustomKeyword(rule: Omit<CustomKeywordRule, 'id' | 'createdAt'>): CustomKeywordRule {
  const store = loadStore();
  const item: CustomKeywordRule = {
    ...rule,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  store.customKeywords.unshift(item);
  saveStore(store);
  return item;
}

export function deleteCustomKeyword(id: string): CustomKeywordRule | null {
  const store = loadStore();
  const idx = store.customKeywords.findIndex((k) => k.id === id);
  if (idx === -1) return null;
  const [removed] = store.customKeywords.splice(idx, 1);
  saveStore(store);
  return removed;
}

export function setClaimedAdminAccount(account: StoredAdminAccount): void {
  const store = loadStore();
  store.adminAccount = account;
  saveStore(store);
}

export function addUserAccount(user: StoredUserAccount): void {
  const store = loadStore();
  store.users.push(user);
  saveStore(store);
}
