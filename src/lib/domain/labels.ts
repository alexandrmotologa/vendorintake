import {
  AiEngineUsed,
  AiNoticeReason,
  GateStatus,
  IntakeStatus,
  RiskTier,
  SensitivityTier,
  ToolCategory,
} from "../storage/types";

export function formatSensitivityLabel(tier: SensitivityTier): string {
  switch (tier) {
    case "PUBLIC":
      return "Public Data (0.75x)";
    case "INTERNAL":
      return "Internal Ops (1.0x)";
    case "PII_HR":
      return "PII / HR Data (1.25x)";
    case "RESTRICTED":
      return "Restricted / Regulated (1.4x)";
  }
}

export function formatCategoryLabel(cat: ToolCategory): string {
  switch (cat) {
    case "AI_MEETING_NOTES":
      return "AI Meeting Notes";
    case "ATS_RECRUITING":
      return "ATS & Recruiting";
    case "CODING_COPILOT":
      return "Coding Copilot";
    case "ANALYTICS":
      return "BI & Analytics";
    case "CRM_ENRICHMENT":
      return "CRM Enrichment";
    case "CUSTOMER_SUPPORT":
      return "Customer Support";
    case "GENERAL_SAAS":
      return "General SaaS";
  }
}

export function formatStatusLabel(status: IntakeStatus): string {
  switch (status) {
    case "PENDING_GATES":
      return "Pending Gate Review";
    case "AUTO_BLOCKED_INFOSEC":
      return "Auto-Blocked (InfoSec)";
    case "APPROVED":
      return "Approved Passport";
    case "REJECTED":
      return "Rejected";
  }
}

export function formatGateStatusLabel(status: GateStatus): string {
  switch (status) {
    case "PENDING":
      return "Awaiting Sign-Off";
    case "APPROVED":
      return "Approved";
    case "REJECTED":
      return "Rejected";
  }
}

export function formatRiskTierLabel(tier: RiskTier): string {
  switch (tier) {
    case "LOW":
      return "Low Risk";
    case "MODERATE":
      return "Moderate Risk";
    case "HIGH":
      return "High Risk";
    case "CRITICAL":
      return "Critical Risk";
  }
}

export function formatAiEngineLabel(engine: AiEngineUsed): string {
  switch (engine) {
    case "gemini":
      return "Gemini AI + Verbatim Verifier";
    case "openai":
      return "OpenAI + Verbatim Verifier";
    case "anthropic":
      return "Claude + Verbatim Verifier";
    case "deterministic-fallback":
      return "Deterministic Clause Engine";
  }
}

export function formatAiNoticeMessage(reason?: AiNoticeReason): string {
  switch (reason) {
    case "rate_limit_2m":
      return "Short AI rate limit reached (5 per 2 minutes). Switched cleanly to the deterministic DPA clause verifier.";
    case "rate_limit_daily":
      return "Daily server AI quota reached. Switched cleanly to the deterministic DPA clause verifier.";
    case "provider_quota":
      return "External AI provider quota reached. Switched cleanly to the deterministic DPA clause verifier.";
    case "provider_auth":
      return "Configured AI API key was rejected. Switched cleanly to the deterministic DPA clause verifier.";
    case "provider_unavailable":
      return "External AI provider unavailable. Switched cleanly to the deterministic DPA clause verifier.";
    default:
      return "Deterministic DPA clause verifier completed quote verification.";
  }
}
