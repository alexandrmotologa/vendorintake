import { z } from "zod";

export const CONTROL_IDS = [
  "no_llm_training",
  "eea_data_residency",
  "soc2_or_iso27001",
  "breach_sla_72h",
  "subprocessor_notice_30d",
  "encryption_at_rest_transit",
  "retention_deletion_guarantee",
  "sso_saml_without_paywall",
] as const;

export const ControlIdSchema = z.enum(CONTROL_IDS);
export type ControlId = z.infer<typeof ControlIdSchema>;

export const ControlStatusSchema = z.enum(["met", "ambiguous", "missing"]);
export type ControlStatus = z.infer<typeof ControlStatusSchema>;

export const SensitivityTierSchema = z.enum([
  "PUBLIC",
  "INTERNAL",
  "PII_HR",
  "RESTRICTED",
]);
export type SensitivityTier = z.infer<typeof SensitivityTierSchema>;

export const ToolCategorySchema = z.enum([
  "AI_MEETING_NOTES",
  "ATS_RECRUITING",
  "CODING_COPILOT",
  "ANALYTICS",
  "CRM_ENRICHMENT",
  "CUSTOMER_SUPPORT",
  "GENERAL_SAAS",
]);
export type ToolCategory = z.infer<typeof ToolCategorySchema>;

export const RiskTierSchema = z.enum(["LOW", "MODERATE", "HIGH", "CRITICAL"]);
export type RiskTier = z.infer<typeof RiskTierSchema>;

export const GateStatusSchema = z.enum(["PENDING", "APPROVED", "REJECTED"]);
export type GateStatus = z.infer<typeof GateStatusSchema>;

export const GateLaneSchema = z.enum(["infosec", "legal", "budget"]);
export type GateLane = z.infer<typeof GateLaneSchema>;

export const IntakeStatusSchema = z.enum([
  "PENDING_GATES",
  "AUTO_BLOCKED_INFOSEC",
  "APPROVED",
  "REJECTED",
]);
export type IntakeStatus = z.infer<typeof IntakeStatusSchema>;

export const AiEngineUsedSchema = z.enum([
  "gemini",
  "openai",
  "anthropic",
  "deterministic-fallback",
]);
export type AiEngineUsed = z.infer<typeof AiEngineUsedSchema>;

export const AiProviderChoiceSchema = z.enum([
  "auto",
  "gemini",
  "openai",
  "anthropic",
  "deterministic",
]);
export type AiProviderChoice = z.infer<typeof AiProviderChoiceSchema>;

export type AiNoticeReason =
  | "rate_limit_2m"
  | "rate_limit_daily"
  | "provider_quota"
  | "provider_auth"
  | "provider_unavailable";

export const ControlVerdictSchema = z.object({
  controlId: ControlIdSchema,
  label: z.string().min(1),
  weight: z.number().min(0).max(100),
  criticalForPii: z.boolean(),
  status: ControlStatusSchema,
  rawStatus: ControlStatusSchema.optional(),
  quote: z.string().max(600).nullable(),
  quoteVerified: z.boolean(),
  mandatoryLegalInspection: z.boolean(),
  rationale: z.string().min(1).max(600),
});
export type ControlVerdict = z.infer<typeof ControlVerdictSchema>;

export const OverlapAlertSchema = z.object({
  matchedToolId: z.string().min(1),
  matchedToolName: z.string().min(1),
  matchedVendorName: z.string().min(1),
  category: ToolCategorySchema,
  overlapScore: z.number().min(0).max(1),
  matchedTags: z.array(z.string()),
  unusedSeatsAvailable: z.number().int().min(0),
  estimatedAnnualSavingsUsd: z.number().min(0),
  reason: z.string().min(1),
});
export type OverlapAlert = z.infer<typeof OverlapAlertSchema>;

export const StakeholderGateDecisionSchema = z.object({
  lane: GateLaneSchema,
  status: GateStatusSchema,
  reviewerName: z.string().max(120).nullable(),
  decidedAt: z.string().nullable(),
  conditionalNote: z.string().max(600).nullable(),
});
export type StakeholderGateDecision = z.infer<typeof StakeholderGateDecisionSchema>;

export const GateSetSchema = z.object({
  infosec: StakeholderGateDecisionSchema,
  legal: StakeholderGateDecisionSchema,
  budget: StakeholderGateDecisionSchema,
});
export type GateSet = z.infer<typeof GateSetSchema>;

export const ApprovedToolBaseSchema = z.object({
  id: z.string().min(1).max(64),
  toolName: z.string().min(1).max(120),
  vendorName: z.string().min(1).max(120),
  vendorDomain: z.string().min(1).max(120),
  category: ToolCategorySchema,
  capabilityTags: z.array(z.string().min(1).max(40)).min(1).max(12),
  licensedSeats: z.number().int().min(1).max(50000),
  activeSeats: z.number().int().min(0).max(50000),
  annualCostUsd: z.number().min(0).max(10_000_000),
  ownerTeam: z.string().min(1).max(80),
  approvedUntil: z.string().min(4).max(32),
  notes: z.string().max(600).default(""),
});

export const ApprovedToolSchema = ApprovedToolBaseSchema.refine(
  (tool) => tool.activeSeats <= tool.licensedSeats,
  {
    message: "Active seats cannot exceed licensed seats.",
    path: ["activeSeats"],
  }
);
export type ApprovedTool = z.infer<typeof ApprovedToolSchema>;

export const GovernancePolicySchema = z
  .object({
    controlWeights: z.object({
      no_llm_training: z.number().int().min(1).max(50),
      eea_data_residency: z.number().int().min(1).max(50),
      soc2_or_iso27001: z.number().int().min(1).max(50),
      breach_sla_72h: z.number().int().min(1).max(50),
      subprocessor_notice_30d: z.number().int().min(1).max(50),
      encryption_at_rest_transit: z.number().int().min(1).max(50),
      retention_deletion_guarantee: z.number().int().min(1).max(50),
      sso_saml_without_paywall: z.number().int().min(1).max(50),
    }),
    sensitivityMultipliers: z.object({
      PUBLIC: z.number().min(0.5).max(2),
      INTERNAL: z.number().min(0.5).max(2),
      PII_HR: z.number().min(0.5).max(2.5),
      RESTRICTED: z.number().min(0.5).max(3),
    }),
    overlapThreshold: z.number().min(0.1).max(1),
    hardBlockOnMissingCritical: z.boolean(),
    highRiskThreshold: z.number().int().min(20).max(95),
  })
  .refine(
    (policy) =>
      Object.values(policy.controlWeights).reduce((sum, w) => sum + w, 0) > 0,
    {
      message: "Total control weights must be greater than zero.",
      path: ["controlWeights"],
    }
  );
export type GovernancePolicy = z.infer<typeof GovernancePolicySchema>;

export const VendorIntakeRecordSchema = z.object({
  id: z.string().min(1).max(64),
  toolName: z.string().min(1).max(120),
  vendorName: z.string().min(1).max(120),
  vendorDomain: z.string().min(1).max(120),
  requestingTeam: z.string().min(1).max(80),
  requesterName: z.string().min(1).max(100),
  category: ToolCategorySchema,
  capabilityTags: z.array(z.string().min(1).max(40)).max(12),
  annualCostUsd: z.number().min(0).max(10_000_000),
  requestedSeats: z.number().int().min(1).max(50000),
  sensitivityTier: SensitivityTierSchema,
  usesAiModel: z.boolean(),
  documentName: z.string().min(1).max(180),
  documentText: z.string().min(10).max(25000),
  controls: z.array(ControlVerdictSchema).length(8),
  baseRiskScore: z.number().int().min(0).max(100),
  finalRiskScore: z.number().int().min(0).max(100),
  riskTier: RiskTierSchema,
  autoBlocked: z.boolean(),
  autoBlockReasons: z.array(z.string()),
  unverifiedQuoteCount: z.number().int().min(0).max(8),
  overlapAlert: OverlapAlertSchema.nullable(),
  gates: GateSetSchema,
  status: IntakeStatusSchema,
  aiEngine: AiEngineUsedSchema,
  summaryNote: z.string().max(800).default(""),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type VendorIntakeRecord = z.infer<typeof VendorIntakeRecordSchema>;

export const SubmitIntakePayloadSchema = z.object({
  toolName: z.string().min(1).max(120),
  vendorName: z.string().min(1).max(120),
  vendorDomain: z.string().min(1).max(120),
  requestingTeam: z.string().min(1).max(80),
  requesterName: z.string().min(1).max(100),
  category: ToolCategorySchema,
  capabilityTags: z.array(z.string().min(1).max(40)).max(12),
  annualCostUsd: z.number().min(0).max(10_000_000),
  requestedSeats: z.number().int().min(1).max(50000),
  sensitivityTier: SensitivityTierSchema,
  usesAiModel: z.boolean(),
  documentName: z.string().min(1).max(180),
  documentText: z.string().min(10).max(25000),
  controls: z.array(ControlVerdictSchema).length(8),
  aiEngine: AiEngineUsedSchema,
  summaryNote: z.string().max(800).default(""),
});
export type SubmitIntakePayload = z.infer<typeof SubmitIntakePayloadSchema>;

export const AuditEventSchema = z.object({
  id: z.string().min(1).max(64),
  timestamp: z.string(),
  actor: z.enum(["autopilot", "infosec", "legal", "budget", "procurement"]),
  actorName: z.string().min(1).max(120),
  workflow: z.enum([
    "dpa_intake",
    "gate_decision",
    "catalog_update",
    "policy_update",
    "webhook_dispatch",
  ]),
  summary: z.string().min(1).max(500),
  minutesSaved: z.number().int().min(0).max(600),
});
export type AuditEvent = z.infer<typeof AuditEventSchema>;

export const OutboxMessageSchema = z.object({
  id: z.string().min(1).max(64),
  timestamp: z.string(),
  channel: z.enum(["slack", "email", "webhook"]),
  recipient: z.string().min(1).max(160),
  subject: z.string().min(1).max(220),
  bodyPreview: z.string().min(1).max(1200),
  payloadJson: z.record(z.string(), z.unknown()),
  deliveryStatus: z.enum([
    "queued_local",
    "dispatched",
    "failed",
    "blocked_ssrf",
  ]),
  workflow: z.string().min(1).max(80),
});
export type OutboxMessage = z.infer<typeof OutboxMessageSchema>;

export const WorkspaceMetricsSchema = z.object({
  reviewsProcessed: z.number().int().min(0),
  minutesSavedTotal: z.number().int().min(0),
  estimatedSavingsUsd: z.number().min(0),
});
export type WorkspaceMetrics = z.infer<typeof WorkspaceMetricsSchema>;

export const VendorIntakeAppStateSchema = z.object({
  version: z.number().int().min(1),
  catalog: z.array(ApprovedToolSchema),
  intakes: z.array(VendorIntakeRecordSchema),
  policy: GovernancePolicySchema,
  auditLog: z.array(AuditEventSchema),
  outbox: z.array(OutboxMessageSchema),
  metrics: WorkspaceMetricsSchema,
});
export type VendorIntakeAppState = z.infer<typeof VendorIntakeAppStateSchema>;

export const AiExtractedControlItemSchema = z.object({
  controlId: ControlIdSchema,
  status: ControlStatusSchema,
  quote: z.string().max(600).nullable(),
  rationale: z.string().min(1).max(500),
});

export const AiDpaAnalysisOutputSchema = z.object({
  summaryNote: z.string().min(1).max(600),
  controls: z.array(AiExtractedControlItemSchema).length(8),
});
export type AiDpaAnalysisOutput = z.infer<typeof AiDpaAnalysisOutputSchema>;
