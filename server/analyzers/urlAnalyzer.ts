import type { CustomKeywordRule, RiskLevel, ScanFinding, UrlAnalysisResult } from '../types.ts';

const HIGH_RISK_TLDS = new Set([
  'tk',
  'ml',
  'ga',
  'cf',
  'gq',
  'zip',
  'mov',
  'top',
  'xyz',
  'click',
  'buzz',
  'rest',
  'work',
  'support',
  'gq',
  'country',
  'kim',
  'loan',
  'cam',
  'icu',
  'sbs',
  'cyou',
]);

const URL_SHORTENERS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'ow.ly',
  'is.gd',
  'buff.ly',
  'rb.gy',
  'cutt.ly',
  'shorturl.at',
  'tiny.cc',
  'rebrand.ly',
]);

const SUSPICIOUS_PATH_KEYWORDS = [
  'login',
  'signin',
  'sign-in',
  'verify',
  'verification',
  'account',
  'update',
  'secure',
  'security',
  'password',
  'passwd',
  'reset',
  'otp',
  'wallet',
  'confirm',
  'billing',
  'invoice',
  'refund',
  'suspended',
  'unlock',
  'webscr',
  'kyc',
  'claim',
  'reward',
  'bonus',
  'auth',
];

const BRAND_DOMAINS: Array<{ brand: string; officialDomains: string[] }> = [
  { brand: 'paypal', officialDomains: ['paypal.com', 'paypal.me'] },
  { brand: 'google', officialDomains: ['google.com', 'google.co.in', 'accounts.google.com', 'googleapis.com'] },
  { brand: 'microsoft', officialDomains: ['microsoft.com', 'live.com', 'outlook.com', 'office.com', 'microsoftonline.com'] },
  { brand: 'apple', officialDomains: ['apple.com', 'icloud.com'] },
  { brand: 'amazon', officialDomains: ['amazon.com', 'amazon.in', 'amazon.co.uk', 'aws.amazon.com'] },
  { brand: 'netflix', officialDomains: ['netflix.com'] },
  { brand: 'instagram', officialDomains: ['instagram.com'] },
  { brand: 'whatsapp', officialDomains: ['whatsapp.com', 'wa.me'] },
  { brand: 'facebook', officialDomains: ['facebook.com', 'fb.com', 'meta.com'] },
  { brand: 'linkedin', officialDomains: ['linkedin.com'] },
  { brand: 'chase', officialDomains: ['chase.com'] },
  { brand: 'citibank', officialDomains: ['citibank.com', 'citi.com'] },
  { brand: 'hdfc', officialDomains: ['hdfcbank.com'] },
  { brand: 'icici', officialDomains: ['icicibank.com'] },
  { brand: 'sbi', officialDomains: ['onlinesbi.sbi', 'sbi.co.in'] },
  { brand: 'metamask', officialDomains: ['metamask.io'] },
  { brand: 'binance', officialDomains: ['binance.com'] },
  { brand: 'coinbase', officialDomains: ['coinbase.com'] },
];

const DANGEROUS_EXTENSIONS = ['.exe', '.scr', '.bat', '.cmd', '.vbs', '.js', '.msi', '.apk', '.ps1', '.hta', '.jar', '.iso'];

const MULTI_PART_PUBLIC_SUFFIXES = new Set([
  'co.uk',
  'org.uk',
  'ac.uk',
  'gov.uk',
  'co.in',
  'org.in',
  'net.in',
  'gov.in',
  'ac.in',
  'com.au',
  'co.jp',
  'co.nz',
]);

export const URL_LIMITATIONS_NOTICE =
  'SENTLIX performs static heuristic inspection of the URL text only. It does not visit remote websites, check live SSL certificate authorities, or query real-time external threat feeds. A "Low" classification means fewer suspicious patterns were detected—it does not guarantee a website is completely safe.';

function isIPv4(hostname: string): boolean {
  const parts = hostname.split('.');
  if (parts.length !== 4) return false;
  return parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) >= 0 && Number(part) <= 255);
}

function isObfuscatedIp(hostname: string): boolean {
  if (/^0x[0-9a-f]+$/i.test(hostname)) return true;
  if (/^\d{8,11}$/.test(hostname)) return true;
  const parts = hostname.split('.');
  if (parts.length === 4 && parts.some((p) => /^0\d+/.test(p) || /^0x/i.test(p))) return true;
  return false;
}

function extractRootDomain(hostname: string): { rootDomain: string; tld: string; subdomainCount: number } {
  const lower = hostname.toLowerCase().replace(/\.$/, '');
  if (isIPv4(lower) || lower.startsWith('[') || !lower.includes('.')) {
    return { rootDomain: lower, tld: '', subdomainCount: 0 };
  }

  const labels = lower.split('.').filter(Boolean);
  if (labels.length <= 2) {
    return {
      rootDomain: labels.join('.'),
      tld: labels[labels.length - 1] || '',
      subdomainCount: 0,
    };
  }

  const lastTwo = labels.slice(-2).join('.');
  if (MULTI_PART_PUBLIC_SUFFIXES.has(lastTwo) && labels.length >= 3) {
    return {
      rootDomain: labels.slice(-3).join('.'),
      tld: lastTwo,
      subdomainCount: Math.max(0, labels.length - 3),
    };
  }

  return {
    rootDomain: labels.slice(-2).join('.'),
    tld: labels[labels.length - 1] || '',
    subdomainCount: Math.max(0, labels.length - 2),
  };
}

function isOfficialDomain(rootDomain: string, hostname: string, officialDomains: string[]): boolean {
  const host = hostname.toLowerCase();
  const root = rootDomain.toLowerCase();
  return officialDomains.some(
    (official) => root === official || host === official || host.endsWith(`.${official}`)
  );
}

function normalizeCandidateUrl(rawInput: string): { url: URL; normalizedUrl: string; hadImplicitScheme: boolean } {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error('Please enter a URL to analyze.');
  }
  if (trimmed.length > 2048) {
    throw new Error('URL exceeds maximum supported length of 2,048 characters.');
  }
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) {
    throw new Error('URL contains invalid control characters.');
  }

  const schemeMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(trimmed);
  if (schemeMatch) {
    const scheme = schemeMatch[1].toLowerCase();
    if (scheme !== 'http' && scheme !== 'https') {
      throw new Error(`Unsupported URL scheme "${scheme}:". Only http:// and https:// URLs are inspected.`);
    }
  }

  let candidate = trimmed;
  let hadImplicitScheme = false;
  if (!/^https?:\/\//i.test(candidate)) {
    if (!candidate.includes('.') && !candidate.startsWith('localhost')) {
      throw new Error('Please enter a valid web address (for example, https://example.com).');
    }
    candidate = `https://${candidate}`;
    hadImplicitScheme = true;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error('The URL format is invalid. Check for typos or unsupported characters.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// URLs are supported.');
  }
  if (!parsed.hostname || /\s/.test(trimmed)) {
    throw new Error('The URL must include a valid hostname without spaces.');
  }

  return { url: parsed, normalizedUrl: parsed.href, hadImplicitScheme };
}

export function classifyScore(score: number): RiskLevel {
  if (score >= 55) return 'High';
  if (score >= 25) return 'Medium';
  return 'Low';
}

export function analyzeUrl(
  rawInput: string,
  customKeywords: CustomKeywordRule[] = []
): UrlAnalysisResult {
  const { url, normalizedUrl, hadImplicitScheme } = normalizeCandidateUrl(rawInput);
  const findings: ScanFinding[] = [];
  const hostname = url.hostname.toLowerCase();
  const { rootDomain, tld, subdomainCount } = extractRootDomain(hostname);
  const fullLower = normalizedUrl.toLowerCase();
  const pathLower = url.pathname.toLowerCase();
  const queryKeys = Array.from(url.searchParams.keys());

  let score = 0;
  const addFinding = (finding: ScanFinding) => {
    findings.push(finding);
    score += finding.weight;
  };

  // 1. Transport protocol check
  if (url.protocol === 'http:') {
    addFinding({
      id: 'url-insecure-http',
      category: 'Transport Security',
      title: 'Unencrypted HTTP connection',
      severity: 'medium',
      weight: 16,
      evidence: 'http://',
      explanation:
        'This link uses HTTP instead of HTTPS. Any data submitted on the page can be intercepted or altered in transit.',
    });
  } else if (hadImplicitScheme) {
    addFinding({
      id: 'url-missing-scheme',
      category: 'URL Structure',
      title: 'No protocol specified in input',
      severity: 'info',
      weight: 0,
      evidence: rawInput.trim(),
      explanation:
        'No http:// or https:// prefix was provided, so SENTLIX parsed the hostname assuming https://. Verify the actual protocol used by the link.',
    });
  }

  // 2. Credential userinfo (@) obfuscation
  if (url.username || url.password || rawInput.includes('@')) {
    addFinding({
      id: 'url-userinfo-at',
      category: 'Deception Technique',
      title: 'Contains "@" user-info syntax',
      severity: 'high',
      weight: 30,
      evidence: '@',
      explanation:
        'Attackers place a trusted brand before "@" so users miss that browsers actually navigate to the domain after "@".',
    });
  }

  // 3. IP address or obfuscated IP hostname
  if (isIPv4(hostname) || hostname.startsWith('[') || isObfuscatedIp(hostname)) {
    addFinding({
      id: 'url-ip-host',
      category: 'Domain Reputation',
      title: 'Uses raw or obfuscated IP address instead of a domain',
      severity: 'high',
      weight: 28,
      evidence: hostname,
      explanation:
        'Legitimate consumer services rarely ask users to sign in via a direct IP address. Attackers use raw or encoded IPs to evade domain-name inspection.',
    });
  }

  // 4. Local/internal target note
  if (
    hostname === 'localhost' ||
    hostname.startsWith('127.') ||
    hostname.startsWith('10.') ||
    hostname.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(hostname)
  ) {
    addFinding({
      id: 'url-private-address',
      category: 'Network Scope',
      title: 'Points to a local or private network address',
      severity: 'low',
      weight: 10,
      evidence: hostname,
      explanation:
        'This address points to an internal or loopback host rather than a public website. SENTLIX never contacts URLs on your behalf.',
    });
  }

  // 5. Punycode / IDN homograph check
  if (hostname.includes('xn--')) {
    addFinding({
      id: 'url-punycode',
      category: 'Deception Technique',
      title: 'Internationalized (Punycode) domain detected',
      severity: 'high',
      weight: 25,
      evidence: hostname,
      explanation:
        'Punycode domains starting with "xn--" can disguise look-alike Unicode characters as familiar brand names (homograph attacks).',
    });
  }

  // 6. URL shortener masking
  if (URL_SHORTENERS.has(hostname) || URL_SHORTENERS.has(rootDomain)) {
    addFinding({
      id: 'url-shortener',
      category: 'Obfuscation',
      title: 'Shortened link hides final destination',
      severity: 'medium',
      weight: 18,
      evidence: rootDomain,
      explanation:
        'URL shorteners obscure where a link truly leads. Avoid entering sensitive information until you confirm the final destination domain.',
    });
  }

  // 7. High-abuse TLD
  if (tld && HIGH_RISK_TLDS.has(tld)) {
    addFinding({
      id: 'url-risky-tld',
      category: 'Domain Structure',
      title: `Top-level domain ".${tld}" is frequently abused in phishing`,
      severity: 'medium',
      weight: 18,
      evidence: `.${tld}`,
      explanation:
        'Low-cost or freely registered TLDs appear disproportionately in temporary phishing campaigns. This does not prove malice, but extra caution is warranted.',
    });
  }

  // 8. Excessive subdomains
  if (subdomainCount >= 3) {
    addFinding({
      id: 'url-many-subdomains',
      category: 'Domain Structure',
      title: `Excessive subdomain depth (${subdomainCount} levels)`,
      severity: subdomainCount >= 4 ? 'high' : 'medium',
      weight: subdomainCount >= 4 ? 22 : 14,
      evidence: hostname,
      explanation:
        'Phishing links often stack familiar words into nested subdomains (for example, paypal.secure.login.example.com) to conceal the real root domain.',
    });
  }

  // 9. Non-standard port
  if (url.port && url.port !== '80' && url.port !== '443') {
    addFinding({
      id: 'url-unusual-port',
      category: 'URL Structure',
      title: `Non-standard port (${url.port}) specified`,
      severity: 'low',
      weight: 10,
      evidence: `:${url.port}`,
      explanation:
        'Standard public websites use port 80 (HTTP) or 443 (HTTPS). Custom ports are sometimes used for staging servers or malicious drop pages.',
    });
  }

  // 10. Excessive hyphens in hostname
  const hyphenCount = (hostname.match(/-/g) || []).length;
  if (hyphenCount >= 3) {
    addFinding({
      id: 'url-excessive-hyphens',
      category: 'Domain Structure',
      title: `Unusually high number of hyphens (${hyphenCount}) in hostname`,
      severity: 'medium',
      weight: 12,
      evidence: hostname,
      explanation:
        'Look-alike phishing domains often combine brand names and action words with multiple hyphens (such as secure-account-verify-login.example).',
    });
  }

  // 11. Brand impersonation outside official root domain
  const hostAndPath = `${hostname}${pathLower}`;
  const impersonatedBrands: string[] = [];
  for (const entry of BRAND_DOMAINS) {
    if (hostAndPath.includes(entry.brand) && !isOfficialDomain(rootDomain, hostname, entry.officialDomains)) {
      impersonatedBrands.push(entry.brand);
    }
  }
  if (impersonatedBrands.length > 0) {
    const label = impersonatedBrands.slice(0, 3).join(', ');
    addFinding({
      id: 'url-brand-impersonation',
      category: 'Impersonation',
      title: `References known brand (${label}) on an unrelated domain`,
      severity: 'high',
      weight: 30,
      evidence: `${label} on ${rootDomain}`,
      explanation:
        'The URL contains a well-known brand or banking term, yet the actual root domain does not match its official domain. Verify directly via a bookmarked site.',
    });
  }

  // 12. Suspicious credential/action keywords in path/query
  const pathAndQuery = `${pathLower}${url.search.toLowerCase()}`;
  const matchedKeywords = SUSPICIOUS_PATH_KEYWORDS.filter((kw) => pathAndQuery.includes(kw));
  if (matchedKeywords.length >= 2) {
    addFinding({
      id: 'url-suspicious-path-multi',
      category: 'Suspicious Path',
      title: 'Multiple sensitive account keywords in URL path or query',
      severity: 'medium',
      weight: 16,
      evidence: matchedKeywords.slice(0, 5).join(', '),
      explanation:
        'Combining multiple account-verification terms in the URL path or query string is a frequent characteristic of credential-harvesting links.',
    });
  } else if (matchedKeywords.length === 1 && url.protocol === 'http:') {
    addFinding({
      id: 'url-suspicious-path-http',
      category: 'Suspicious Path',
      title: `Sensitive action keyword ("${matchedKeywords[0]}") over insecure HTTP`,
      severity: 'medium',
      weight: 14,
      evidence: matchedKeywords[0],
      explanation:
        'Requesting sign-in, password, or billing actions over an unencrypted HTTP link exposes submitted information.',
    });
  }

  // 13. Dangerous file extension or double extension
  const doubleExtMatch = /\.(pdf|doc|docx|xls|xlsx|jpg|png|txt|zip)\.(exe|scr|bat|cmd|vbs|js|msi|apk|ps1|hta)$/i.exec(
    pathLower
  );
  if (doubleExtMatch) {
    addFinding({
      id: 'url-double-extension',
      category: 'Payload Indicator',
      title: `Double file extension (${doubleExtMatch[0]}) detected`,
      severity: 'high',
      weight: 32,
      evidence: doubleExtMatch[0],
      explanation:
        'Files masquerading as documents while ending in an executable extension are strongly associated with malware delivery.',
    });
  } else {
    const riskyExt = DANGEROUS_EXTENSIONS.find((ext) => pathLower.endsWith(ext));
    if (riskyExt) {
      addFinding({
        id: 'url-dangerous-extension',
        category: 'Payload Indicator',
        title: `Direct link to executable or script file (${riskyExt})`,
        severity: 'high',
        weight: 26,
        evidence: riskyExt,
        explanation:
          'Direct downloads of executable or installer files from unsolicited links carry a significant malware risk.',
      });
    }
  }

  // 14. Length and percent-encoding obfuscation
  if (normalizedUrl.length >= 160) {
    addFinding({
      id: 'url-excessive-length',
      category: 'Obfuscation',
      title: `Long URL (${normalizedUrl.length} characters)`,
      severity: 'low',
      weight: 10,
      evidence: `${normalizedUrl.length} chars`,
      explanation:
        'Very long URLs are sometimes used to hide the true destination or embed tracking and redirect payloads past the visible address bar.',
    });
  }

  const encodedCount = (normalizedUrl.match(/%[0-9a-f]{2}/gi) || []).length;
  if (encodedCount >= 6) {
    addFinding({
      id: 'url-heavy-encoding',
      category: 'Obfuscation',
      title: `Heavy percent-encoding (${encodedCount} encoded bytes)`,
      severity: 'medium',
      weight: 14,
      evidence: `${encodedCount} sequences`,
      explanation:
        'Excessive URL encoding can obscure suspicious keywords, redirects, or script payloads from casual inspection.',
    });
  }

  // 15. Open-redirect style parameters
  const redirectKeys = queryKeys.filter((k) =>
    /^(redirect|redirect_uri|return|returnurl|next|url|goto|dest|destination|continue)$/i.test(k)
  );
  if (redirectKeys.length > 0 && /https?%3a|https?:\/\//i.test(url.search)) {
    addFinding({
      id: 'url-open-redirect',
      category: 'URL Structure',
      title: 'Contains nested URL redirect parameter',
      severity: 'medium',
      weight: 14,
      evidence: redirectKeys.join(', '),
      explanation:
        'Embedded redirect parameters can bounce users from a legitimate domain to an unexpected third-party website.',
    });
  }

  // 16. Admin-managed custom keyword/domain rules
  for (const rule of customKeywords) {
    if (rule.scope !== 'url' && rule.scope !== 'both') continue;
    const term = rule.term.trim().toLowerCase();
    if (!term) continue;
    if (fullLower.includes(term)) {
      const weight = rule.severity === 'high' ? 28 : rule.severity === 'medium' ? 16 : 8;
      addFinding({
        id: `url-custom-${rule.id}`,
        category: 'Administrator Rule',
        title: `Matched custom watchlist term: "${rule.term}"`,
        severity: rule.severity,
        weight,
        evidence: rule.term,
        explanation: rule.note || 'Flagged by an administrator-configured detection rule in SENTLIX.',
      });
    }
  }

  // Cap score cleanly at 100
  const finalScore = Math.min(100, Math.max(0, score));
  const riskLevel = classifyScore(finalScore);

  const summary =
    riskLevel === 'High'
      ? `Multiple high-risk indicators were detected on ${rootDomain}. Do not enter credentials or download files from this address.`
      : riskLevel === 'Medium'
        ? `Several cautious patterns were identified on ${rootDomain}. Independently verify the sender and domain before interacting.`
        : findings.length === 0
          ? `No heuristic red flags were triggered for ${rootDomain}. Remember that static inspection cannot guarantee a site is completely safe.`
          : `Minor structural observations were noted for ${rootDomain}. Continue to verify the source and domain independently.`;

  const guidance =
    riskLevel === 'High'
      ? [
          'Do not open the link, sign in, or submit OTPs, passwords, or payment details.',
          'Navigate directly to the official service using a saved bookmark or typed address.',
          'Report the link to your email provider, IT desk, or relevant anti-phishing authority.',
        ]
      : riskLevel === 'Medium'
        ? [
            'Check the exact root domain carefully—ignore extra words placed in subdomains or paths.',
            'Confirm with the sender using a separate trusted channel before clicking.',
            'Avoid submitting sensitive information until legitimacy is verified.',
          ]
        : [
            'Verify that the root domain matches the organization you expect to visit.',
            'Inspect the browser padlock and watch for unexpected login or download prompts.',
            'Treat unsolicited links cautiously even when static pattern checks appear low risk.',
          ];

  return {
    riskLevel,
    score: finalScore,
    summary,
    parsed: {
      originalInput: rawInput.trim(),
      normalizedUrl,
      protocol: url.protocol.replace(':', '').toUpperCase(),
      hostname,
      rootDomain,
      port: url.port || (url.protocol === 'https:' ? '443' : '80'),
      pathname: url.pathname || '/',
      queryKeys: queryKeys.slice(0, 12),
      tld: tld ? `.${tld}` : 'none',
      subdomainCount,
      urlLength: normalizedUrl.length,
    },
    findings: findings.sort((a, b) => b.weight - a.weight),
    guidance,
    limitations: URL_LIMITATIONS_NOTICE,
  };
}
