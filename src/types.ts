export type RiskLevel = 'Low' | 'Medium' | 'High';
export type ScanType = 'url' | 'message';
export type FindingSeverity = 'info' | 'low' | 'medium' | 'high';
export type UserRole = 'admin' | 'user';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  expiresAt: string;
}

export interface AdminStatus {
  configured: boolean;
  source: 'env' | 'claimed' | 'none';
  authenticated: boolean;
  admin: SessionUser | null;
}

export interface ScanFinding {
  id: string;
  category: string;
  title: string;
  severity: FindingSeverity;
  weight: number;
  evidence?: string;
  explanation: string;
}

export interface ParsedUrlInfo {
  originalInput: string;
  normalizedUrl: string;
  protocol: string;
  hostname: string;
  rootDomain: string;
  port: string;
  pathname: string;
  queryKeys: string[];
  tld: string;
  subdomainCount: number;
  urlLength: number;
}

export interface UrlAnalysisResult {
  riskLevel: RiskLevel;
  score: number;
  summary: string;
  parsed: ParsedUrlInfo;
  findings: ScanFinding[];
  guidance: string[];
  limitations: string;
}

export interface MatchedSpan {
  start: number;
  end: number;
  text: string;
  category: string;
  severity: FindingSeverity;
}

export interface MessageCategoryScore {
  category: string;
  score: number;
  maxScore: number;
  hits: number;
}

export interface EmbeddedUrlCheck {
  url: string;
  riskLevel: RiskLevel;
  score: number;
  reasons: string[];
}

export interface MessageAnalysisResult {
  riskLevel: RiskLevel;
  score: number;
  summary: string;
  findings: ScanFinding[];
  matchedSpans: MatchedSpan[];
  categoryScores: MessageCategoryScore[];
  embeddedUrls: EmbeddedUrlCheck[];
  guidance: string[];
  limitations: string;
}

export interface ScanRecord {
  id: string;
  type: ScanType;
  target: string;
  targetPreview: string;
  riskLevel: RiskLevel;
  score: number;
  findingCount: number;
  createdAt: string;
  ownerId: string | null;
  ownerEmail: string | null;
  urlResult?: UrlAnalysisResult;
  messageResult?: MessageAnalysisResult;
}

export interface OverviewStats {
  totalScans: number;
  urlScans: number;
  messageScans: number;
  highRisk: number;
  mediumRisk: number;
  lowRisk: number;
  activeCustomRules: number;
}

export interface AwarenessTopic {
  id: string;
  category: string;
  title: string;
  summary: string;
  indicators: string[];
  actions: string[];
}

export interface AdminStats {
  totalScans: number;
  urlScans: number;
  messageScans: number;
  riskCounts: Record<RiskLevel, number>;
  registeredUsers: number;
  customRuleCount: number;
  auditLogCount: number;
  adminSource: 'env' | 'claimed' | 'none';
  topCategories: Array<{ category: string; count: number }>;
  dailyTrend: Array<{ date: string; total: number; high: number }>;
}

export interface CustomKeywordRule {
  id: string;
  term: string;
  scope: 'url' | 'message' | 'both';
  severity: 'low' | 'medium' | 'high';
  note: string;
  createdAt: string;
  createdBy: string;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  actor: string;
  role: 'admin' | 'user' | 'system';
  detail: string;
  createdAt: string;
}

export interface AdminUserSummary {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  lastLoginAt: string | null;
  scanCount: number;
}

export type AppRoute =
  | 'dashboard'
  | 'url-scanner'
  | 'message-scanner'
  | 'history'
  | 'awareness'
  | 'login'
  | 'admin-login'
  | 'admin';
