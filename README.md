<p align="center">
  <img src="docs/images/logo.png?raw=true" alt="VendorIntake Sentinel Owl Logo" width="130" style="border-radius: 24px;" />
</p>

<h1 align="center">VendorIntake</h1>

<p align="center">
  Pre-purchase SaaS and AI vendor governance console for auditing Data Processing Addenda (DPAs), detecting Shadow-AI tool overlap, scoring data-sensitivity risk, and running parallel InfoSec, Legal (DPO), and Budget sign-offs.
</p>

<p align="center">
  <a href="https://vendorintake.vercel.app">Live App</a> &bull;
  <a href="docs/ARCHITECTURE.md">Architecture</a> &bull;
  <a href="docs/RISK_SCORING.md">Risk Scoring</a> &bull;
  <a href="docs/supabase_schema.sql">Supabase Schema</a> &bull;
  <a href="MASTER_PLAN.md">Master Plan</a> &bull;
  <a href="LICENSE">MIT License</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-18181B?style=flat-square&logo=next.js" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Supabase-Postgres%20RLS-3ECF8E?style=flat-square&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/GDPR-8--Gate%20DPA%20Audit-5B21B6?style=flat-square" alt="8-Gate DPA Audit" />
  <img src="https://img.shields.io/badge/License-MIT-047857?style=flat-square" alt="MIT License" />
</p>

<p align="center">
  <img src="docs/images/vendorintake_demo.gif" alt="VendorIntake Live Workflow Demo" width="880" />
</p>

## Ecosystem positioning

Within the same compliance and operations portfolio, `vendorintake` governs pre-purchase vendor security intake and Shadow-AI checks, separate from these companion repositories:

- [renewpilot](https://github.com/alexandrmotologa/renewpilot) tracks already contracted B2B customer renewals, contractual SLA credits, and VP discount approvals.
- [dsarpilot](https://github.com/alexandrmotologa/dsarpilot) handles end-user and employee GDPR Art. 15 and Art. 17 data subject access and erasure requests.
- [governmesh](https://github.com/alexandrmotologa/governmesh) scans codebases to generate CycloneDX and SPDX AI Bill of Materials (AIBOM) files with EU AI Act and ISO 42001 checks.
- [auditforge](https://github.com/alexandrmotologa/auditforge) provides an append-only tamper-evident audit log with Merkle DAG verification and an offline CLI verifier.
- [expensepilot](https://github.com/alexandrmotologa/expensepilot) audits internal employee travel, per-diem, and corporate receipt claims.

`vendorintake` inspects inbound third-party vendor DPAs, Privacy Policies, and SOC 2 summaries before purchase, verifies cited clauses verbatim against the source text, checks redundancy against the approved internal catalog, and collects parallel InfoSec, Legal, and Budget sign-offs.

## Core capabilities

1. **3-Column Parallel Stage-Gate Board (`/`)**: Tracks active vendor requests across three parallel decision lanes (`InfoSec Gate`, `Legal DPA Gate`, and `Budget & Shadow-AI Gate`) alongside pending counts, auto-blocked PII tools, Shadow-AI overlap warnings, and an SSRF-verified audit outbox.
2. **DPA Upload and Verbatim Clause Inspector (`/intake`)**: Parses `PDF`, `DOCX`, `TXT`, and `MD` vendor policies up to `4 MB` (`25,000` extracted characters max) with magic-byte validation (`%PDF-` / `PK`). Evaluates 8 standardized GDPR and security controls using Gemini, OpenAI, Anthropic, or deterministic clause rules, and verifies every extracted quote verbatim against the source text. Unverified LLM citations automatically downgrade to `ambiguous` with a mandatory Legal review flag.
3. **Shadow-AI Overlap Detector**: Compares requested tool category, vendor domain, and capability tags against approved corporate licenses. Flags redundant spend when the overlap score reaches the configured threshold (`0.50` default) and computes annual consolidation savings strictly from unused licensed seats (`0` when no spare seats exist).
4. **Parallel Sign-Off, Questionnaire, and A4 Passport (`/approvals`)**: Records independent decisions from the InfoSec Lead, Legal Counsel (DPO), and Budget Owner, generates a copyable or downloadable Vendor Remediation Questionnaire (`.txt` / `.md`), and issues a print-ready A4 Approved Vendor Passport once all three gates approve (with printing disabled on rejected vendors).
5. **Approved Stack, Governance Rules, and CSV Export (`/catalog`)**: Manages the licensed internal tool catalog (`activeSeats <= licensedSeats`), adjusts control weights and sensitivity multipliers, and exports procurement intakes and audit logs to RFC-4180 CSV with formula-injection neutralization.

## Screenshots

| Stage-Gate Kanban Board (`/`) | DPA Clause Inspector (`/intake`) |
| :---: | :---: |
| ![Parallel Stage-Gate Board](docs/images/vendorintake-1.png) | ![DPA Clause Inspector](docs/images/vendorintake-2.png) |

| Parallel Sign-Off & Passport (`/approvals`) | Catalog & Risk Weights (`/catalog`) |
| :---: | :---: |
| ![Parallel Sign-Off and Passport](docs/images/vendorintake-3.png) | ![Approved Catalog and Governance Rules](docs/images/vendorintake-4.png) |

## Architecture overview

- **Framework**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4.
- **Document Parsing**: `unpdf` for selectable PDF text and `mammoth` for DOCX files.
- **AI Execution**: Optional server-side or browser BYOK keys (`GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`) validated with Zod schemas, with automatic fallback to deterministic clause and lexicon matching when keys are absent or rate limits apply.
- **Persistence**: Isolated `vendorintake_*` tables in Supabase Postgres with RLS secret-header verification (`vendorintake_internal.verify_server_secret()`), upsert-then-prune collection syncing, and automatic `localStorage` fallback.
- **Security Controls**: Per-IP and global rate limiting (`5` requests per `2` minutes, `25` per day per hashed IP, `120` per day global cap), magic-byte inspection on file uploads, and anti-SSRF DNS/IP validation on outbound webhook dispatches.

See [Architecture](docs/ARCHITECTURE.md), [Risk Scoring](docs/RISK_SCORING.md), [Supabase Schema](docs/supabase_schema.sql), and [Master Plan](MASTER_PLAN.md).

## Local setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and optionally add AI or Supabase variables. Without any environment variables, the app runs using the deterministic DPA clause engine and browser `localStorage`.
3. Run tests, typecheck, and dev server:
   ```bash
   npm test
   npm run typecheck
   npm run dev
   ```

## License

MIT. See [LICENSE](LICENSE).
