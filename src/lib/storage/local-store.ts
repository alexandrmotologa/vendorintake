import { createSeedState } from "../data/seed";
import { formatStatusLabel } from "../domain/labels";
import { detectShadowAiOverlap } from "../domain/overlap";
import { verifyControlVerdicts } from "../domain/quote-verifier";
import {
  computeIntakeStatus,
  createInitialGateSet,
  evaluateIntakeRisk,
} from "../domain/risk-engine";
import {
  ApprovedTool,
  AuditEvent,
  GateLane,
  GateStatus,
  GovernancePolicy,
  OutboxMessage,
  SubmitIntakePayload,
  VendorIntakeAppState,
  VendorIntakeAppStateSchema,
  VendorIntakeRecord,
} from "./types";

const STATE_STORAGE_KEY = "vendorintake:workspace-state:v1";
const WORKSPACE_ID_KEY = "vendorintake:workspace-id:v1";

export function sanitizeWorkspaceId(raw?: string | null): string {
  const clean = (raw ?? "default")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 32);
  return clean || "default";
}

export function getStoredWorkspaceId(): string {
  if (typeof window === "undefined") return "default";
  try {
    return sanitizeWorkspaceId(window.localStorage.getItem(WORKSPACE_ID_KEY));
  } catch {
    return "default";
  }
}

export function setStoredWorkspaceId(id: string): string {
  const clean = sanitizeWorkspaceId(id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(WORKSPACE_ID_KEY, clean);
    } catch {
      // Ignore storage quota errors
    }
  }
  return clean;
}

export function loadLocalState(): VendorIntakeAppState {
  if (typeof window === "undefined") return createSeedState();
  try {
    const raw = window.localStorage.getItem(STATE_STORAGE_KEY);
    if (!raw) {
      const seeded = createSeedState();
      window.localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = VendorIntakeAppStateSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) {
      const seeded = createSeedState();
      window.localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    return parsed.data;
  } catch {
    return createSeedState();
  }
}

export function saveLocalState(state: VendorIntakeAppState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetLocalState(): VendorIntakeAppState {
  const seeded = createSeedState();
  saveLocalState(seeded);
  return seeded;
}

function createRecordId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

function recomputeWorkspaceMetrics(
  intakes: VendorIntakeRecord[],
  auditLog: AuditEvent[]
): VendorIntakeAppState["metrics"] {
  const minutesSavedTotal = auditLog.reduce(
    (sum, item) => sum + item.minutesSaved,
    0
  );
  const estimatedSavingsUsd = intakes.reduce(
    (sum, item) =>
      item.status === "APPROVED"
        ? sum
        : sum + (item.overlapAlert?.estimatedAnnualSavingsUsd ?? 0),
    0
  );
  return {
    reviewsProcessed: intakes.length,
    minutesSavedTotal,
    estimatedSavingsUsd,
  };
}

export function applySubmitIntake(
  state: VendorIntakeAppState,
  payload: SubmitIntakePayload
): { nextState: VendorIntakeAppState; createdIntake: VendorIntakeRecord } {
  const now = new Date().toISOString();
  const id = createRecordId("intake");

  const { controls, unverifiedQuoteCount } = verifyControlVerdicts(
    payload.documentText,
    payload.controls.map((c) => ({
      controlId: c.controlId,
      status: c.rawStatus ?? c.status,
      quote: c.quote,
      rationale: c.rationale,
    })),
    state.policy
  );

  const risk = evaluateIntakeRisk(
    controls,
    payload.sensitivityTier,
    state.policy
  );

  const overlapAlert = detectShadowAiOverlap(
    {
      vendorDomain: payload.vendorDomain,
      category: payload.category,
      capabilityTags: payload.capabilityTags,
      annualCostUsd: payload.annualCostUsd,
      requestedSeats: payload.requestedSeats,
    },
    state.catalog,
    state.policy.overlapThreshold
  );

  const gates = createInitialGateSet();
  if (risk.autoBlocked) {
    gates.infosec.conditionalNote = risk.autoBlockReasons.join(" ");
  }
  const status = computeIntakeStatus(gates, risk.autoBlocked);

  const createdIntake: VendorIntakeRecord = {
    id,
    toolName: payload.toolName.trim(),
    vendorName: payload.vendorName.trim(),
    vendorDomain: payload.vendorDomain.trim(),
    requestingTeam: payload.requestingTeam.trim(),
    requesterName: payload.requesterName.trim(),
    category: payload.category,
    capabilityTags: payload.capabilityTags,
    annualCostUsd: payload.annualCostUsd,
    requestedSeats: payload.requestedSeats,
    sensitivityTier: payload.sensitivityTier,
    usesAiModel: payload.usesAiModel,
    documentName: payload.documentName,
    documentText: payload.documentText.slice(0, 25000),
    controls,
    baseRiskScore: risk.baseRiskScore,
    finalRiskScore: risk.finalRiskScore,
    riskTier: risk.riskTier,
    autoBlocked: risk.autoBlocked,
    autoBlockReasons: risk.autoBlockReasons,
    unverifiedQuoteCount,
    overlapAlert,
    gates,
    status,
    aiEngine: payload.aiEngine,
    summaryNote: payload.summaryNote,
    createdAt: now,
    updatedAt: now,
  };

  const newOutbox: OutboxMessage[] = [];
  if (risk.autoBlocked || risk.finalRiskScore >= state.policy.highRiskThreshold) {
    newOutbox.push({
      id: createRecordId("out-sec"),
      timestamp: now,
      channel: "slack",
      recipient: "#sec-procurement",
      subject: `[${risk.autoBlocked ? "AUTO-BLOCKED" : "HIGH RISK"}] ${createdIntake.toolName} (Risk ${createdIntake.finalRiskScore}/100)`,
      bodyPreview: `${createdIntake.toolName} from ${createdIntake.vendorName} (${createdIntake.requestingTeam}, $${createdIntake.annualCostUsd.toLocaleString("en-US")}/yr) scored ${createdIntake.finalRiskScore}/100. ${risk.autoBlocked ? risk.autoBlockReasons.join(" ") : "Awaiting parallel InfoSec, Legal, and Budget sign-off."}`,
      payloadJson: {
        intakeId: createdIntake.id,
        status: createdIntake.status,
        finalRiskScore: createdIntake.finalRiskScore,
        autoBlocked: createdIntake.autoBlocked,
      },
      deliveryStatus: "queued_local",
      workflow: "dpa_intake",
    });
  }

  if (overlapAlert) {
    newOutbox.push({
      id: createRecordId("out-ovl"),
      timestamp: now,
      channel: "email",
      recipient: `${createdIntake.requesterName.toLowerCase().replace(/[^a-z0-9]+/g, ".")}@company.internal`,
      subject: `Shadow-AI Overlap Alert: ${createdIntake.toolName} vs. ${overlapAlert.matchedToolName}`,
      bodyPreview: overlapAlert.reason,
      payloadJson: {
        intakeId: createdIntake.id,
        matchedToolId: overlapAlert.matchedToolId,
        estimatedAnnualSavingsUsd: overlapAlert.estimatedAnnualSavingsUsd,
      },
      deliveryStatus: "queued_local",
      workflow: "dpa_intake",
    });
  }

  const auditEvent: AuditEvent = {
    id: createRecordId("aud"),
    timestamp: now,
    actor: "autopilot",
    actorName: "8-Gate Compliance Verifier",
    workflow: "dpa_intake",
    summary: `Analyzed ${createdIntake.toolName} (${createdIntake.documentName}): Risk ${createdIntake.finalRiskScore}/100 (${formatStatusLabel(createdIntake.status)})${overlapAlert ? `, Overlap with ${overlapAlert.matchedToolName}` : ""}.`,
    minutesSaved: 45,
  };

  const nextIntakes = [createdIntake, ...state.intakes];
  const nextAudit = [auditEvent, ...state.auditLog].slice(0, 80);
  const nextOutbox = [...newOutbox, ...state.outbox].slice(0, 50);

  return {
    createdIntake,
    nextState: {
      ...state,
      intakes: nextIntakes,
      auditLog: nextAudit,
      outbox: nextOutbox,
      metrics: recomputeWorkspaceMetrics(nextIntakes, nextAudit),
    },
  };
}

export function applyDecideGate(
  state: VendorIntakeAppState,
  params: {
    intakeId: string;
    lane: GateLane;
    decision: Exclude<GateStatus, "PENDING">;
    reviewerName: string;
    conditionalNote?: string;
  }
): { nextState: VendorIntakeAppState; updatedIntake: VendorIntakeRecord } {
  const existing = state.intakes.find((i) => i.id === params.intakeId);
  if (!existing) {
    throw new Error("Vendor intake record not found.");
  }

  const trimmedNote = params.conditionalNote?.trim() ?? "";
  if (
    existing.autoBlocked &&
    params.lane === "infosec" &&
    params.decision === "APPROVED" &&
    trimmedNote.length < 8
  ) {
    throw new Error(
      "Auto-blocked InfoSec intakes require a written remediation or exception note (minimum 8 characters)."
    );
  }

  if (params.decision === "REJECTED" && trimmedNote.length < 4) {
    throw new Error(
      "Rejecting a vendor gate requires a brief rationale note."
    );
  }

  const now = new Date().toISOString();
  const nextGates = {
    ...existing.gates,
    [params.lane]: {
      lane: params.lane,
      status: params.decision,
      reviewerName: params.reviewerName.trim() || `${params.lane.toUpperCase()} Reviewer`,
      decidedAt: now,
      conditionalNote: trimmedNote || null,
    },
  };

  const nextStatus = computeIntakeStatus(nextGates, existing.autoBlocked);
  const updatedIntake: VendorIntakeRecord = {
    ...existing,
    gates: nextGates,
    status: nextStatus,
    updatedAt: now,
  };

  const laneLabel =
    params.lane === "infosec"
      ? "InfoSec Gate"
      : params.lane === "legal"
        ? "Legal DPA Gate"
        : "Budget Gate";

  const auditEvent: AuditEvent = {
    id: createRecordId("aud"),
    timestamp: now,
    actor: params.lane,
    actorName: nextGates[params.lane].reviewerName ?? laneLabel,
    workflow: "gate_decision",
    summary: `Recorded ${params.decision} on ${laneLabel} for ${existing.toolName}. Overall status: ${formatStatusLabel(nextStatus)}.`,
    minutesSaved: 20,
  };

  const extraOutbox: OutboxMessage[] = [];
  if (nextStatus === "APPROVED" || nextStatus === "REJECTED") {
    extraOutbox.push({
      id: createRecordId("out-gate"),
      timestamp: now,
      channel: "slack",
      recipient: "#sec-procurement",
      subject: `[${nextStatus}] ${existing.toolName} finalized`,
      bodyPreview: `${existing.toolName} (${existing.vendorName}) reached ${formatStatusLabel(nextStatus)} after ${laneLabel} decision by ${nextGates[params.lane].reviewerName}.`,
      payloadJson: {
        intakeId: existing.id,
        status: nextStatus,
        lane: params.lane,
        decision: params.decision,
      },
      deliveryStatus: "queued_local",
      workflow: "gate_decision",
    });
  }

  const nextIntakes = state.intakes.map((item) =>
    item.id === existing.id ? updatedIntake : item
  );
  const nextAudit = [auditEvent, ...state.auditLog].slice(0, 80);
  const nextOutbox = [...extraOutbox, ...state.outbox].slice(0, 50);

  return {
    updatedIntake,
    nextState: {
      ...state,
      intakes: nextIntakes,
      auditLog: nextAudit,
      outbox: nextOutbox,
      metrics: recomputeWorkspaceMetrics(nextIntakes, nextAudit),
    },
  };
}

export function applyAddCatalogTool(
  state: VendorIntakeAppState,
  toolInput: Omit<ApprovedTool, "id">
): VendorIntakeAppState {
  if (toolInput.activeSeats > toolInput.licensedSeats) {
    throw new Error("Active seats cannot exceed licensed seats.");
  }
  const now = new Date().toISOString();
  const newTool: ApprovedTool = {
    ...toolInput,
    id: createRecordId("cat"),
  };
  const nextCatalog = [newTool, ...state.catalog];

  const nextIntakes = state.intakes.map((intake) => ({
    ...intake,
    overlapAlert: detectShadowAiOverlap(
      {
        vendorDomain: intake.vendorDomain,
        category: intake.category,
        capabilityTags: intake.capabilityTags,
        annualCostUsd: intake.annualCostUsd,
        requestedSeats: intake.requestedSeats,
      },
      nextCatalog,
      state.policy.overlapThreshold
    ),
  }));

  const auditEvent: AuditEvent = {
    id: createRecordId("aud"),
    timestamp: now,
    actor: "procurement",
    actorName: "Catalog Administrator",
    workflow: "catalog_update",
    summary: `Added approved tool ${newTool.toolName} (${newTool.licensedSeats} seats) to corporate SaaS registry.`,
    minutesSaved: 15,
  };

  const nextAudit = [auditEvent, ...state.auditLog].slice(0, 80);

  return {
    ...state,
    catalog: nextCatalog,
    intakes: nextIntakes,
    auditLog: nextAudit,
    metrics: recomputeWorkspaceMetrics(nextIntakes, nextAudit),
  };
}

export function applyRemoveCatalogTool(
  state: VendorIntakeAppState,
  toolId: string
): VendorIntakeAppState {
  const target = state.catalog.find((t) => t.id === toolId);
  if (!target) return state;

  const now = new Date().toISOString();
  const nextCatalog = state.catalog.filter((t) => t.id !== toolId);
  const nextIntakes = state.intakes.map((intake) => ({
    ...intake,
    overlapAlert: detectShadowAiOverlap(
      {
        vendorDomain: intake.vendorDomain,
        category: intake.category,
        capabilityTags: intake.capabilityTags,
        annualCostUsd: intake.annualCostUsd,
        requestedSeats: intake.requestedSeats,
      },
      nextCatalog,
      state.policy.overlapThreshold
    ),
  }));

  const auditEvent: AuditEvent = {
    id: createRecordId("aud"),
    timestamp: now,
    actor: "procurement",
    actorName: "Catalog Administrator",
    workflow: "catalog_update",
    summary: `Removed ${target.toolName} from approved corporate SaaS catalog.`,
    minutesSaved: 5,
  };

  const nextAudit = [auditEvent, ...state.auditLog].slice(0, 80);

  return {
    ...state,
    catalog: nextCatalog,
    intakes: nextIntakes,
    auditLog: nextAudit,
    metrics: recomputeWorkspaceMetrics(nextIntakes, nextAudit),
  };
}

export function applyUpdatePolicy(
  state: VendorIntakeAppState,
  policy: GovernancePolicy
): VendorIntakeAppState {
  const totalWeight = Object.values(policy.controlWeights).reduce(
    (sum, w) => sum + w,
    0
  );
  if (totalWeight <= 0) {
    throw new Error("Total control weight must be greater than zero.");
  }

  const now = new Date().toISOString();
  const nextIntakes = state.intakes.map((intake) => {
    const updatedControls = intake.controls.map((c) => ({
      ...c,
      weight: policy.controlWeights[c.controlId] ?? c.weight,
    }));
    const risk = evaluateIntakeRisk(
      updatedControls,
      intake.sensitivityTier,
      policy
    );
    const overlapAlert = detectShadowAiOverlap(
      {
        vendorDomain: intake.vendorDomain,
        category: intake.category,
        capabilityTags: intake.capabilityTags,
        annualCostUsd: intake.annualCostUsd,
        requestedSeats: intake.requestedSeats,
      },
      state.catalog,
      policy.overlapThreshold
    );
    return {
      ...intake,
      controls: updatedControls,
      baseRiskScore: risk.baseRiskScore,
      finalRiskScore: risk.finalRiskScore,
      riskTier: risk.riskTier,
      autoBlocked: risk.autoBlocked,
      autoBlockReasons: risk.autoBlockReasons,
      overlapAlert,
      status: computeIntakeStatus(intake.gates, risk.autoBlocked),
    };
  });

  const auditEvent: AuditEvent = {
    id: createRecordId("aud"),
    timestamp: now,
    actor: "infosec",
    actorName: "Governance Policy Admin",
    workflow: "policy_update",
    summary: `Updated control weights, overlap threshold (${Math.round(policy.overlapThreshold * 100)}%), and risk thresholds across ${nextIntakes.length} intakes.`,
    minutesSaved: 15,
  };

  const nextAudit = [auditEvent, ...state.auditLog].slice(0, 80);

  return {
    ...state,
    policy,
    intakes: nextIntakes,
    auditLog: nextAudit,
    metrics: recomputeWorkspaceMetrics(nextIntakes, nextAudit),
  };
}

export function applyUpdateOutboxStatus(
  state: VendorIntakeAppState,
  outboxId: string,
  deliveryStatus: OutboxMessage["deliveryStatus"]
): VendorIntakeAppState {
  const now = new Date().toISOString();
  const nextOutbox = state.outbox.map((msg) =>
    msg.id === outboxId ? { ...msg, deliveryStatus } : msg
  );

  const auditEvent: AuditEvent = {
    id: createRecordId("aud"),
    timestamp: now,
    actor: "procurement",
    actorName: "Outbox Dispatcher",
    workflow: "webhook_dispatch",
    summary: `Updated outbox dispatch ${outboxId} status to ${deliveryStatus}.`,
    minutesSaved: 5,
  };

  const nextAudit = [auditEvent, ...state.auditLog].slice(0, 80);

  return {
    ...state,
    outbox: nextOutbox,
    auditLog: nextAudit,
    metrics: recomputeWorkspaceMetrics(state.intakes, nextAudit),
  };
}
