import type {
  CustomKeywordRule,
  EmbeddedUrlCheck,
  FindingSeverity,
  MatchedSpan,
  MessageAnalysisResult,
  MessageCategoryScore,
  ScanFinding,
} from '../types.ts';
import { analyzeUrl, classifyScore } from './urlAnalyzer.ts';

interface PhraseRule {
  phrase: string;
  category: string;
  severity: FindingSeverity;
  weight: number;
  explanation: string;
}

const MESSAGE_RULES: PhraseRule[] = [
  // Urgency & pressure
  {
    phrase: 'act now',
    category: 'Urgency & Pressure',
    severity: 'medium',
    weight: 12,
    explanation: 'Pressures recipients to respond before verifying the request.',
  },
  {
    phrase: 'urgent action required',
    category: 'Urgency & Pressure',
    severity: 'high',
    weight: 18,
    explanation: 'Classic urgency framing commonly used in phishing and smishing lures.',
  },
  {
    phrase: 'immediately',
    category: 'Urgency & Pressure',
    severity: 'low',
    weight: 8,
    explanation: 'Demands rapid action to reduce critical thinking time.',
  },
  {
    phrase: 'within 24 hours',
    category: 'Urgency & Pressure',
    severity: 'medium',
    weight: 14,
    explanation: 'Artificial deadline intended to trigger hurried decisions.',
  },
  {
    phrase: 'final notice',
    category: 'Urgency & Pressure',
    severity: 'medium',
    weight: 15,
    explanation: 'Creates fear of imminent loss or penalty if ignored.',
  },
  {
    phrase: 'expires today',
    category: 'Urgency & Pressure',
    severity: 'medium',
    weight: 12,
    explanation: 'Time-limited warning often paired with fraudulent verification links.',
  },
  {
    phrase: 'last warning',
    category: 'Urgency & Pressure',
    severity: 'medium',
    weight: 14,
    explanation: 'Intimidating deadline commonly seen in account-suspension scams.',
  },

  // Credential & OTP harvesting
  {
    phrase: 'share your otp',
    category: 'Credential Requests',
    severity: 'high',
    weight: 30,
    explanation: 'Legitimate banks and services never ask you to disclose a one-time passcode.',
  },
  {
    phrase: 'one-time password',
    category: 'Credential Requests',
    severity: 'medium',
    weight: 16,
    explanation: 'Mentions one-time authentication codes that attackers attempt to intercept.',
  },
  {
    phrase: 'otp',
    category: 'Credential Requests',
    severity: 'low',
    weight: 10,
    explanation: 'References an OTP verification code; verify who initiated the request.',
  },
  {
    phrase: 'verify your password',
    category: 'Credential Requests',
    severity: 'high',
    weight: 24,
    explanation: 'Directly asks the recipient to confirm or reveal account credentials.',
  },
  {
    phrase: 'cvv',
    category: 'Credential Requests',
    severity: 'high',
    weight: 26,
    explanation: 'Requests card security code details, a strong indicator of payment fraud.',
  },
  {
    phrase: 'seed phrase',
    category: 'Credential Requests',
    severity: 'high',
    weight: 34,
    explanation: 'Wallet recovery phrases give full control over funds and must never be shared.',
  },
  {
    phrase: 'recovery phrase',
    category: 'Credential Requests',
    severity: 'high',
    weight: 32,
    explanation: 'Requesting a recovery phrase is a hallmark of cryptocurrency theft scams.',
  },
  {
    phrase: 'update your kyc',
    category: 'Credential Requests',
    severity: 'high',
    weight: 22,
    explanation: 'KYC update prompts are heavily abused in SMS banking phishing campaigns.',
  },
  {
    phrase: 'verify your account',
    category: 'Credential Requests',
    severity: 'medium',
    weight: 16,
    explanation: 'Common phishing instruction designed to push victims toward fake login pages.',
  },
  {
    phrase: 'confirm your identity',
    category: 'Credential Requests',
    severity: 'medium',
    weight: 14,
    explanation: 'Often precedes requests for personal ID numbers or banking credentials.',
  },
  {
    phrase: 'pin number',
    category: 'Credential Requests',
    severity: 'high',
    weight: 24,
    explanation: 'Unsolicited requests for a PIN are strongly indicative of fraud.',
  },

  // Financial lures
  {
    phrase: 'you have won',
    category: 'Financial Lures',
    severity: 'high',
    weight: 22,
    explanation: 'Unsolicited prize notifications are frequently advance-fee scams.',
  },
  {
    phrase: 'claim your prize',
    category: 'Financial Lures',
    severity: 'high',
    weight: 22,
    explanation: 'Encourages clicking unknown links or paying fees for nonexistent rewards.',
  },
  {
    phrase: 'lottery',
    category: 'Financial Lures',
    severity: 'high',
    weight: 22,
    explanation: 'Lottery announcements from unknown senders are overwhelmingly fraudulent.',
  },
  {
    phrase: 'gift card',
    category: 'Financial Lures',
    severity: 'high',
    weight: 24,
    explanation: 'Payment via gift cards is irreversible and a common scammer demand.',
  },
  {
    phrase: 'wire transfer',
    category: 'Financial Lures',
    severity: 'medium',
    weight: 16,
    explanation: 'Direct wire transfers offer limited buyer protection once sent.',
  },
  {
    phrase: 'double your money',
    category: 'Financial Lures',
    severity: 'high',
    weight: 26,
    explanation: 'Guaranteed high returns are a classic indicator of investment fraud.',
  },
  {
    phrase: 'tax refund',
    category: 'Financial Lures',
    severity: 'medium',
    weight: 16,
    explanation: 'Tax rebate claims are frequently used to harvest bank account details.',
  },
  {
    phrase: 'processing fee',
    category: 'Financial Lures',
    severity: 'medium',
    weight: 14,
    explanation: 'Upfront fees requested to release funds or prizes are typical advance-fee lures.',
  },
  {
    phrase: 'cashback',
    category: 'Financial Lures',
    severity: 'low',
    weight: 8,
    explanation: 'Unsolicited cashback offers sometimes trick users into approving debit requests.',
  },

  // Threats & fear tactics
  {
    phrase: 'account suspended',
    category: 'Threats & Coercion',
    severity: 'high',
    weight: 20,
    explanation: 'Claims of suspension exploit fear to drive victims to fraudulent portals.',
  },
  {
    phrase: 'account will be blocked',
    category: 'Threats & Coercion',
    severity: 'high',
    weight: 22,
    explanation: 'Threatens immediate account lockout unless the user complies quickly.',
  },
  {
    phrase: 'legal action',
    category: 'Threats & Coercion',
    severity: 'high',
    weight: 20,
    explanation: 'Threatening lawsuits or prosecution is a common intimidation tactic.',
  },
  {
    phrase: 'arrest warrant',
    category: 'Threats & Coercion',
    severity: 'high',
    weight: 28,
    explanation: 'Government agencies do not issue arrest warrants via casual SMS or chat.',
  },
  {
    phrase: 'unauthorized transaction',
    category: 'Threats & Coercion',
    severity: 'medium',
    weight: 14,
    explanation: 'Frequently used to alarm victims into calling fake support numbers.',
  },
  {
    phrase: 'permanently closed',
    category: 'Threats & Coercion',
    severity: 'medium',
    weight: 14,
    explanation: 'Fear-based wording pushing immediate compliance.',
  },
  {
    phrase: 'sim will be deactivated',
    category: 'Threats & Coercion',
    severity: 'high',
    weight: 22,
    explanation: 'Telecom deactivation threats are a widespread KYC phishing pretext.',
  },

  // Channel diversion / impersonation
  {
    phrase: 'click the link below',
    category: 'Suspicious Requests',
    severity: 'medium',
    weight: 12,
    explanation: 'Generic call to action commonly paired with disguised phishing links.',
  },
  {
    phrase: 'do not tell anyone',
    category: 'Suspicious Requests',
    severity: 'high',
    weight: 24,
    explanation: 'Requests for secrecy aim to isolate the target from trusted advisors.',
  },
  {
    phrase: 'keep this confidential',
    category: 'Suspicious Requests',
    severity: 'medium',
    weight: 14,
    explanation: 'Secrecy instructions are common in impersonation and business email scams.',
  },
  {
    phrase: 'download the app',
    category: 'Suspicious Requests',
    severity: 'medium',
    weight: 12,
    explanation: 'Sideloading or installing apps from messages can introduce remote-access malware.',
  },
  {
    phrase: 'install apk',
    category: 'Suspicious Requests',
    severity: 'high',
    weight: 26,
    explanation: 'Installing APK files sent via chat bypasses app-store safety checks.',
  },
  {
    phrase: 'customer care number',
    category: 'Suspicious Requests',
    severity: 'low',
    weight: 10,
    explanation: 'Always look up support numbers on official websites rather than inside messages.',
  },
];

export const MESSAGE_LIMITATIONS_NOTICE =
  'SENTLIX evaluates message text using deterministic linguistic rules and embedded-URL heuristics. Subtle or novel social-engineering messages may evade keyword checks, and legitimate alerts can occasionally trigger caution words. Always verify requests independently with the sender.';

const ZERO_WIDTH_REGEX = /[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g;
const URL_EXTRACT_REGEX = /\b(?:https?:\/\/|www\.)[^\s<>()"']{4,256}/gi;

function findPhraseOccurrences(textLower: string, phrase: string): Array<{ start: number; end: number }> {
  const results: Array<{ start: number; end: number }> = [];
  const lowerPhrase = phrase.toLowerCase();
  if (!lowerPhrase) return results;

  let startIndex = 0;
  while (startIndex < textLower.length) {
    const found = textLower.indexOf(lowerPhrase, startIndex);
    if (found === -1) break;

    const before = found === 0 ? ' ' : textLower[found - 1];
    const after =
      found + lowerPhrase.length >= textLower.length ? ' ' : textLower[found + lowerPhrase.length];
    const wordBoundaryBefore = !/[a-z0-9]/i.test(before);
    const wordBoundaryAfter = !/[a-z0-9]/i.test(after);

    if (wordBoundaryBefore && wordBoundaryAfter) {
      results.push({ start: found, end: found + lowerPhrase.length });
    }
    startIndex = found + lowerPhrase.length;
  }
  return results;
}

function mergeSpans(spans: MatchedSpan[]): MatchedSpan[] {
  if (spans.length <= 1) return spans;
  const severityRank: Record<FindingSeverity, number> = { high: 4, medium: 3, low: 2, info: 1 };
  const sorted = [...spans].sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start;
    return severityRank[b.severity] - severityRank[a.severity];
  });

  const merged: MatchedSpan[] = [];
  for (const span of sorted) {
    const prev = merged[merged.length - 1];
    if (!prev || span.start >= prev.end) {
      merged.push(span);
    } else if (severityRank[span.severity] > severityRank[prev.severity]) {
      merged[merged.length - 1] = {
        ...span,
        start: prev.start,
        end: Math.max(prev.end, span.end),
      };
    }
  }
  return merged;
}

export function analyzeMessage(
  rawMessage: string,
  customKeywords: CustomKeywordRule[] = []
): MessageAnalysisResult {
  const cleaned = rawMessage.replace(/\r\n/g, '\n').trim();
  if (!cleaned) {
    throw new Error('Please enter a message to analyze.');
  }
  if (cleaned.length > 8000) {
    throw new Error('Message exceeds maximum supported length of 8,000 characters.');
  }

  const textLower = cleaned.toLowerCase();
  const findings: ScanFinding[] = [];
  const rawSpans: MatchedSpan[] = [];
  const categoryMap = new Map<string, { score: number; maxScore: number; hits: number }>();

  const trackCategory = (category: string, points: number, cap = 35) => {
    const existing = categoryMap.get(category) ?? { score: 0, maxScore: cap, hits: 0 };
    existing.score = Math.min(cap, existing.score + points);
    existing.hits += 1;
    categoryMap.set(category, existing);
  };

  let totalScore = 0;
  const addFinding = (finding: ScanFinding) => {
    findings.push(finding);
    totalScore += finding.weight;
    trackCategory(finding.category, finding.weight);
  };

  // 1. Evaluate built-in linguistic fraud rules
  for (const rule of MESSAGE_RULES) {
    const hits = findPhraseOccurrences(textLower, rule.phrase);
    if (hits.length === 0) continue;

    for (const h of hits.slice(0, 3)) {
      rawSpans.push({
        start: h.start,
        end: h.end,
        text: cleaned.slice(h.start, h.end),
        category: rule.category,
        severity: rule.severity,
      });
    }

    addFinding({
      id: `msg-${rule.phrase.replace(/\s+/g, '-')}`,
      category: rule.category,
      title: `Detected phrase: "${rule.phrase}"`,
      severity: rule.severity,
      weight: rule.weight,
      evidence: cleaned.slice(hits[0].start, hits[0].end),
      explanation: rule.explanation,
    });
  }

  // 2. Admin-managed custom keyword rules
  for (const custom of customKeywords) {
    if (custom.scope !== 'message' && custom.scope !== 'both') continue;
    const term = custom.term.trim();
    if (!term) continue;
    const hits = findPhraseOccurrences(textLower, term);
    if (hits.length === 0) continue;

    const weight = custom.severity === 'high' ? 24 : custom.severity === 'medium' ? 14 : 8;
    for (const h of hits.slice(0, 3)) {
      rawSpans.push({
        start: h.start,
        end: h.end,
        text: cleaned.slice(h.start, h.end),
        category: 'Administrator Rule',
        severity: custom.severity,
      });
    }

    addFinding({
      id: `msg-custom-${custom.id}`,
      category: 'Administrator Rule',
      title: `Matched custom watchlist term: "${term}"`,
      severity: custom.severity,
      weight,
      evidence: cleaned.slice(hits[0].start, hits[0].end),
      explanation: custom.note || 'Flagged by an administrator-configured rule in SENTLIX.',
    });
  }

  // 3. Formatting & invisible-character anomalies
  const zeroWidthMatches = cleaned.match(ZERO_WIDTH_REGEX);
  if (zeroWidthMatches && zeroWidthMatches.length > 0) {
    addFinding({
      id: 'msg-zero-width',
      category: 'Obfuscation',
      title: `Contains ${zeroWidthMatches.length} invisible zero-width character(s)`,
      severity: 'medium',
      weight: 16,
      evidence: 'Hidden Unicode formatting',
      explanation:
        'Invisible characters are sometimes inserted inside words to evade automated spam filters.',
    });
  }

  const letters = cleaned.replace(/[^a-zA-Z]/g, '');
  if (letters.length >= 24) {
    const upperCount = (letters.match(/[A-Z]/g) || []).length;
    const ratio = upperCount / letters.length;
    if (ratio >= 0.55) {
      addFinding({
        id: 'msg-excessive-caps',
        category: 'Urgency & Pressure',
        severity: 'low',
        weight: 8,
        title: `Excessive uppercase lettering (${Math.round(ratio * 100)}%)`,
        evidence: 'ALL-CAPS emphasis',
        explanation:
          'Heavy use of uppercase text is frequently used to create alarm or mimic official warning notices.',
      });
    }
  }

  const exclamationCount = (cleaned.match(/!/g) || []).length;
  if (exclamationCount >= 4) {
    addFinding({
      id: 'msg-excessive-exclamations',
      category: 'Urgency & Pressure',
      severity: 'low',
      weight: 6,
      title: `Multiple exclamation marks (${exclamationCount})`,
      evidence: `${exclamationCount} "!" characters`,
      explanation: 'Overuse of exclamation points often accompanies aggressive urgency or prize lures.',
    });
  }

  // 4. Inspect embedded URLs inside the message
  const embeddedUrls: EmbeddedUrlCheck[] = [];
  const rawUrlMatches = Array.from(new Set(cleaned.match(URL_EXTRACT_REGEX) || [])).slice(0, 5);
  for (const matchedUrl of rawUrlMatches) {
    const cleanedUrl = matchedUrl.replace(/[.,;!?]+$/, '');
    const normalized = cleanedUrl.toLowerCase().startsWith('www.') ? `https://${cleanedUrl}` : cleanedUrl;
    try {
      const check = analyzeUrl(normalized, customKeywords);
      embeddedUrls.push({
        url: cleanedUrl,
        riskLevel: check.riskLevel,
        score: check.score,
        reasons: check.findings.slice(0, 3).map((f) => f.title),
      });

      const urlStart = cleaned.indexOf(cleanedUrl);
      if (urlStart >= 0) {
        rawSpans.push({
          start: urlStart,
          end: urlStart + cleanedUrl.length,
          text: cleanedUrl,
          category: 'Embedded Link',
          severity: check.riskLevel === 'High' ? 'high' : check.riskLevel === 'Medium' ? 'medium' : 'low',
        });
      }

      if (check.riskLevel === 'High') {
        addFinding({
          id: `msg-url-high-${embeddedUrls.length}`,
          category: 'Embedded Link',
          title: `Embedded high-risk URL detected`,
          severity: 'high',
          weight: 26,
          evidence: cleanedUrl,
          explanation: `The link "${cleanedUrl}" triggered high-risk URL indicators: ${check.findings
            .slice(0, 2)
            .map((f) => f.title)
            .join('; ')}.`,
        });
      } else if (check.riskLevel === 'Medium') {
        addFinding({
          id: `msg-url-med-${embeddedUrls.length}`,
          category: 'Embedded Link',
          title: `Embedded suspicious URL detected`,
          severity: 'medium',
          weight: 14,
          evidence: cleanedUrl,
          explanation: `The link "${cleanedUrl}" showed medium-risk characteristics during static inspection.`,
        });
      }
    } catch {
      // Ignore malformed incidental tokens
    }
  }

  // 5. Phone number solicitation note when combined with urgency or threats
  const phoneMatch = /\b(?:\+?\d[\d\s\-()]{7,15}\d)\b/.exec(cleaned);
  if (phoneMatch && totalScore >= 14) {
    addFinding({
      id: 'msg-phone-callback',
      category: 'Suspicious Requests',
      title: 'Requests callback alongside suspicious language',
      severity: 'low',
      weight: 8,
      evidence: phoneMatch[0],
      explanation:
        'Verify phone numbers directly on an official card, statement, or website rather than calling numbers supplied inside unexpected messages.',
    });
  }

  const finalScore = Math.min(100, Math.max(0, totalScore));
  const riskLevel = classifyScore(finalScore);

  const defaultCategories = [
    'Urgency & Pressure',
    'Credential Requests',
    'Financial Lures',
    'Threats & Coercion',
    'Suspicious Requests',
  ];
  for (const cat of defaultCategories) {
    if (!categoryMap.has(cat)) {
      categoryMap.set(cat, { score: 0, maxScore: 35, hits: 0 });
    }
  }

  const categoryScores: MessageCategoryScore[] = Array.from(categoryMap.entries()).map(
    ([category, values]) => ({
      category,
      score: values.score,
      maxScore: values.maxScore,
      hits: values.hits,
    })
  );

  const summary =
    riskLevel === 'High'
      ? 'This message exhibits strong indicators of fraud, coercion, or credential harvesting. Do not reply, call listed numbers, or open embedded links.'
      : riskLevel === 'Medium'
        ? 'This message contains several patterns commonly seen in phishing or scam outreach. Independently confirm its authenticity first.'
        : findings.length === 0
          ? 'No suspicious language patterns were matched. Exercise normal caution with unsolicited requests or links.'
          : 'A small number of caution terms appeared in this message. Confirm the sender identity before acting.';

  const guidance =
    riskLevel === 'High'
      ? [
          'Never share OTPs, PINs, passwords, CVV codes, or recovery phrases in response to a message.',
          'Do not click links or install apps sent through unsolicited SMS, email, or chat messages.',
          'Contact the claimed organization using an official number from your card or bookmark.',
        ]
      : riskLevel === 'Medium'
        ? [
            'Pause before reacting to deadlines or threats—legitimate institutions allow verification.',
            'Inspect any embedded links carefully before opening them.',
            'Check the sender address or phone number against prior verified correspondence.',
          ]
        : [
            'Remain skeptical of unexpected money, delivery, or account alerts even with a low score.',
            'Verify sensitive requests through a second trusted communication channel.',
          ];

  return {
    riskLevel,
    score: finalScore,
    summary,
    findings: findings.sort((a, b) => b.weight - a.weight),
    matchedSpans: mergeSpans(rawSpans),
    categoryScores,
    embeddedUrls,
    guidance,
    limitations: MESSAGE_LIMITATIONS_NOTICE,
  };
}
