# Risk Scoring and Governance Rules

## 1. Eight standardized governance controls

Every vendor intake evaluates eight compliance controls:

| Control ID | Default Weight | Critical for PII/HR and Restricted | Description |
|---|---:|---|---|
| `no_llm_training` | 20 | Yes (Hard Blocker if missing) | Explicit opt-out or contractual prohibition on training foundation models with customer inputs or outputs |
| `eea_data_residency` | 18 | Yes | Primary processing and storage within the EU/EEA, or valid SCCs with documented transfer safeguards |
| `soc2_or_iso27001` | 16 | Yes (Hard Blocker if missing) | Active SOC 2 Type II report or ISO/IEC 27001 certification |
| `breach_sla_72h` | 12 | No | Security incident notification SLA within 72 hours or less |
| `subprocessor_notice_30d` | 10 | No | Advance written notice (30 days) and objection window before adding subprocessors |
| `encryption_at_rest_transit` | 10 | No | AES-256 encryption at rest and TLS 1.2+ in transit |
| `retention_deletion_guarantee` | 8 | No | Documented retention schedule and post-termination deletion SLA |
| `sso_saml_without_paywall` | 6 | No | SAML 2.0 / OIDC SSO included without forcing an enterprise-only surcharge |

## 2. Deterministic risk formula

Each control receives one of three statuses:
- `met`: risk factor `0.0`
- `ambiguous`: risk factor `0.5`
- `missing`: risk factor `1.0`

Base risk is the weighted mean normalized to `0..100`:

```text
BaseRisk = 100 * sum(weight_i * risk_i) / sum(weight_i)
```

The final Risk Index multiplies `BaseRisk` by the Data Sensitivity Tier multiplier and clamps to `100`:

| Data Classification Tier | Multiplier |
|---|---:|
| `PUBLIC` | 0.75 |
| `INTERNAL` | 1.00 |
| `PII_HR` | 1.25 |
| `RESTRICTED` | 1.40 |

```text
FinalRisk = min(100, round(BaseRisk * sensitivityMultiplier))
```

## 3. Verbatim quote verification and hard blocks

- **Verbatim Quote Guard**: Every extracted quote is whitespace-normalized and lowercased, then checked against the normalized source document text. If a quote returned by an LLM does not match a substring in the source text, the control status downgrades from `met` to `ambiguous`, `quoteVerified` is set to `false`, and the intake receives a mandatory Legal review warning.
- **Hard Blocker Gate**: When sensitivity is `PII_HR` or `RESTRICTED` and either `no_llm_training` or `soc2_or_iso27001` is `missing` (with `hardBlockOnMissingCritical` enabled), the intake is flagged `autoBlocked = true` and enters `AUTO_BLOCKED_INFOSEC`. InfoSec approval for an auto-blocked intake requires an explicit written exception condition.

## 4. Shadow-AI overlap detection

Requested tools are scored against every approved tool in the corporate catalog:
- Exact normalized vendor domain match sets `overlapScore = 1.0`.
- Otherwise, `overlapScore = (categoryMatch ? 0.45 : 0) + 0.55 * jaccard(requestedTags, catalogTags)`.
- When `overlapScore >= overlapThreshold` (`0.50` default), a `REDUNDANT_TOOL_ALERT` is attached with the matched approved tool, its unused seats (`licensedSeats - activeSeats`), and estimated annual consolidation savings.
