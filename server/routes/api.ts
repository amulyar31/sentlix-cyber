import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import { analyzeMessage } from '../analyzers/messageAnalyzer.ts';
import { analyzeUrl } from '../analyzers/urlAnalyzer.ts';
import {
  createSessionToken,
  hashPassword,
  revokeSessionToken,
  timingSafeStringEqual,
  verifyPassword,
  verifySessionToken,
  type SessionPayload,
} from '../crypto.ts';
import { AWARENESS_TOPICS, DETECTION_CHECKLIST } from '../data/awarenessContent.ts';
import {
  ENV_ADMIN_EMAIL,
  ENV_ADMIN_PASSWORD,
  ENV_ADMIN_PASSWORD_HASH,
  hasEnvAdminCredentials,
} from '../env.ts';
import {
  addCustomKeyword,
  addScanRecord,
  addUserAccount,
  appendAuditLog,
  deleteCustomKeyword,
  getCustomKeywords,
  loadStore,
  saveStore,
  setClaimedAdminAccount,
} from '../store.ts';
import type { RiskLevel, ScanRecord } from '../types.ts';

interface AuthenticatedRequest extends Request {
  session?: SessionPayload;
  rawToken?: string;
}

const router = express.Router();

// Simple in-memory fixed-window rate limiter
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function createRateLimiter(keyPrefix: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();
    const existing = rateBuckets.get(key);

    if (!existing || existing.resetAt <= now) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    if (existing.count >= maxRequests) {
      const retryAfterSec = Math.ceil((existing.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: `Too many requests. Please wait ${retryAfterSec} seconds and try again.`,
      });
      return;
    }

    existing.count += 1;
    next();
  };
}

function extractBearerToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return undefined;
  }
  const token = header.slice(7).trim();
  return token || undefined;
}

function attachOptionalSession(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (token) {
    const session = verifySessionToken(token);
    if (session) {
      req.session = session;
      req.rawToken = token;
    }
  }
  next();
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  req.session = session;
  req.rawToken = token;
  next();
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({ error: 'Administrator authentication required.' });
    return;
  }
  if (session.role !== 'admin') {
    res.status(403).json({ error: 'Forbidden. Administrator privileges are required.' });
    return;
  }
  req.session = session;
  req.rawToken = token;
  next();
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 160;
}

function getEffectiveAdminSource(): 'env' | 'claimed' | 'none' {
  if (hasEnvAdminCredentials()) return 'env';
  if (loadStore().adminAccount) return 'claimed';
  return 'none';
}

function buildPublicSessionUser(session: SessionPayload) {
  return {
    id: session.sub,
    email: session.email,
    name: session.name,
    role: session.role,
    expiresAt: new Date(session.exp).toISOString(),
  };
}

function getClientSessionTag(req: Request): string | null {
  const header = req.headers['x-sentlix-client'];
  if (typeof header !== 'string') return null;
  const trimmed = header.trim();
  if (!/^[a-zA-Z0-9_-]{12,64}$/.test(trimmed)) return null;
  return trimmed;
}

// Health check
router.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'SENTLIX', timestamp: new Date().toISOString() });
});

// Public awareness content
router.get('/awareness', (_req, res) => {
  res.json({
    topics: AWARENESS_TOPICS,
    checklist: DETECTION_CHECKLIST,
  });
});

// Public summary stats (aggregate counts only — no private URLs/messages or PII)
router.get('/stats/overview', (_req, res) => {
  const scans = loadStore().scans;
  const counts: Record<RiskLevel, number> = { Low: 0, Medium: 0, High: 0 };
  let urlScans = 0;
  let messageScans = 0;

  for (const s of scans) {
    counts[s.riskLevel] = (counts[s.riskLevel] || 0) + 1;
    if (s.type === 'url') urlScans += 1;
    else messageScans += 1;
  }

  res.json({
    totalScans: scans.length,
    urlScans,
    messageScans,
    highRisk: counts.High,
    mediumRisk: counts.Medium,
    lowRisk: counts.Low,
    activeCustomRules: getCustomKeywords().length,
  });
});

// --- Authentication Routes ---

router.get('/auth/admin-status', attachOptionalSession, (req: AuthenticatedRequest, res) => {
  const source = getEffectiveAdminSource();
  res.json({
    configured: source !== 'none',
    source,
    authenticated: req.session?.role === 'admin',
    admin: req.session?.role === 'admin' ? buildPublicSessionUser(req.session) : null,
  });
});

router.get('/auth/me', attachOptionalSession, (req: AuthenticatedRequest, res) => {
  if (!req.session) {
    res.json({ authenticated: false, user: null });
    return;
  }
  res.json({ authenticated: true, user: buildPublicSessionUser(req.session) });
});

router.post(
  '/auth/admin-setup',
  createRateLimiter('admin-setup', 10, 15 * 60 * 1000),
  (req, res) => {
    const source = getEffectiveAdminSource();
    if (source !== 'none') {
      res.status(409).json({
        error:
          'Administrator credentials are already provisioned on this server. Sign in using the Admin Login form.',
      });
      return;
    }

    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const displayName =
      typeof req.body?.displayName === 'string' && req.body.displayName.trim()
        ? req.body.displayName.trim().slice(0, 60)
        : 'SENTLIX Administrator';

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please provide a valid administrator email address.' });
      return;
    }
    if (password.length < 10) {
      res.status(400).json({ error: 'Administrator password must be at least 10 characters long.' });
      return;
    }

    const store = loadStore();
    if (store.users.some((u) => u.email.toLowerCase() === email)) {
      res.status(409).json({ error: 'This email is already registered as a regular user account.' });
      return;
    }

    const now = new Date().toISOString();
    const passwordHash = hashPassword(password);
    setClaimedAdminAccount({
      email,
      passwordHash,
      displayName,
      createdAt: now,
      lastLoginAt: now,
    });

    appendAuditLog({
      action: 'admin_setup_completed',
      actor: email,
      role: 'admin',
      detail: 'First-run administrator account provisioned with a salted scrypt hash.',
    });

    const { token, session } = createSessionToken({
      id: 'admin-primary',
      email,
      name: displayName,
      role: 'admin',
    });

    res.status(201).json({
      token,
      user: buildPublicSessionUser(session),
    });
  }
);

router.post(
  '/auth/admin-login',
  createRateLimiter('admin-login', 12, 10 * 60 * 1000),
  (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Administrator email and password are required.' });
      return;
    }

    const source = getEffectiveAdminSource();
    if (source === 'none') {
      res.status(409).json({
        error: 'No administrator credentials are provisioned yet. Complete first-run setup first.',
      });
      return;
    }

    let valid = false;
    let adminName = 'SENTLIX Administrator';
    let matchedEmail = email;

    if (source === 'env') {
      const emailOk = timingSafeStringEqual(email, ENV_ADMIN_EMAIL);
      let passOk = false;
      if (ENV_ADMIN_PASSWORD_HASH) {
        passOk = verifyPassword(password, ENV_ADMIN_PASSWORD_HASH);
      } else if (ENV_ADMIN_PASSWORD) {
        passOk = timingSafeStringEqual(password, ENV_ADMIN_PASSWORD);
      }
      valid = emailOk && passOk;
      matchedEmail = ENV_ADMIN_EMAIL;
    } else {
      const store = loadStore();
      const admin = store.adminAccount;
      if (admin) {
        const emailOk = timingSafeStringEqual(email, admin.email.toLowerCase());
        const passOk = verifyPassword(password, admin.passwordHash);
        valid = emailOk && passOk;
        matchedEmail = admin.email;
        adminName = admin.displayName;
        if (valid) {
          admin.lastLoginAt = new Date().toISOString();
          saveStore(store);
        }
      }
    }

    if (!valid) {
      appendAuditLog({
        action: 'admin_login_failed',
        actor: isValidEmail(email) ? email : 'invalid-email-input',
        role: 'system',
        detail: 'Rejected administrator sign-in attempt.',
      });
      res.status(401).json({ error: 'Administrator email or password is incorrect.' });
      return;
    }

    appendAuditLog({
      action: 'admin_login_success',
      actor: matchedEmail,
      role: 'admin',
      detail: `Administrator authenticated via ${source === 'env' ? 'environment' : 'stored scrypt hash'} credentials.`,
    });

    const { token, session } = createSessionToken({
      id: 'admin-primary',
      email: matchedEmail,
      name: adminName,
      role: 'admin',
    });

    res.json({
      token,
      user: buildPublicSessionUser(session),
    });
  }
);

router.post(
  '/auth/register',
  createRateLimiter('user-register', 10, 15 * 60 * 1000),
  (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 80) : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (name.length < 2) {
      res.status(400).json({ error: 'Please enter your name (at least 2 characters).' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const store = loadStore();
    if (
      (ENV_ADMIN_EMAIL && email === ENV_ADMIN_EMAIL) ||
      store.adminAccount?.email.toLowerCase() === email
    ) {
      res.status(409).json({ error: 'This email address is reserved and cannot be registered here.' });
      return;
    }
    if (store.users.some((u) => u.email.toLowerCase() === email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const now = new Date().toISOString();
    const user = {
      id: crypto.randomUUID(),
      email,
      name,
      passwordHash: hashPassword(password),
      createdAt: now,
      lastLoginAt: now,
    };
    addUserAccount(user);

    appendAuditLog({
      action: 'user_registered',
      actor: email,
      role: 'user',
      detail: 'New standard user account registered with salted scrypt password hash.',
    });

    const { token, session } = createSessionToken({
      id: user.id,
      email: user.email,
      name: user.name,
      role: 'user',
    });

    res.status(201).json({
      token,
      user: buildPublicSessionUser(session),
    });
  }
);

router.post(
  '/auth/login',
  createRateLimiter('user-login', 15, 10 * 60 * 1000),
  (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const store = loadStore();
    const user = store.users.find((u) => u.email.toLowerCase() === email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    user.lastLoginAt = new Date().toISOString();
    saveStore(store);

    const { token, session } = createSessionToken({
      id: user.id,
      email: user.email,
      name: user.name,
      role: 'user',
    });

    res.json({
      token,
      user: buildPublicSessionUser(session),
    });
  }
);

router.post('/auth/logout', attachOptionalSession, (req: AuthenticatedRequest, res) => {
  if (req.rawToken) {
    revokeSessionToken(req.rawToken);
  }
  if (req.session) {
    appendAuditLog({
      action: 'logout',
      actor: req.session.email,
      role: req.session.role,
      detail: 'Session revoked and signed out.',
    });
  }
  res.json({ ok: true });
});

// --- Scanner Routes ---

router.post(
  '/scan/url',
  createRateLimiter('scan-url', 40, 60 * 1000),
  attachOptionalSession,
  (req: AuthenticatedRequest, res) => {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';
    if (!rawUrl.trim()) {
      res.status(400).json({ error: 'Please provide a URL to scan.' });
      return;
    }

    try {
      const result = analyzeUrl(rawUrl, getCustomKeywords());
      const preview =
        result.parsed.normalizedUrl.length > 92
          ? `${result.parsed.normalizedUrl.slice(0, 89)}...`
          : result.parsed.normalizedUrl;

      const record: ScanRecord = {
        id: crypto.randomUUID(),
        type: 'url',
        target: result.parsed.normalizedUrl,
        targetPreview: preview,
        riskLevel: result.riskLevel,
        score: result.score,
        findingCount: result.findings.length,
        createdAt: new Date().toISOString(),
        ownerId: req.session?.sub ?? null,
        ownerEmail: req.session?.email ?? null,
        sessionTag: req.session ? null : getClientSessionTag(req),
        urlResult: result,
      };
      addScanRecord(record);

      res.json({ scan: record });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to analyze the provided URL.';
      res.status(400).json({ error: message });
    }
  }
);

router.post(
  '/scan/message',
  createRateLimiter('scan-msg', 35, 60 * 1000),
  attachOptionalSession,
  (req: AuthenticatedRequest, res) => {
    const rawMessage = typeof req.body?.message === 'string' ? req.body.message : '';
    if (!rawMessage.trim()) {
      res.status(400).json({ error: 'Please enter a message to scan.' });
      return;
    }

    try {
      const result = analyzeMessage(rawMessage, getCustomKeywords());
      const singleLine = rawMessage.trim().replace(/\s+/g, ' ');
      const preview = singleLine.length > 92 ? `${singleLine.slice(0, 89)}...` : singleLine;

      const record: ScanRecord = {
        id: crypto.randomUUID(),
        type: 'message',
        target: rawMessage.trim(),
        targetPreview: preview,
        riskLevel: result.riskLevel,
        score: result.score,
        findingCount: result.findings.length,
        createdAt: new Date().toISOString(),
        ownerId: req.session?.sub ?? null,
        ownerEmail: req.session?.email ?? null,
        sessionTag: req.session ? null : getClientSessionTag(req),
        messageResult: result,
      };
      addScanRecord(record);

      res.json({ scan: record });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to analyze the provided message.';
      res.status(400).json({ error: message });
    }
  }
);

// --- Scan History Routes ---

router.get('/scans', attachOptionalSession, (req: AuthenticatedRequest, res) => {
  const store = loadStore();
  const clientTag = getClientSessionTag(req);
  const typeFilter = req.query.type === 'url' || req.query.type === 'message' ? req.query.type : 'all';
  const riskFilter =
    req.query.risk === 'Low' || req.query.risk === 'Medium' || req.query.risk === 'High'
      ? req.query.risk
      : 'all';
  const search = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

  let records: ScanRecord[];
  if (req.session?.role === 'admin') {
    records = store.scans;
  } else if (req.session) {
    records = store.scans.filter((s) => s.ownerId === req.session?.sub);
  } else if (clientTag) {
    records = store.scans.filter((s) => s.sessionTag === clientTag);
  } else {
    records = [];
  }

  const filtered = records.filter((item) => {
    if (typeFilter !== 'all' && item.type !== typeFilter) return false;
    if (riskFilter !== 'all' && item.riskLevel !== riskFilter) return false;
    if (search && !item.target.toLowerCase().includes(search)) return false;
    return true;
  });

  res.json({ scans: filtered.slice(0, 150) });
});

router.get('/scans/:id', attachOptionalSession, (req: AuthenticatedRequest, res) => {
  const store = loadStore();
  const record = store.scans.find((s) => s.id === req.params.id);
  if (!record) {
    res.status(404).json({ error: 'Scan record not found.' });
    return;
  }

  const clientTag = getClientSessionTag(req);
  const allowed =
    req.session?.role === 'admin' ||
    (req.session && record.ownerId === req.session.sub) ||
    (!req.session && clientTag && record.sessionTag === clientTag);

  if (!allowed) {
    res.status(403).json({ error: 'You do not have permission to view this scan record.' });
    return;
  }

  res.json({ scan: record });
});

router.delete('/scans/:id', attachOptionalSession, (req: AuthenticatedRequest, res) => {
  const store = loadStore();
  const idx = store.scans.findIndex((s) => s.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Scan record not found.' });
    return;
  }

  const record = store.scans[idx];
  const clientTag = getClientSessionTag(req);
  const allowed =
    req.session?.role === 'admin' ||
    (req.session && record.ownerId === req.session.sub) ||
    (!req.session && clientTag && record.sessionTag === clientTag);

  if (!allowed) {
    res.status(403).json({ error: 'You do not have permission to delete this scan record.' });
    return;
  }

  store.scans.splice(idx, 1);
  saveStore(store);

  if (req.session) {
    appendAuditLog({
      action: 'scan_deleted',
      actor: req.session.email,
      role: req.session.role,
      detail: `Deleted ${record.type.toUpperCase()} scan record (${record.riskLevel} risk).`,
    });
  }

  res.json({ ok: true, id: record.id });
});

// Change password for authenticated standard users
router.post('/auth/change-password', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.session?.role !== 'user') {
    res.status(400).json({ error: 'Administrator password updates must be configured on the server.' });
    return;
  }

  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  if (!currentPassword || newPassword.length < 8) {
    res.status(400).json({ error: 'Provide your current password and a new password (8+ characters).' });
    return;
  }

  const store = loadStore();
  const user = store.users.find((u) => u.id === req.session?.sub);
  if (!user || !verifyPassword(currentPassword, user.passwordHash)) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }

  user.passwordHash = hashPassword(newPassword);
  saveStore(store);

  appendAuditLog({
    action: 'user_password_changed',
    actor: user.email,
    role: 'user',
    detail: 'Standard user rotated their salted scrypt password hash.',
  });

  res.json({ ok: true });
});

// --- Protected Administrator Routes ---

router.get('/admin/stats', requireAdmin, (_req, res) => {
  const store = loadStore();
  const scans = store.scans;
  const riskCounts: Record<RiskLevel, number> = { Low: 0, Medium: 0, High: 0 };
  const ruleFrequency = new Map<string, number>();
  const dayBuckets = new Map<string, { date: string; total: number; high: number }>();

  let urlScans = 0;
  let messageScans = 0;

  for (let i = 13; i >= 0; i -= 1) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    dayBuckets.set(key, { date: key, total: 0, high: 0 });
  }

  for (const s of scans) {
    riskCounts[s.riskLevel] = (riskCounts[s.riskLevel] || 0) + 1;
    if (s.type === 'url') urlScans += 1;
    else messageScans += 1;

    const dayKey = s.createdAt.slice(0, 10);
    const bucket = dayBuckets.get(dayKey);
    if (bucket) {
      bucket.total += 1;
      if (s.riskLevel === 'High') bucket.high += 1;
    }

    const findings = s.urlResult?.findings ?? s.messageResult?.findings ?? [];
    for (const f of findings) {
      ruleFrequency.set(f.category, (ruleFrequency.get(f.category) || 0) + 1);
    }
  }

  const topCategories = Array.from(ruleFrequency.entries())
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  res.json({
    totalScans: scans.length,
    urlScans,
    messageScans,
    riskCounts,
    registeredUsers: store.users.length,
    customRuleCount: store.customKeywords.length,
    auditLogCount: store.auditLogs.length,
    adminSource: getEffectiveAdminSource(),
    topCategories,
    dailyTrend: Array.from(dayBuckets.values()),
  });
});

router.get('/admin/scans', requireAdmin, (req, res) => {
  const store = loadStore();
  const typeFilter = req.query.type === 'url' || req.query.type === 'message' ? req.query.type : 'all';
  const riskFilter =
    req.query.risk === 'Low' || req.query.risk === 'Medium' || req.query.risk === 'High'
      ? req.query.risk
      : 'all';
  const search = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

  const filtered = store.scans.filter((s) => {
    if (typeFilter !== 'all' && s.type !== typeFilter) return false;
    if (riskFilter !== 'all' && s.riskLevel !== riskFilter) return false;
    if (
      search &&
      !s.target.toLowerCase().includes(search) &&
      !(s.ownerEmail || '').toLowerCase().includes(search)
    ) {
      return false;
    }
    return true;
  });

  res.json({ scans: filtered.slice(0, 200) });
});

router.delete('/admin/scans/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
  const store = loadStore();
  const idx = store.scans.findIndex((s) => s.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Scan record not found.' });
    return;
  }
  const [removed] = store.scans.splice(idx, 1);
  saveStore(store);

  appendAuditLog({
    action: 'admin_deleted_scan',
    actor: req.session?.email || 'admin',
    role: 'admin',
    detail: `Removed ${removed.type.toUpperCase()} scan record (${removed.riskLevel} risk).`,
  });

  res.json({ ok: true, id: removed.id });
});

router.get('/admin/keywords', requireAdmin, (_req, res) => {
  res.json({ keywords: getCustomKeywords() });
});

router.post('/admin/keywords', requireAdmin, (req: AuthenticatedRequest, res) => {
  const term = typeof req.body?.term === 'string' ? req.body.term.trim() : '';
  const scope = req.body?.scope;
  const severity = req.body?.severity;
  const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 240) : '';

  if (term.length < 2 || term.length > 80) {
    res.status(400).json({ error: 'Keyword or pattern must be between 2 and 80 characters.' });
    return;
  }
  if (scope !== 'url' && scope !== 'message' && scope !== 'both') {
    res.status(400).json({ error: 'Scope must be url, message, or both.' });
    return;
  }
  if (severity !== 'low' && severity !== 'medium' && severity !== 'high') {
    res.status(400).json({ error: 'Severity must be low, medium, or high.' });
    return;
  }

  const existing = getCustomKeywords().some(
    (k) => k.term.toLowerCase() === term.toLowerCase() && k.scope === scope
  );
  if (existing) {
    res.status(409).json({ error: 'This keyword rule already exists for the selected scope.' });
    return;
  }

  const created = addCustomKeyword({
    term,
    scope,
    severity,
    note,
    createdBy: req.session?.email || 'admin',
  });

  appendAuditLog({
    action: 'keyword_rule_added',
    actor: req.session?.email || 'admin',
    role: 'admin',
    detail: `Added ${severity}-severity watchlist term "${term}" (${scope}).`,
  });

  res.status(201).json({ keyword: created });
});

router.delete('/admin/keywords/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
  const removed = deleteCustomKeyword(req.params.id);
  if (!removed) {
    res.status(404).json({ error: 'Keyword rule not found.' });
    return;
  }

  appendAuditLog({
    action: 'keyword_rule_removed',
    actor: req.session?.email || 'admin',
    role: 'admin',
    detail: `Removed watchlist term "${removed.term}" (${removed.scope}).`,
  });

  res.json({ ok: true, id: removed.id });
});

router.get('/admin/audit-logs', requireAdmin, (_req, res) => {
  res.json({ logs: loadStore().auditLogs.slice(0, 150) });
});

router.get('/admin/users', requireAdmin, (_req, res) => {
  const store = loadStore();
  const scanCountByUser = new Map<string, number>();
  for (const s of store.scans) {
    if (s.ownerId) {
      scanCountByUser.set(s.ownerId, (scanCountByUser.get(s.ownerId) || 0) + 1);
    }
  }

  const users = store.users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt,
    scanCount: scanCountByUser.get(u.id) || 0,
  }));

  res.json({ users });
});

export default router;
