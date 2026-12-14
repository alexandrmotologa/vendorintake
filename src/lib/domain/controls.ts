import { ControlId, GovernancePolicy } from "../storage/types";

export interface ControlDefinition {
  controlId: ControlId;
  label: string;
  shortLabel: string;
  defaultWeight: number;
  criticalForPii: boolean;
  remediationQuestion: string;
  requiredArtifact: string;
}

export const CONTROL_DEFINITIONS: ControlDefinition[] = [
  {
    controlId: "no_llm_training",
    label: "Zero Foundation-Model Training Opt-Out",
    shortLabel: "No LLM Training",
    defaultWeight: 20,
    criticalForPii: true,
    remediationQuestion:
      "Confirm in writing that customer prompts, files, and outputs are excluded from training or fine-tuning foundation models across all tiers.",
    requiredArtifact: "Signed DPA AI Addendum or Zero-Data-Retention API Schedule",
  },
  {
    controlId: "eea_data_residency",
    label: "EU/EEA Data Residency & Transfer Safeguards",
    shortLabel: "EEA Residency",
    defaultWeight: 18,
    criticalForPii: true,
    remediationQuestion:
      "Specify primary hosting region(s) and provide executed EU Standard Contractual Clauses (2021/914) or EU Data Boundary commitment if any US subprocessor access occurs.",
    requiredArtifact: "DPA Transfer Schedule + Signed EU SCCs (Module 2/3)",
  },
  {
    controlId: "soc2_or_iso27001",
    label: "SOC 2 Type II or ISO 27001 Attestation",
    shortLabel: "SOC 2 / ISO 27001",
    defaultWeight: 16,
    criticalForPii: true,
    remediationQuestion:
      "Provide an active, independent SOC 2 Type II report (with bridge letter if > 9 months old) or valid ISO/IEC 27001 certificate covering the product scope.",
    requiredArtifact: "SOC 2 Type II Report or ISO 27001 Certificate",
  },
  {
    controlId: "breach_sla_72h",
    label: "72-Hour Security Incident Notification SLA",
    shortLabel: "72h Breach SLA",
    defaultWeight: 12,
    criticalForPii: false,
    remediationQuestion:
      "Amend the DPA incident clause to guarantee written security breach notification without undue delay and no later than 72 hours after awareness.",
    requiredArtifact: "DPA Section on Personal Data Breach Notification",
  },
  {
    controlId: "subprocessor_notice_30d",
    label: "30-Day Advance Subprocessor Notice & Objection",
    shortLabel: "30d Subprocessor",
    defaultWeight: 10,
    criticalForPii: false,
    remediationQuestion:
      "Provide the current subprocessor register and commit to at least 30 days advance written notice with an explicit objection right before onboarding new subprocessors.",
    requiredArtifact: "Subprocessor List URL + 30-Day Notice Clause",
  },
  {
    controlId: "encryption_at_rest_transit",
    label: "Encryption at Rest (AES-256) & Transit (TLS 1.2+)",
    shortLabel: "Encryption",
    defaultWeight: 10,
    criticalForPii: false,
    remediationQuestion:
      "Confirm cryptographic standards for data at rest (AES-256 or equivalent) and data in transit (TLS 1.2+), including key management ownership.",
    requiredArtifact: "Security Architecture Overview / TOMs Annex",
  },
  {
    controlId: "retention_deletion_guarantee",
    label: "Post-Termination Retention & Deletion Guarantee",
    shortLabel: "Retention / Deletion",
    defaultWeight: 8,
    criticalForPii: false,
    remediationQuestion:
      "Specify maximum retention period after contract termination and confirm certified deletion or return of all customer data within 30 to 60 days.",
    requiredArtifact: "Data Return and Deletion Schedule",
  },
  {
    controlId: "sso_saml_without_paywall",
    label: "SAML 2.0 / OIDC SSO Without Enterprise Paywall",
    shortLabel: "SSO / SAML",
    defaultWeight: 6,
    criticalForPii: false,
    remediationQuestion:
      "Confirm whether SAML 2.0 or OIDC single sign-on and SCIM provisioning are included in the quoted license tier without mandatory enterprise upgrades.",
    requiredArtifact: "Order Form Security Entitlements Confirmation",
  },
];

export const CONTROL_DEFINITION_MAP: Record<ControlId, ControlDefinition> =
  Object.fromEntries(
    CONTROL_DEFINITIONS.map((def) => [def.controlId, def])
  ) as Record<ControlId, ControlDefinition>;

export const DEFAULT_GOVERNANCE_POLICY: GovernancePolicy = {
  controlWeights: {
    no_llm_training: 20,
    eea_data_residency: 18,
    soc2_or_iso27001: 16,
    breach_sla_72h: 12,
    subprocessor_notice_30d: 10,
    encryption_at_rest_transit: 10,
    retention_deletion_guarantee: 8,
    sso_saml_without_paywall: 6,
  },
  sensitivityMultipliers: {
    PUBLIC: 0.75,
    INTERNAL: 1.0,
    PII_HR: 1.25,
    RESTRICTED: 1.4,
  },
  overlapThreshold: 0.5,
  hardBlockOnMissingCritical: true,
  highRiskThreshold: 55,
};
