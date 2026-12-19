# `vendorintake`: Architecture, Engineering and Vercel Deployment Master Plan

> Pre-purchase AI and SaaS procurement security, GDPR DPA clause auditor, Shadow-AI overlap detector, and parallel multi-stakeholder sign-off console.
> Target positioning: Applied AI Engineer, AI Governance & Enterprise Automation Architect, Full-Stack Security Engineer.
> Ecosystem synergy: Governs pre-purchase vendor intake and Shadow-AI compliance, complementing [renewpilot](https://github.com/alexandrmotologa/renewpilot) (post-purchase customer renewal tracking), [dsarpilot](https://github.com/alexandrmotologa/dsarpilot) (GDPR Art. 15/17 subject requests), [governmesh](https://github.com/alexandrmotologa/governmesh) (codebase AIBOM scanning), [auditforge](https://github.com/alexandrmotologa/auditforge) (tamper-evident audit ledger), and [expensepilot](https://github.com/alexandrmotologa/expensepilot) (employee expense compliance).

## 1. Executive Summary and Strategic Positioning

### 1.1 Real-World Business Problem
Every week, HR, Marketing, or Engineering teams ask to buy a new AI recruiting assistant, analytics widget, or SaaS productivity tool. Procurement stalls for weeks because reviewing each vendor manually causes three bottlenecks:
1. **Buried GDPR and LLM training clauses:** Checking whether a vendor uses customer prompts or data to train foundation models, stores PII outside the EEA, or commits to a 72-hour breach SLA requires reading 30 pages of Privacy Policies and DPAs.
2. **Shadow-AI and redundant SaaS spend:** Different departments buy overlapping AI note-takers or recruitment widgets without realizing the company already licenses an approved tool in that category with unused seats.
3. **Serialized approval bottlenecks:** InfoSec, Legal (DPO), and Budget Owners email spreadsheets back and forth without a shared verdict ledger or standardized vendor remediation questionnaire.

### 1.2 Ecosystem Positioning Across Related Repositories
Each public companion repository covers a separate governance or operations workflow:
- [renewpilot](https://github.com/alexandrmotologa/renewpilot): Tracks *already contracted* B2B customer renewal dates, SLA credit calculations, and VP discount gates.
- [dsarpilot](https://github.com/alexandrmotologa/dsarpilot): Executes end-user and employee GDPR Art. 15/17 Data Subject Access and Erasure requests with 30-day statutory SLAs.
- [governmesh](https://github.com/alexandrmotologa/governmesh): Scans source-code repositories in Go to generate CycloneDX/SPDX AIBOMs and EU AI Act / ISO 42001 compliance checks.
- [auditforge](https://github.com/alexandrmotologa/auditforge): Provides an append-only tamper-evident audit log with Merkle DAG verification and an offline CLI verifier.
- [expensepilot](https://github.com/alexandrmotologa/expensepilot): Audits internal employee travel, per-diem, and corporate receipt claims.
- `vendorintake` (this project): Automates **pre-purchase SaaS and AI tool onboarding governance**. It ingests third-party vendor DPAs, Privacy Policies, or SOC 2 summaries (`PDF/DOCX/TXT/MD`), checks 8 mandatory security/GDPR gates with verified verbatim source quotes, detects overlap against the approved internal tool catalog, computes a deterministic Risk Index adjusted by data sensitivity tier, generates inbound vendor remediation questionnaires, and enforces parallel **InfoSec + Legal + Budget** approvals.

### 1.3 Portfolio and GitHub Positioning
- GitHub metadata coupling (12 topics across 4 dimensions):
  - Primary Domain: `vendor-risk`, `ai-governance`, `gdpr-compliance`, `saas-procurement`
  - Protocols / Formats: `pdf-parsing`, `json-schema`, `csv-export`
  - Engineering Patterns: `evidence-grounded-ai`, `parallel-approvals`, `deterministic-risk-scoring`
  - Stack / Category: `nextjs`, `typescript`, `supabase`
- 90-second workflow: Submit a new HR AI Recruiting Tool intake with a real DPA/Privacy Policy document (`PDF/DOCX/TXT/MD`), watch `vendorintake` detect missing LLM training opt-out and US-only subprocessor transfers with clickable verbatim quotes, warn that unused seats already exist on an approved company tool, auto-draft the vendor remediation questionnaire, and route parallel **InfoSec / Legal / Budget** approvals to issue an A4 Approved Vendor Passport.

## 2. System Architecture

```text
+-----------------------------------------------------------------------+
|          Procurement Intake (Tool Metadata + DPA / SOC 2 Docs)        |
|   Data Classification Tier  +  PDF / DOCX / TXT / MD Upload (<= 4 MB) |
+-----------------------------------------------------------------------+
                                   |
                                   v
+-----------------------------------------------------------------------+
|         Dual AI Clause Extractor & Deterministic Risk Engine          |
|                                                                       |
|  +-----------------------------+     +-----------------------------+  |
|  | DPA / Policy Parser         |---->| 8-Gate Compliance Verifier  |  |
|  | - unpdf / mammoth (<=25k ch)|     | - Verbatim quote matching   |  |
|  | - Gemini / OpenAI / Claude  |     | - EU/EEA Residency, Zero-   |  |
|  |   + deterministic rules     |     |   LLM-Training, SSO, SOC2,  |  |
|  +-----------------------------+     |   72h Breach, Retention     |  |
|                                      +-----------------------------+  |
|                                                    |                  |
|                                                    v                  |
|  +-----------------------------------------------------------------+  |
|  |    Data-Sensitivity Risk Scorer & Shadow-AI Overlap Detector    |  |
|  |  - Weighted Risk Index (0..100) + Hard Block on Restricted PII  |  |
|  |  - Catalog category + Jaccard tag check against approved tools  |  |
|  +-----------------------------------------------------------------+  |
+-------------------------------------|---------------------------------+
                                      |
             +------------------------+------------------------+
             v                                                 v
+-------------------------------+         +-----------------------------+
|  Supabase Postgres + Outbox   |         |  Parallel Human Sign-Off    |
|  - Isolated vendorintake_*    |         |  - InfoSec / Legal / Budget |
|    tables + RLS               |         |  - Vendor Redline Questions |
|  - Rate Limits & Audit Log    |         |  - Approved Vendor Passport |
+-------------------------------+         +-----------------------------+
```

## 3. Mathematical, Algorithmic and Domain Rules

### 3.1 Deterministic 8-Gate Compliance and Sensitivity Multiplier
Every vendor review evaluates 8 standardized governance controls $G = \{g_1, \dots, g_8\}$:
1. `no_llm_training` (Default weight `20`, Critical for `INTERNAL`, `PII_HR`, `RESTRICTED`)
2. `eea_data_residency` (Default weight `18`, Critical for `PII_HR`, `RESTRICTED`)
3. `soc2_or_iso27001` (Default weight `16`, Critical for `PII_HR`, `RESTRICTED`)
4. `breach_sla_72h` (Default weight `12`)
5. `subprocessor_notice_30d` (Default weight `10`)
6. `encryption_at_rest_transit` (Default weight `10`)
7. `retention_deletion_guarantee` (Default weight `8`)
8. `sso_saml_without_paywall` (Default weight `6`)

Each control receives status `met (0 risk)`, `ambiguous (0.5 risk)`, or `missing (1.0 risk)`:
$$\text{BaseRisk} = 100 \cdot \frac{\sum_{i=1}^{8} w_i \cdot r_i}{\sum_{i=1}^{8} w_i}, \quad \text{FinalRisk} = \min\left(100, \text{round}(\text{BaseRisk} \cdot m_{\text{sensitivity}})\right)$$
where $m_{\text{sensitivity}} \in \{0.75\ (\text{Public}), 1.0\ (\text{Internal}), 1.25\ (\text{PII/HR}), 1.4\ (\text{Restricted})\}$.

- **Hard Blocker Gate:** If sensitivity is `PII_HR` or `RESTRICTED` and either `no_llm_training === "missing"` or `soc2_or_iso27001 === "missing"`, the intake is flagged `autoBlocked = true` and overall status starts as `AUTO_BLOCKED_INFOSEC` regardless of total score.
- **Verbatim Quote Verification:** Every extracted clause quote is checked against whitespace-normalized, case-folded source text; unverified LLM extractions downgrade automatically from `met` to `ambiguous` with `quoteVerified = false` and a mandatory Legal inspection flag (`MANDATORY_LEGAL_INSPECTION`).

### 3.2 Shadow-AI and Existing Stack Overlap Detector
Compares requested tool category (`AI_MEETING_NOTES`, `ATS_RECRUITING`, `CODING_COPILOT`, `ANALYTICS`, `CRM_ENRICHMENT`, `CUSTOMER_SUPPORT`, `GENERAL_SAAS`), capability tags, and vendor domain against the organization's approved catalog:
- Computes category match bonus (`0.45` when categories match) plus normalized Jaccard tag similarity (`0.55 * |A ∩ B| / |A ∪ B|`), or exact normalized domain match (`1.0`).
- If the composite score `>= overlapThreshold` (default `0.5`), emits **`REDUNDANT_TOOL_ALERT`** naming the existing licensed tool, unused seats available (`licensedSeats - activeSeats`), and estimated annual savings by consolidating seats rather than purchasing a redundant subscription.

### 3.3 Parallel 3-Stakeholder Gate and Edge Cases
A vendor intake reaches `APPROVED` only when **InfoSec Lead**, **Legal Counsel (DPO)**, and **Budget Owner** each record `APPROVED` (with optional conditional notes such as `"Require signed SCC addendum"`).
- Any single `REJECTED` decision moves the overall request to `REJECTED` with logged rationale.
- **Edge Case 1 (Auto-Blocked Exception Override):** If `autoBlocked` is true, InfoSec Lead cannot record `APPROVED` without supplying a non-empty written remediation or exception condition note (`>= 8` characters).
- **Edge Case 2 (File & Magic-Byte Integrity):** Uploaded `.pdf` and `.docx` binaries must match `%PDF-` or `PK` ZIP headers respectively; spoofed extensions or image-only PDFs with `< 10` selectable characters return explicit HTTP 400/422 errors without running AI.
- **Edge Case 3 (Document Length Cap):** Extracted text is truncated cleanly at `25,000` characters before both AI analysis and verbatim quote verification so every citation resolves inside the displayed document viewer.
- **Edge Case 4 (Zero-Weight Policy Guard):** Governance policy updates validate positive total control weight (`sum(weights) > 0`) to prevent division by zero.
- **Edge Case 5 (CSV Formula Injection Prevention):** Audit and intake CSV exports neutralize leading `=`, `+`, `-`, `@`, `\t`, or `\r` cell prefixes with a leading single quote inside RFC-4180 quoting.

### 3.4 Security and Validation Guardrails
- Vendor DPA/Policy uploads capped at `4 MB` (`PDF/DOCX/TXT/MD`), extracted text capped at `25,000` characters.
- Per-IP rate limiting via Supabase (`vendorintake_rate_limits`: 5 AI analyses per 2 minutes, 25/day per hashed IP, 120/day global cap) with automatic fallback to deterministic clause/lexicon matching.
- Anti-SSRF guard (`resolveAndValidatePublicWebhookUrl`) blocking private/reserved IPv4/IPv6 ranges, localhost/internal suffixes, embedded credentials, non-HTTP(S) schemes, and DNS records resolving to private IPs on outbound `#sec-procurement` / Webhook notifications.

## 4. Core Workflows, Human Gates and UI Routes

1. `/` (**Procurement Risk Command Center & 3-Column Stage-Gate Board**):
   - Live KPI strip: Pending Intakes, High-Risk / Auto-Blocked Tools, Shadow-AI Overlaps Flagged, Estimated Annual Savings.
   - **3-Column Parallel Stage-Gate Kanban Board** (`InfoSec Gate` | `Legal DPA Gate` | `Budget & Shadow-AI Gate`) contrasting active vendor requests by live stakeholder lane with filtering, lane status badges, and direct links to DPA inspection and sign-off.
   - Autopilot vs. Human Responsibility Matrix contrasting automated DPA clause verification and redundancy scoring against parallel InfoSec/Legal/Budget human decisions.
   - Audit Trail and Outbox (`#sec-procurement`, vendor questionnaire email preview, SSRF-safe Webhook POST).
2. `/intake` (**New Tool Intake & DPA Clause Inspector**):
   - Clean intake form (tool name, vendor name, vendor domain, requesting team, category, capability tags, annual cost, requested seats, data sensitivity tier, AI model usage flag) plus `PDF/DOCX/TXT/MD` upload for Privacy Policy/DPA and realistic sample vendor packets.
   - Split-screen Inspector showing the 8 governance controls, Shadow-AI overlap alert banner, clickable verbatim DPA citations highlighted inside the document viewer, and computed Risk Index.
3. `/approvals` (**Parallel Sign-Off & Vendor Questionnaire**):
   - Dedicated sign-off cards for **InfoSec Lead**, **Legal Counsel (DPO)**, and **Budget Owner** with conditional approval notes and rejection rationale.
   - Auto-generated **Vendor Remediation Questionnaire** (Copy / `.txt` / `.md`) listing missing or ambiguous DPA/SOC 2 questions, plus A4 Printable **Approved Vendor Passport**.
4. `/catalog` (**Approved SaaS/AI Registry, Rules & Exports**):
   - Browse and manage approved corporate tools, edit control weights and data-sensitivity thresholds, and export full procurement audit logs and intake registers to RFC-4180 CSV.

## 5. UX, Visual Design Identity, Accessibility and Persistence

### 5.1 Visual Identity and Layout Architecture
- **Design Genre & Palette:** Architectural Governance & Trust-Passport Console on cool gray (`#F3F4F6`) with Deep Governance Plum (`#5B21B6`), Warning Amber (`#D97706`), Dark Obsidian badges (`#18181B`), and crisp `#FFFFFF` surfaces with `1px` `#E5E7EB` hairline borders.
- **Typography Pairing:** `DM Sans` interface copy paired with `JetBrains Mono` for GDPR DPA clause references and Risk Index vectors.
- **Distinct Home (`/`) Architecture:** 3-Column Parallel Stage-Gate Kanban Board (`InfoSec Gate` | `Legal DPA Gate` | `Budget & Shadow-AI Gate`) directly on `/`.

### 5.2 Accessibility, UI Standards and Persistence
- **Product UI:** Clean English-only SaaS interface (`EN`), `tabular-nums` for risk indices, currency savings, and SLAs, `white-space: nowrap; flex-shrink: 0` on all buttons, tabs, and status pills.
- **Responsive & WCAG 2.1 AA:** Verified across `320px` to `1920px` with zero horizontal overflow, Escape/backdrop close on modals, and full keyboard focus indicators.
- **Supabase Persistence:** Isolated `vendorintake_*` tables in Supabase Postgres with RLS secret gate (`vendorintake_internal.verify_server_secret()`) and `localStorage` fallback.

## 6. Directory Structure

```text
vendorintake/
├── src/
│   ├── app/
│   │   ├── page.tsx                         # 3-Column Parallel Stage-Gate Kanban Console
│   │   ├── intake/page.tsx                  # Tool Submission, DPA Upload & Clause Inspector
│   │   ├── approvals/page.tsx               # Parallel InfoSec/Legal/Budget Sign-Off & A4 Passport
│   │   ├── catalog/page.tsx                 # Approved Stack, Governance Weights & CSV Export
│   │   └── api/
│   │       ├── health/route.ts
│   │       ├── workspace/route.ts
│   │       ├── webhooks/dispatch/route.ts
│   │       └── ai/
│   │           └── analyze-dpa/route.ts     # DPA / SOC 2 PDF/DOCX/TXT extractor & clause scorer
│   ├── components/
│   │   ├── layout/                          # AppShell, SettingsModal
│   │   └── shared/                          # HitlBadge, ActionLoader, RiskGauge, AuditOutbox, PrintableDoc
│   └── lib/
│       ├── ai/                              # client.ts, fallback.ts, rate-limit.ts, request-config.ts
│       ├── domain/                          # risk-engine.ts, quote-verifier.ts, overlap.ts, questionnaire.ts, csv.ts, passport.ts
│       ├── data/seed.ts                     # Realistic AI recruiting, analytics & Shadow-AI cases
│       ├── storage/                         # types.ts, supabase-server.ts, local-store.ts, store.tsx
│       └── utils/                           # download.ts, security.ts
├── docs/
│   ├── ARCHITECTURE.md
│   ├── RISK_SCORING.md
│   ├── supabase_schema.sql
│   └── images/
├── tests/                                   # Vitest risk math, quote check, overlap & parallel gates
├── .env.example
├── LICENSE
├── package.json
├── README.md
└── MASTER_PLAN.md
```

## 7. Implementation and Verification Roadmap

1. **Phase 1: Compliance Risk Engine, Quote Verifier & Overlap Detector (`src/lib/domain/`, `tests/`)**
   - Build 8-gate risk calculations, hard PII/LLM-training block logic, verbatim DPA quote verification, Shadow-AI overlap detection, questionnaire generator, and CSV export with full Vitest coverage.
2. **Phase 2: Document Extraction API, Rate Limits & Persistence (`src/lib/ai/`, `src/lib/storage/`, `src/app/api/`)**
   - Implement `unpdf`/`mammoth` parser (`/api/ai/analyze-dpa`), Zod validation + deterministic clause fallback, anti-SSRF webhooks, and isolated `vendorintake_*` Supabase schema.
3. **Phase 3: UI Pages, Parallel Sign-Off & Exports (`src/app/`, `src/components/`)**
   - Build all 4 pages with `ActionLoader`, toast notices, 3-column Kanban console, clickable DPA quote highlighter, copyable vendor questionnaire, A4 Vendor Passport, and CSV export.
4. **Phase 4: Audit, Accessibility, Verification & Deployment**
   - Pass `vitest run`, `tsc --noEmit`, `eslint .`, `next build`, Playwright viewport checks, `accesslumens`, and live Vercel deployment.
