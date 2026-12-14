import { analyzeDpaDeterministic } from "../ai/fallback";
import { DEFAULT_GOVERNANCE_POLICY } from "../domain/controls";
import { detectShadowAiOverlap } from "../domain/overlap";
import { verifyControlVerdicts } from "../domain/quote-verifier";
import { computeIntakeStatus, evaluateIntakeRisk } from "../domain/risk-engine";
import {
  ApprovedTool,
  AuditEvent,
  GateSet,
  OutboxMessage,
  VendorIntakeAppState,
  VendorIntakeRecord,
} from "../storage/types";

export interface SampleVendorPacket {
  id: string;
  label: string;
  toolName: string;
  vendorName: string;
  vendorDomain: string;
  requestingTeam: string;
  requesterName: string;
  category: VendorIntakeRecord["category"];
  capabilityTags: string[];
  annualCostUsd: number;
  requestedSeats: number;
  sensitivityTier: VendorIntakeRecord["sensitivityTier"];
  usesAiModel: boolean;
  documentName: string;
  documentText: string;
}

export const SAMPLE_VENDOR_PACKETS: SampleVendorPacket[] = [
  {
    id: "pkt-hireflow",
    label: "HireFlow AI (PII Recruiting + Training Risk)",
    toolName: "HireFlow AI Screener",
    vendorName: "HireFlow Labs Inc.",
    vendorDomain: "hireflow.ai",
    requestingTeam: "People Ops",
    requesterName: "Elena Vance",
    category: "ATS_RECRUITING",
    capabilityTags: ["ai-screening", "candidate-scoring", "interview-notes", "ats"],
    annualCostUsd: 28400,
    requestedSeats: 18,
    sensitivityTier: "PII_HR",
    usesAiModel: true,
    documentName: "HireFlow_Privacy_DPA_2026.txt",
    documentText: [
      "HIREFLOW LABS INC. DATA PROCESSING ADDENDUM AND AI PRIVACY NOTICE",
      "1. Scope & Model Improvement: HireFlow Labs may use customer data, candidate resumes, and interview transcripts to train and improve our foundation AI models with no opt-out on Standard or Growth plans.",
      "2. Data Hosting & Transfers: Customer workspaces are hosted exclusively in the United States (us-east-1) with US-only subprocessor hosting. Standard Contractual Clauses are available upon enterprise contract negotiation.",
      "3. Security Certifications: HireFlow Labs is currently targeting SOC 2 Type I completion in Q4 and does not currently hold SOC 2 Type II or ISO 27001 certification.",
      "4. Incident Response: HireFlow will notify customers without undue delay after confirming a personal data breach.",
      "5. Subprocessors: HireFlow publishes a subprocessor list and may update its subprocessors at any time without prior notice.",
      "6. Cryptography: Data is encrypted at rest (AES-256) and in transit (TLS 1.3).",
      "7. Retention: Customer data is deleted upon written request following termination.",
      "8. Authentication: SAML 2.0 is an enterprise add-on gated behind an annual platform upgrade.",
    ].join("\n\n"),
  },
  {
    id: "pkt-notepulse",
    label: "NotePulse AI (Meeting Notes Shadow-AI Overlap)",
    toolName: "NotePulse AI Recorder",
    vendorName: "NotePulse Software GmbH",
    vendorDomain: "notepulse.io",
    requestingTeam: "Product Marketing",
    requesterName: "Daniel Brooks",
    category: "AI_MEETING_NOTES",
    capabilityTags: ["meeting-transcription", "ai-summaries", "action-items", "call-recording"],
    annualCostUsd: 14400,
    requestedSeats: 24,
    sensitivityTier: "INTERNAL",
    usesAiModel: true,
    documentName: "NotePulse_EU_DPA.txt",
    documentText: [
      "NOTEPULSE SOFTWARE GMBH DATA PROCESSING AGREEMENT",
      "1. AI Training Restriction: NotePulse will not use customer prompts, transcripts, or outputs to train foundation AI models across all subscription plans.",
      "2. Residency: All customer workspaces and audio transcripts are hosted exclusively within the EU/EEA (Frankfurt, Germany) under the EU Data Boundary.",
      "3. Attestations: NotePulse maintains an active ISO/IEC 27001 certification and SOC 2 Type II report.",
      "4. Security Breach SLA: NotePulse will notify Customer within 48 hours of becoming aware of any security incident affecting personal data.",
      "5. Subprocessors: NotePulse provides at least 30 days advance written notice prior to adding any new subprocessor.",
      "6. Encryption: Data is encrypted at rest (AES-256) and in transit (TLS 1.3).",
      "7. Data Deletion: NotePulse will delete all customer data within 30 days of termination.",
      "8. Access Control: SAML 2.0 SSO is included in all business plans without additional charge.",
    ].join("\n\n"),
  },
  {
    id: "pkt-vaultquery",
    label: "VaultQuery BI (EEA Compliant Analytics)",
    toolName: "VaultQuery SQL Copilot",
    vendorName: "VaultQuery Systems B.V.",
    vendorDomain: "vaultquery.eu",
    requestingTeam: "Finance & FP&A",
    requesterName: "Marcus Lindqvist",
    category: "ANALYTICS",
    capabilityTags: ["bi-dashboards", "sql-copilot", "warehouse-metrics", "forecasting"],
    annualCostUsd: 19200,
    requestedSeats: 12,
    sensitivityTier: "RESTRICTED",
    usesAiModel: true,
    documentName: "VaultQuery_GDPR_DPA_v4.txt",
    documentText: [
      "VAULTQUERY SYSTEMS B.V. GDPR DATA PROCESSING ADDENDUM",
      "1. Zero Model Training: VaultQuery does not use customer data, SQL schemas, or prompts to train foundation models and operates under zero-data-retention inference.",
      "2. EU Data Residency: Customer data is processed and stored exclusively within the EU/EEA (Dublin and Frankfurt).",
      "3. Independent Audits: VaultQuery holds both SOC 2 Type II and ISO/IEC 27001 certifications audited annually.",
      "4. Breach Notification: VaultQuery guarantees written notification within 24 hours of confirming a personal data breach.",
      "5. Subprocessors: Customer receives 45 days advance written notice and objection rights before any subprocessor change.",
      "6. Encryption: All warehouse connectors use TLS 1.3 in transit and AES-256 encryption at rest.",
      "7. Deletion SLA: All customer data is purged within 30 days of contract expiration.",
      "8. Enterprise Identity: SAML 2.0 and OIDC single sign-on is included at no additional cost across all plans.",
    ].join("\n\n"),
  },
];

export const SEED_CATALOG: ApprovedTool[] = [
  {
    id: "cat-fellow-notes",
    toolName: "LoomNote Enterprise",
    vendorName: "LoomNote AG",
    vendorDomain: "loomnote.eu",
    category: "AI_MEETING_NOTES",
    capabilityTags: ["meeting-transcription", "ai-summaries", "action-items", "call-recording"],
    licensedSeats: 120,
    activeSeats: 82,
    annualCostUsd: 36000,
    ownerTeam: "IT & Workplace",
    approvedUntil: "2027-06-30",
    notes: "EU-hosted meeting intelligence with signed zero-LLM-training addendum and Okta SSO.",
  },
  {
    id: "cat-greenhouse-ats",
    toolName: "TalentCore ATS",
    vendorName: "TalentCore Systems",
    vendorDomain: "talentcore.io",
    category: "ATS_RECRUITING",
    capabilityTags: ["ats", "candidate-pipeline", "offer-letters", "interview-scorecards"],
    licensedSeats: 45,
    activeSeats: 41,
    annualCostUsd: 42000,
    ownerTeam: "People Ops",
    approvedUntil: "2027-03-31",
    notes: "Core corporate ATS; AI resume scoring module disabled by InfoSec policy.",
  },
  {
    id: "cat-codeguard-copilot",
    toolName: "CodePilot Enterprise",
    vendorName: "CodePilot Corp.",
    vendorDomain: "codepilot.dev",
    category: "CODING_COPILOT",
    capabilityTags: ["code-completion", "pr-review", "ide-assistant", "unit-tests"],
    licensedSeats: 90,
    activeSeats: 84,
    annualCostUsd: 38880,
    ownerTeam: "Platform Engineering",
    approvedUntil: "2027-09-15",
    notes: "Zero-retention enterprise inference endpoint approved for internal repositories.",
  },
  {
    id: "cat-metabase-bi",
    toolName: "NorthStar BI",
    vendorName: "NorthStar Analytics",
    vendorDomain: "northstardata.eu",
    category: "ANALYTICS",
    capabilityTags: ["bi-dashboards", "sql-queries", "executive-reporting"],
    licensedSeats: 60,
    activeSeats: 53,
    annualCostUsd: 27000,
    ownerTeam: "Data Engineering",
    approvedUntil: "2027-04-30",
    notes: "Read-only warehouse analytics hosted in Frankfurt.",
  },
];

function buildSeedIntake(params: {
  id: string;
  toolName: string;
  vendorName: string;
  vendorDomain: string;
  requestingTeam: string;
  requesterName: string;
  category: VendorIntakeRecord["category"];
  capabilityTags: string[];
  annualCostUsd: number;
  requestedSeats: number;
  sensitivityTier: VendorIntakeRecord["sensitivityTier"];
  usesAiModel: boolean;
  documentName: string;
  documentText: string;
  gates: GateSet;
  createdAt: string;
  updatedAt: string;
}): VendorIntakeRecord {
  const policy = DEFAULT_GOVERNANCE_POLICY;
  const rawAnalysis = analyzeDpaDeterministic(params.documentText);
  const { controls, unverifiedQuoteCount } = verifyControlVerdicts(
    params.documentText,
    rawAnalysis.controls,
    policy
  );
  const risk = evaluateIntakeRisk(controls, params.sensitivityTier, policy);
  const overlapAlert = detectShadowAiOverlap(
    {
      vendorDomain: params.vendorDomain,
      category: params.category,
      capabilityTags: params.capabilityTags,
      annualCostUsd: params.annualCostUsd,
      requestedSeats: params.requestedSeats,
    },
    SEED_CATALOG,
    policy.overlapThreshold
  );
  const status = computeIntakeStatus(params.gates, risk.autoBlocked);

  return {
    id: params.id,
    toolName: params.toolName,
    vendorName: params.vendorName,
    vendorDomain: params.vendorDomain,
    requestingTeam: params.requestingTeam,
    requesterName: params.requesterName,
    category: params.category,
    capabilityTags: params.capabilityTags,
    annualCostUsd: params.annualCostUsd,
    requestedSeats: params.requestedSeats,
    sensitivityTier: params.sensitivityTier,
    usesAiModel: params.usesAiModel,
    documentName: params.documentName,
    documentText: params.documentText,
    controls,
    baseRiskScore: risk.baseRiskScore,
    finalRiskScore: risk.finalRiskScore,
    riskTier: risk.riskTier,
    autoBlocked: risk.autoBlocked,
    autoBlockReasons: risk.autoBlockReasons,
    unverifiedQuoteCount,
    overlapAlert,
    gates: params.gates,
    status,
    aiEngine: "deterministic-fallback",
    summaryNote: rawAnalysis.summaryNote,
    createdAt: params.createdAt,
    updatedAt: params.updatedAt,
  };
}

export function createSeedState(): VendorIntakeAppState {
  const hireflow = buildSeedIntake({
    id: "intake-hireflow-ai",
    toolName: SAMPLE_VENDOR_PACKETS[0].toolName,
    vendorName: SAMPLE_VENDOR_PACKETS[0].vendorName,
    vendorDomain: SAMPLE_VENDOR_PACKETS[0].vendorDomain,
    requestingTeam: SAMPLE_VENDOR_PACKETS[0].requestingTeam,
    requesterName: SAMPLE_VENDOR_PACKETS[0].requesterName,
    category: SAMPLE_VENDOR_PACKETS[0].category,
    capabilityTags: SAMPLE_VENDOR_PACKETS[0].capabilityTags,
    annualCostUsd: SAMPLE_VENDOR_PACKETS[0].annualCostUsd,
    requestedSeats: SAMPLE_VENDOR_PACKETS[0].requestedSeats,
    sensitivityTier: SAMPLE_VENDOR_PACKETS[0].sensitivityTier,
    usesAiModel: true,
    documentName: SAMPLE_VENDOR_PACKETS[0].documentName,
    documentText: SAMPLE_VENDOR_PACKETS[0].documentText,
    gates: {
      infosec: {
        lane: "infosec",
        status: "PENDING",
        reviewerName: null,
        decidedAt: null,
        conditionalNote: "Blocked pending Zero-LLM-Training addendum and SOC 2 Type II report.",
      },
      legal: {
        lane: "legal",
        status: "PENDING",
        reviewerName: null,
        decidedAt: null,
        conditionalNote: null,
      },
      budget: {
        lane: "budget",
        status: "PENDING",
        reviewerName: null,
        decidedAt: null,
        conditionalNote: null,
      },
    },
    createdAt: "2026-12-10T09:15:00.000Z",
    updatedAt: "2026-12-10T09:15:00.000Z",
  });

  const notepulse = buildSeedIntake({
    id: "intake-notepulse-ai",
    toolName: SAMPLE_VENDOR_PACKETS[1].toolName,
    vendorName: SAMPLE_VENDOR_PACKETS[1].vendorName,
    vendorDomain: SAMPLE_VENDOR_PACKETS[1].vendorDomain,
    requestingTeam: SAMPLE_VENDOR_PACKETS[1].requestingTeam,
    requesterName: SAMPLE_VENDOR_PACKETS[1].requesterName,
    category: SAMPLE_VENDOR_PACKETS[1].category,
    capabilityTags: SAMPLE_VENDOR_PACKETS[1].capabilityTags,
    annualCostUsd: SAMPLE_VENDOR_PACKETS[1].annualCostUsd,
    requestedSeats: SAMPLE_VENDOR_PACKETS[1].requestedSeats,
    sensitivityTier: SAMPLE_VENDOR_PACKETS[1].sensitivityTier,
    usesAiModel: true,
    documentName: SAMPLE_VENDOR_PACKETS[1].documentName,
    documentText: SAMPLE_VENDOR_PACKETS[1].documentText,
    gates: {
      infosec: {
        lane: "infosec",
        status: "APPROVED",
        reviewerName: "Alex Mercer (InfoSec)",
        decidedAt: "2026-12-11T11:30:00.000Z",
        conditionalNote: "Security posture verified via ISO 27001 and Frankfurt EU residency.",
      },
      legal: {
        lane: "legal",
        status: "APPROVED",
        reviewerName: "Nadia Kouris (DPO)",
        decidedAt: "2026-12-11T14:20:00.000Z",
        conditionalNote: "DPA 48h breach SLA and 30d subprocessor notice meet corporate standard.",
      },
      budget: {
        lane: "budget",
        status: "PENDING",
        reviewerName: null,
        decidedAt: null,
        conditionalNote: null,
      },
    },
    createdAt: "2026-12-11T10:00:00.000Z",
    updatedAt: "2026-12-11T14:20:00.000Z",
  });

  const enrichmentDoc = [
    "SIGNALIQ DATA ENRICHMENT PRIVACY & DPA SUMMARY",
    "1. Model Training: SignalIQ may use de-identified usage telemetry to improve matching quality and offers opt-out upon written request.",
    "2. Hosting & Transfers: Processing runs across United States and EU clusters using Standard Contractual Clauses.",
    "3. Security Reports: SignalIQ holds an active SOC 2 Type II report.",
    "4. Incident Response: Notification within 72 hours of confirmed security breach.",
    "5. Subprocessors: SignalIQ maintains a public subprocessor register with 15 days notice prior to updates.",
    "6. Encryption: All data is encrypted at rest (AES-256) and in transit (TLS 1.2).",
    "7. Deletion: Data is deleted upon written request after contract end.",
    "8. SSO: SAML 2.0 SSO is available for business teams.",
  ].join("\n\n");

  const signaliq = buildSeedIntake({
    id: "intake-signaliq-crm",
    toolName: "SignalIQ Prospecting",
    vendorName: "SignalIQ Data Ltd.",
    vendorDomain: "signaliq.co",
    requestingTeam: "Revenue Ops",
    requesterName: "Claire Dubois",
    category: "CRM_ENRICHMENT",
    capabilityTags: ["lead-enrichment", "firmographics", "crm-sync"],
    annualCostUsd: 16800,
    requestedSeats: 15,
    sensitivityTier: "PII_HR",
    usesAiModel: true,
    documentName: "SignalIQ_DPA_Summary.txt",
    documentText: enrichmentDoc,
    gates: {
      infosec: {
        lane: "infosec",
        status: "APPROVED",
        reviewerName: "Alex Mercer (InfoSec)",
        decidedAt: "2026-12-12T10:10:00.000Z",
        conditionalNote: "Require written AI training opt-out confirmation prior to API key issuance.",
      },
      legal: {
        lane: "legal",
        status: "PENDING",
        reviewerName: null,
        decidedAt: null,
        conditionalNote: null,
      },
      budget: {
        lane: "budget",
        status: "APPROVED",
        reviewerName: "Hannah Cho (FP&A)",
        decidedAt: "2026-12-12T12:05:00.000Z",
        conditionalNote: "Approved within Q1 RevOps tooling budget.",
      },
    },
    createdAt: "2026-12-12T08:40:00.000Z",
    updatedAt: "2026-12-12T12:05:00.000Z",
  });

  const vaultquery = buildSeedIntake({
    id: "intake-vaultquery-bi",
    toolName: SAMPLE_VENDOR_PACKETS[2].toolName,
    vendorName: SAMPLE_VENDOR_PACKETS[2].vendorName,
    vendorDomain: SAMPLE_VENDOR_PACKETS[2].vendorDomain,
    requestingTeam: SAMPLE_VENDOR_PACKETS[2].requestingTeam,
    requesterName: SAMPLE_VENDOR_PACKETS[2].requesterName,
    category: SAMPLE_VENDOR_PACKETS[2].category,
    capabilityTags: SAMPLE_VENDOR_PACKETS[2].capabilityTags,
    annualCostUsd: SAMPLE_VENDOR_PACKETS[2].annualCostUsd,
    requestedSeats: SAMPLE_VENDOR_PACKETS[2].requestedSeats,
    sensitivityTier: SAMPLE_VENDOR_PACKETS[2].sensitivityTier,
    usesAiModel: true,
    documentName: SAMPLE_VENDOR_PACKETS[2].documentName,
    documentText: SAMPLE_VENDOR_PACKETS[2].documentText,
    gates: {
      infosec: {
        lane: "infosec",
        status: "APPROVED",
        reviewerName: "Alex Mercer (InfoSec)",
        decidedAt: "2026-12-13T09:15:00.000Z",
        conditionalNote: "Zero-retention inference and SOC 2 Type II verified.",
      },
      legal: {
        lane: "legal",
        status: "APPROVED",
        reviewerName: "Nadia Kouris (DPO)",
        decidedAt: "2026-12-13T11:45:00.000Z",
        conditionalNote: "EU residency and 24h breach SLA accepted.",
      },
      budget: {
        lane: "budget",
        status: "APPROVED",
        reviewerName: "Hannah Cho (FP&A)",
        decidedAt: "2026-12-13T15:00:00.000Z",
        conditionalNote: "Approved; distinct FP&A SQL modeling scope.",
      },
    },
    createdAt: "2026-12-13T08:00:00.000Z",
    updatedAt: "2026-12-13T15:00:00.000Z",
  });

  const intakes = [hireflow, notepulse, signaliq, vaultquery];

  const auditLog: AuditEvent[] = [
    {
      id: "aud-1",
      timestamp: "2026-12-13T15:00:00.000Z",
      actor: "budget",
      actorName: "Hannah Cho (FP&A)",
      workflow: "gate_decision",
      summary: "Approved Budget gate for VaultQuery SQL Copilot; Vendor Passport issued.",
      minutesSaved: 35,
    },
    {
      id: "aud-2",
      timestamp: "2026-12-12T10:10:00.000Z",
      actor: "infosec",
      actorName: "Alex Mercer (InfoSec)",
      workflow: "gate_decision",
      summary: "Conditionally approved InfoSec gate for SignalIQ Prospecting pending written training opt-out.",
      minutesSaved: 40,
    },
    {
      id: "aud-3",
      timestamp: "2026-12-11T10:00:00.000Z",
      actor: "autopilot",
      actorName: "Shadow-AI Detector",
      workflow: "dpa_intake",
      summary: "Flagged NotePulse AI Recorder overlap with LoomNote Enterprise (38 unused seats, $14,400 consolidation savings).",
      minutesSaved: 55,
    },
    {
      id: "aud-4",
      timestamp: "2026-12-10T09:15:00.000Z",
      actor: "autopilot",
      actorName: "8-Gate Compliance Verifier",
      workflow: "dpa_intake",
      summary: "Auto-blocked HireFlow AI Screener (PII/HR tier missing Zero-LLM-Training opt-out and SOC 2 Type II).",
      minutesSaved: 65,
    },
  ];

  const outbox: OutboxMessage[] = [
    {
      id: "out-1",
      timestamp: "2026-12-10T09:16:00.000Z",
      channel: "slack",
      recipient: "#sec-procurement",
      subject: "[AUTO-BLOCKED] HireFlow AI Screener (Risk 96/100)",
      bodyPreview:
        "HireFlow AI Screener requested by People Ops ($28,400/yr, PII/HR) triggered AUTO_BLOCKED_INFOSEC: missing zero-LLM-training guarantee and missing SOC 2 Type II.",
      payloadJson: {
        intakeId: "intake-hireflow-ai",
        status: "AUTO_BLOCKED_INFOSEC",
        finalRiskScore: 96,
      },
      deliveryStatus: "queued_local",
      workflow: "dpa_intake",
    },
    {
      id: "out-2",
      timestamp: "2026-12-11T10:02:00.000Z",
      channel: "email",
      recipient: "daniel.brooks@company.internal",
      subject: "Shadow-AI Overlap Alert: NotePulse AI Recorder vs. LoomNote Enterprise",
      bodyPreview:
        "LoomNote Enterprise already covers AI meeting transcription with 38 unused licensed seats. Consolidating avoids $14,400 in redundant annual spend.",
      payloadJson: {
        intakeId: "intake-notepulse-ai",
        matchedTool: "LoomNote Enterprise",
        estimatedAnnualSavingsUsd: 14400,
      },
      deliveryStatus: "queued_local",
      workflow: "dpa_intake",
    },
  ];

  const estimatedSavingsUsd = intakes.reduce(
    (sum, item) =>
      item.status === "APPROVED"
        ? sum
        : sum + (item.overlapAlert?.estimatedAnnualSavingsUsd ?? 0),
    0
  );

  return {
    version: 1,
    catalog: SEED_CATALOG,
    intakes,
    policy: DEFAULT_GOVERNANCE_POLICY,
    auditLog,
    outbox,
    metrics: {
      reviewsProcessed: intakes.length,
      minutesSavedTotal: 195,
      estimatedSavingsUsd,
    },
  };
}
