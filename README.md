# SENTLIX — Smart Cybersecurity Threat Detection and Analysis System

SENTLIX is a full-stack cybersecurity web application built with **React**, **TypeScript**, **Tailwind CSS**, **Node.js**, and **Express.js**. It inspects suspicious URLs and potentially fraudulent text messages using deterministic, transparent heuristic rules and classifies them into **Low**, **Medium**, or **High** risk—without visiting external websites or fabricating threat verdicts.

---

## 1. Project Folder Structure

```text
├── server.ts                         # Express + Vite full-stack server entry point
├── server/
│   ├── env.ts                        # Environment variable loading & defaults
│   ├── types.ts                      # Backend TypeScript interfaces
│   ├── crypto.ts                     # Salted scrypt hashing & HMAC Bearer session tokens
│   ├── store.ts                      # Atomic JSON file persistence (data/sentlix-store.json)
│   ├── analyzers/
│   │   ├── urlAnalyzer.ts            # Static heuristic URL inspection engine
│   │   └── messageAnalyzer.ts        # Linguistic fraud & embedded-URL analyzer
│   ├── data/
│   │   └── awarenessContent.ts       # Security awareness topics & verification checklist
│   └── routes/
│       └── api.ts                    # REST API routes, validation, rate limits, auth guards
├── src/
│   ├── main.tsx                      # React root entry point
│   ├── App.tsx                       # Pathname router (/admin-login, /admin, /url-scanner, etc.)
│   ├── index.css                     # Tailwind v4 theme, typography, dark navy visual tokens
│   ├── types.ts                      # Frontend TypeScript interfaces
│   ├── lib/
│   │   └── api.ts                    # Typed REST API client (Bearer tokens kept in memory)
│   └── components/
│       ├── SentlixShell.tsx          # Atmospheric layout, SVG rings, sidebar & top header
│       ├── RiskBadge.tsx             # Accessible Low/Medium/High indicators & time helpers
│       ├── DashboardView.tsx         # Overview metrics, quick URL scan, recent history
│       ├── UrlScannerView.tsx        # URL validator, breakdown table, weighted findings
│       ├── MessageScannerView.tsx    # Fraud detector, JSX phrase highlights, embedded URLs
│       ├── HistoryView.tsx           # Searchable & filterable scan history management
│       ├── AwarenessView.tsx         # Educational cybersecurity guide & pre-click checklist
│       ├── UserAuthView.tsx          # Standard user Sign In / Register screen
│       ├── AdminLoginView.tsx        # Separate Administrator Login & first-run setup flow
│       └── AdminDashboardView.tsx    # Protected stats, trend chart, watchlist rules, logs
├── index.html                        # HTML entry point & Google Fonts
├── .env.example                      # Environment variable template
└── package.json                      # Scripts and dependencies
```

---

## 2. Installation & Local Run Commands

### Prerequisites
- Node.js **v20+** (tested on v22.24.0)
- npm

### Setup
```bash
npm install
cp .env.example .env
```

Optional environment variables in `.env`:
- `ADMIN_EMAIL` — Administrator email address.
- `ADMIN_PASSWORD` or `ADMIN_PASSWORD_HASH` — Server-side administrator credential (salted scrypt format: `scrypt$<N>$<saltHex>$<hashHex>`).
- When left unset, navigating to `/admin-login` presents a one-time **Admin Setup** form that hashes the chosen password with salted `scrypt` and locks setup immediately after completion.

### Run Locally
```bash
# Development server (Express API + Vite middleware on port 3000)
npm run dev

# Type-check
npm run lint

# Production build
npm run build

# Production server (after npm run build)
NODE_ENV=production npm start
```

---

## 3. REST API Documentation

### Public Endpoints
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Server readiness check |
| `GET` | `/api/stats/overview` | Aggregate scan counts (no PII or raw scan text) |
| `GET` | `/api/awareness` | Security awareness guides and checklist |
| `POST` | `/api/scan/url` | Validates and statically inspects `{ "url": "..." }` |
| `POST` | `/api/scan/message` | Analyses `{ "message": "..." }` and embedded URLs |
| `GET` | `/api/scans` | Returns scan history scoped to user session or tab tag |
| `GET` | `/api/scans/:id` | Returns a single scan record (ownership checked) |
| `DELETE` | `/api/scans/:id` | Deletes a scan record (ownership checked) |

### Authentication Endpoints
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/auth/admin-status` | Returns whether admin credentials are configured (`env`, `claimed`, or `none`) |
| `POST` | `/api/auth/admin-setup` | One-time first-run administrator provisioning (locks once configured) |
| `POST` | `/api/auth/admin-login` | Separate administrator sign-in (salted `scrypt` + `timingSafeEqual`) |
| `POST` | `/api/auth/register` | Registers a standard user account |
| `POST` | `/api/auth/login` | Signs in a standard user account |
| `GET` | `/api/auth/me` | Returns authenticated session user |
| `POST` | `/api/auth/logout` | Revokes active Bearer session token |

### Protected Administrator Endpoints (`Authorization: Bearer <admin-token>`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/admin/stats` | Aggregated metrics, 14-day trend, top finding categories |
| `GET` | `/api/admin/scans` | Search and filter all stored scan records |
| `DELETE` | `/api/admin/scans/:id` | Remove any scan record |
| `GET` | `/api/admin/keywords` | List custom watchlist keyword rules |
| `POST` | `/api/admin/keywords` | Add custom keyword/domain rule enforced live by scanners |
| `DELETE` | `/api/admin/keywords/:id` | Delete custom watchlist rule |
| `GET` | `/api/admin/users` | List registered users (without password hashes) |
| `GET` | `/api/admin/audit-logs` | List authentication and administrative audit events |

---

## 4. Architecture & Data Flow Diagram (DFD Level 0 / Level 1)

```text
[ End User Browser ] ──(REST JSON / Bearer)──▶ [ Express API (server/routes/api.ts) ]
[ Admin Browser    ] ──(REST JSON / Bearer)──▶       │
                                                     ├──▶ Input Validation & Rate Limiter
                                                     ├──▶ URL Heuristic Analyzer (no remote fetch)
                                                     ├──▶ Message Fraud Analyzer + URL Extractor
                                                     ├──▶ Auth Service (salted scrypt + HMAC tokens)
                                                     └──▶ Atomic JSON Store (data/sentlix-store.json)
```

---

## 5. Functional Test Cases

| ID | Module | Test Input | Expected Result |
| :--- | :--- | :--- | :--- |
| TC-01 | URL Scanner | `http://paypal-secure-verify.account-update.example.xyz/login?redirect=http://203.0.113.10` | High Risk classification with HTTP, brand impersonation, TLD, keyword, and redirect findings |
| TC-02 | URL Scanner | `javascript:alert(1)` | HTTP 400 validation error rejecting unsupported scheme |
| TC-03 | URL Scanner | `https://developer.mozilla.org/en-US/docs/Web/Security` | Low Risk classification with limitation notice |
| TC-04 | Message Scanner | Urgent bank KYC + OTP + suspicious URL sample | High Risk classification, inline highlights, embedded URL score |
| TC-05 | Message Scanner | Routine meeting schedule message | Low Risk classification with zero or minimal findings |
| TC-06 | Auth Separation | Standard user credentials submitted to `/api/auth/admin-login` | HTTP 401 rejection; regular accounts cannot access admin console |
| TC-07 | Admin RBAC | Unauthenticated `GET /api/admin/stats` | HTTP 401 Unauthorized |
| TC-08 | Watchlist Rules | Admin adds custom keyword rule `"bonus-drop"` | Subsequent URL/message scans containing `"bonus-drop"` trigger Administrator Rule finding |

---

## 6. Heuristic Limitations & Security Notes

- SENTLIX performs **static pattern analysis** only. It never visits target URLs on your behalf (preventing SSRF exposure) and does not query third-party threat feeds.
- A **Low Risk** classification means fewer heuristic red flags matched—it does **not** prove a website or message is completely safe.
- Passwords are stored exclusively as salted `scrypt` hashes verified with constant-time comparison (`crypto.timingSafeEqual`).

---

## 7. Future Enhancements

- Optional integration with live threat-intelligence feeds (e.g., VirusTotal, Google Safe Browsing) behind server-side rate limits.
- PostgreSQL or Firestore persistence backend for multi-instance cloud deployments.
- Browser extension for inline hover-based link risk hints.
- Exportable PDF/CSV scan reports for institutional incident logging.
