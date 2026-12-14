# VendorIntake

Pre-purchase SaaS and AI vendor governance console for auditing Data Processing Addenda (DPAs), detecting Shadow-AI tool overlap, scoring data-sensitivity risk, and running parallel InfoSec, Legal (DPO), and Budget sign-offs.

## Ecosystem positioning

Within the `B:\workgit` workspace, `vendorintake` governs **pre-purchase vendor security intake and Shadow-AI compliance** with zero functional overlap against sibling repositories:

- `renewpilot` tracks already contracted B2B customer renewals, uptime SLA credits, and VP discount approvals.
- `redlinepilot` edits bilateral `.docx` legal contracts with tracked changes and comment balloons.
- `dsarpilot` handles end-user and employee GDPR Art. 15 and Art. 17 data subject access and erasure requests.
- `rfpforge` drafts outbound B2B sales responses for prospect security questionnaires.
- `governmesh` audits internal codebases to generate CycloneDX and SPDX AIBOM files.
- `vendorintake` inspects inbound third-party vendor DPAs, Privacy Policies, and SOC 2 summaries before purchase, verifies cited clauses verbatim against the source text, checks redundancy against the approved internal catalog, and collects parallel InfoSec, Legal, and Budget sign-offs.

## Core capabilities

1. **3-Column Parallel Stage-Gate Board (`/`)**: Tracks active vendor requests across three parallel decision lanes (`InfoSec Gate`, `Legal DPA Gate`, and `Budget & Shadow-AI Gate`) alongside pending counts, auto-blocked PII tools, Shadow-AI overlap warnings, and an audit outbox.
2. **DPA Upload and Verbatim Clause Inspector (`/intake`)**: Parses `PDF`, `DOCX`, `TXT`, and `MD` vendor policies up to `4 MB` (`25,000` extracted characters max) with magic-byte validation. Evaluates 8 standardized GDPR and security controls using Gemini, OpenAI, Anthropic, or deterministic clause matching, and verifies every extracted quote verbatim against the source text. Unverified LLM citations automatically downgrade to `ambiguous` with a mandatory Legal review flag.
3. **Shadow-AI Overlap Detector**: Compares requested tool category, vendor domain, and capability tags against approved corporate licenses. Flags redundant spend when the overlap score reaches the configured threshold (`0.50` default) and calculates annual consolidation savings from unused seats.
4. **Parallel Sign-Off, Questionnaire, and A4 Passport (`/approvals`)**: Records independent decisions from the InfoSec Lead, Legal Counsel (DPO), and Budget Owner, generates a copyable or downloadable Vendor Remediation Questionnaire (`.txt` / `.md`), and issues a print-ready A4 Approved Vendor Passport once all three gates approve.
5. **Approved Stack, Governance Rules, and CSV Export (`/catalog`)**: Manages the licensed internal tool catalog, adjusts control weights and sensitivity multipliers, and exports procurement audit logs to RFC-4180 CSV with formula-injection neutralization.

## Architecture overview

- **Framework**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4.
- **Document Parsing**: `unpdf` for selectable PDF text and `mammoth` for DOCX files.
- **AI Execution**: Optional server-side or browser BYOK keys (`GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`) validated with Zod schemas, with automatic fallback to deterministic clause and lexicon matching when keys are absent or rate limits apply.
- **Persistence**: Isolated `vendorintake_*` tables in Supabase Postgres with RLS secret-header verification (`vendorintake_internal.verify_server_secret()`) and automatic `localStorage` fallback.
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
