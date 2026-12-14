# VendorIntake Architecture

## Runtime components

1. **Client State Store (`src/lib/storage/store.tsx`)**: Hydrates the workspace from `/api/workspace` when Supabase is configured, or falls back to `localStorage` via `src/lib/storage/local-store.ts`. Every mutation recalculates gate summaries, audit entries, and outbox previews deterministically.
2. **DPA Analysis API (`src/app/api/ai/analyze-dpa/route.ts`)**:
   - Accepts either `multipart/form-data` (`file` up to 4 MB plus tool metadata) or JSON payloads with pasted policy text.
   - Validates `.pdf` (`%PDF-`) and `.docx` (`PK` ZIP) magic bytes before parsing with `unpdf` or `mammoth`.
   - Normalizes and caps extracted text at `25,000` characters.
   - Invokes the configured AI provider (`src/lib/ai/client.ts`) subject to Supabase-backed rate limits (`src/lib/ai/rate-limit.ts`), or falls back to deterministic clause rules (`src/lib/ai/fallback.ts`).
   - Passes all 8 control verdicts through `src/lib/domain/quote-verifier.ts` to verify that every cited quote appears verbatim in the whitespace-normalized source text.
   - Runs `src/lib/domain/risk-engine.ts` and `src/lib/domain/overlap.ts` to produce the final risk index, hard-block decision, and Shadow-AI alert.
3. **Workspace Persistence (`src/app/api/workspace/route.ts` and `src/lib/storage/supabase-server.ts`)**:
   - Reads and writes isolated `vendorintake_workspaces`, `vendorintake_catalog`, `vendorintake_intakes`, `vendorintake_audit_log`, and `vendorintake_outbox` tables.
   - Authenticates requests via the `x-vendorintake-server-secret` header verified by `vendorintake_internal.verify_server_secret()` in Postgres RLS policies.
4. **SSRF-Protected Webhook Dispatcher (`src/app/api/webhooks/dispatch/route.ts` and `src/lib/utils/security.ts`)**:
   - Rejects non-HTTP(S) schemes, embedded credentials, local/internal hostnames, and private or reserved IPv4/IPv6 ranges both syntactically and after DNS resolution.

## Data flow

```text
Upload DPA (PDF/DOCX/TXT/MD) or Paste Text
  -> Magic-Byte & Size Check (<= 4 MB)
  -> Text Extraction (<= 25,000 chars)
  -> AI Clause Extractor (Zod) or Deterministic Fallback
  -> Verbatim Quote Verifier (downgrades unverified LLM citations)
  -> 8-Gate Weighted Risk Engine + Sensitivity Multiplier + Hard Block Check
  -> Shadow-AI Catalog Overlap Detector
  -> Parallel Stage-Gate Persistence (InfoSec | Legal DPA | Budget)
  -> Vendor Remediation Questionnaire + A4 Approved Vendor Passport
```
