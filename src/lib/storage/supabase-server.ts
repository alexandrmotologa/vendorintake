import { createSeedState } from "../data/seed";
import {
  applyAddCatalogTool,
  applyDecideGate,
  applyRemoveCatalogTool,
  applySubmitIntake,
  applyUpdateOutboxStatus,
  applyUpdatePolicy,
  sanitizeWorkspaceId,
} from "./local-store";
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

export { sanitizeWorkspaceId };

export interface SupabaseServerConfig {
  url: string;
  apiKey: string;
  serverSecret: string;
}

export function getSupabaseConfig(): SupabaseServerConfig | null {
  const url = process.env.SUPABASE_URL?.trim();
  const apiKey = process.env.SUPABASE_API_KEY?.trim();
  const serverSecret = process.env.VENDORINTAKE_SERVER_DB_SECRET?.trim();
  if (!url || !apiKey || !serverSecret) return null;
  return { url: url.replace(/\/$/, ""), apiKey, serverSecret };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

export async function sbFetch<T = unknown>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    throw new Error("Supabase server configuration is not available.");
  }

  const headers = new Headers(init.headers);
  headers.set("apikey", cfg.apiKey);
  headers.set("Authorization", `Bearer ${cfg.apiKey}`);
  headers.set("x-vendorintake-server-secret", cfg.serverSecret);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${cfg.url}/rest/v1/${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Supabase REST ${res.status}: ${errText.slice(0, 200)}`);
  }

  if (res.status === 204) return undefined as T;
  const text = await res.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

interface WorkspaceRow {
  id: string;
  version: number;
  policy: GovernancePolicy;
  metrics: VendorIntakeAppState["metrics"];
}

interface CatalogRow {
  workspace_id: string;
  id: string;
  tool_name: string;
  vendor_name: string;
  vendor_domain: string;
  category: ApprovedTool["category"];
  capability_tags: string[];
  licensed_seats: number;
  active_seats: number;
  annual_cost_usd: number | string;
  owner_team: string;
  approved_until: string;
  notes: string;
  sort_order: number;
}

interface IntakeRow {
  workspace_id: string;
  id: string;
  tool_name: string;
  vendor_name: string;
  vendor_domain: string;
  requesting_team: string;
  requester_name: string;
  category: VendorIntakeRecord["category"];
  capability_tags: string[];
  annual_cost_usd: number | string;
  requested_seats: number;
  sensitivity_tier: VendorIntakeRecord["sensitivityTier"];
  uses_ai_model: boolean;
  document_name: string;
  document_text: string;
  controls: VendorIntakeRecord["controls"];
  base_risk_score: number;
  final_risk_score: number;
  risk_tier: VendorIntakeRecord["riskTier"];
  auto_blocked: boolean;
  auto_block_reasons: string[];
  unverified_quote_count: number;
  overlap_alert: VendorIntakeRecord["overlapAlert"];
  gates: VendorIntakeRecord["gates"];
  status: VendorIntakeRecord["status"];
  ai_engine: VendorIntakeRecord["aiEngine"];
  summary_note: string;
  created_at: string;
  updated_at: string;
}

interface AuditRow {
  workspace_id: string;
  id: string;
  timestamp: string;
  actor: AuditEvent["actor"];
  actor_name: string;
  workflow: AuditEvent["workflow"];
  summary: string;
  minutes_saved: number;
}

interface OutboxRow {
  workspace_id: string;
  id: string;
  timestamp: string;
  channel: OutboxMessage["channel"];
  recipient: string;
  subject: string;
  body_preview: string;
  payload_json: Record<string, unknown>;
  delivery_status: OutboxMessage["deliveryStatus"];
  workflow: string;
}

function toCatalogRow(
  workspaceId: string,
  tool: ApprovedTool,
  sortOrder: number
): CatalogRow {
  return {
    workspace_id: workspaceId,
    id: tool.id,
    tool_name: tool.toolName,
    vendor_name: tool.vendorName,
    vendor_domain: tool.vendorDomain,
    category: tool.category,
    capability_tags: tool.capabilityTags,
    licensed_seats: tool.licensedSeats,
    active_seats: tool.activeSeats,
    annual_cost_usd: tool.annualCostUsd,
    owner_team: tool.ownerTeam,
    approved_until: tool.approvedUntil,
    notes: tool.notes,
    sort_order: sortOrder,
  };
}

function fromCatalogRow(row: CatalogRow): ApprovedTool {
  return {
    id: row.id,
    toolName: row.tool_name,
    vendorName: row.vendor_name,
    vendorDomain: row.vendor_domain,
    category: row.category,
    capabilityTags: row.capability_tags ?? [],
    licensedSeats: Number(row.licensed_seats),
    activeSeats: Number(row.active_seats),
    annualCostUsd: Number(row.annual_cost_usd),
    ownerTeam: row.owner_team,
    approvedUntil: row.approved_until,
    notes: row.notes ?? "",
  };
}

function toIntakeRow(
  workspaceId: string,
  intake: VendorIntakeRecord
): IntakeRow {
  return {
    workspace_id: workspaceId,
    id: intake.id,
    tool_name: intake.toolName,
    vendor_name: intake.vendorName,
    vendor_domain: intake.vendorDomain,
    requesting_team: intake.requestingTeam,
    requester_name: intake.requesterName,
    category: intake.category,
    capability_tags: intake.capabilityTags,
    annual_cost_usd: intake.annualCostUsd,
    requested_seats: intake.requestedSeats,
    sensitivity_tier: intake.sensitivityTier,
    uses_ai_model: intake.usesAiModel,
    document_name: intake.documentName,
    document_text: intake.documentText,
    controls: intake.controls,
    base_risk_score: intake.baseRiskScore,
    final_risk_score: intake.finalRiskScore,
    risk_tier: intake.riskTier,
    auto_blocked: intake.autoBlocked,
    auto_block_reasons: intake.autoBlockReasons,
    unverified_quote_count: intake.unverifiedQuoteCount,
    overlap_alert: intake.overlapAlert,
    gates: intake.gates,
    status: intake.status,
    ai_engine: intake.aiEngine,
    summary_note: intake.summaryNote,
    created_at: intake.createdAt,
    updated_at: intake.updatedAt,
  };
}

function fromIntakeRow(row: IntakeRow): VendorIntakeRecord {
  return {
    id: row.id,
    toolName: row.tool_name,
    vendorName: row.vendor_name,
    vendorDomain: row.vendor_domain,
    requestingTeam: row.requesting_team,
    requesterName: row.requester_name,
    category: row.category,
    capabilityTags: row.capability_tags ?? [],
    annualCostUsd: Number(row.annual_cost_usd),
    requestedSeats: Number(row.requested_seats),
    sensitivityTier: row.sensitivity_tier,
    usesAiModel: Boolean(row.uses_ai_model),
    documentName: row.document_name,
    documentText: row.document_text,
    controls: row.controls,
    baseRiskScore: Number(row.base_risk_score),
    finalRiskScore: Number(row.final_risk_score),
    riskTier: row.risk_tier,
    autoBlocked: Boolean(row.auto_blocked),
    autoBlockReasons: row.auto_block_reasons ?? [],
    unverifiedQuoteCount: Number(row.unverified_quote_count ?? 0),
    overlapAlert: row.overlap_alert ?? null,
    gates: row.gates,
    status: row.status,
    aiEngine: row.ai_engine,
    summaryNote: row.summary_note ?? "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toAuditRow(workspaceId: string, ev: AuditEvent): AuditRow {
  return {
    workspace_id: workspaceId,
    id: ev.id,
    timestamp: ev.timestamp,
    actor: ev.actor,
    actor_name: ev.actorName,
    workflow: ev.workflow,
    summary: ev.summary,
    minutes_saved: ev.minutesSaved,
  };
}

function fromAuditRow(row: AuditRow): AuditEvent {
  return {
    id: row.id,
    timestamp: row.timestamp,
    actor: row.actor,
    actorName: row.actor_name,
    workflow: row.workflow,
    summary: row.summary,
    minutesSaved: Number(row.minutes_saved ?? 0),
  };
}

function toOutboxRow(workspaceId: string, msg: OutboxMessage): OutboxRow {
  return {
    workspace_id: workspaceId,
    id: msg.id,
    timestamp: msg.timestamp,
    channel: msg.channel,
    recipient: msg.recipient,
    subject: msg.subject,
    body_preview: msg.bodyPreview,
    payload_json: msg.payloadJson,
    delivery_status: msg.deliveryStatus,
    workflow: msg.workflow,
  };
}

function fromOutboxRow(row: OutboxRow): OutboxMessage {
  return {
    id: row.id,
    timestamp: row.timestamp,
    channel: row.channel,
    recipient: row.recipient,
    subject: row.subject,
    bodyPreview: row.body_preview,
    payloadJson: row.payload_json ?? {},
    deliveryStatus: row.delivery_status,
    workflow: row.workflow,
  };
}

async function replaceWorkspaceData(
  workspaceId: string,
  state: VendorIntakeAppState
): Promise<void> {
  await sbFetch("vendorintake_workspaces?on_conflict=id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates" },
    body: JSON.stringify({
      id: workspaceId,
      version: state.version,
      policy: state.policy,
      metrics: state.metrics,
      updated_at: new Date().toISOString(),
    }),
  });

  await Promise.all([
    sbFetch(`vendorintake_catalog?workspace_id=eq.${encodeURIComponent(workspaceId)}`, {
      method: "DELETE",
    }),
    sbFetch(`vendorintake_intakes?workspace_id=eq.${encodeURIComponent(workspaceId)}`, {
      method: "DELETE",
    }),
    sbFetch(`vendorintake_audit_log?workspace_id=eq.${encodeURIComponent(workspaceId)}`, {
      method: "DELETE",
    }),
    sbFetch(`vendorintake_outbox?workspace_id=eq.${encodeURIComponent(workspaceId)}`, {
      method: "DELETE",
    }),
  ]);

  if (state.catalog.length > 0) {
    await sbFetch("vendorintake_catalog", {
      method: "POST",
      body: JSON.stringify(
        state.catalog.map((t, idx) => toCatalogRow(workspaceId, t, idx))
      ),
    });
  }

  if (state.intakes.length > 0) {
    await sbFetch("vendorintake_intakes", {
      method: "POST",
      body: JSON.stringify(
        state.intakes.map((i) => toIntakeRow(workspaceId, i))
      ),
    });
  }

  if (state.auditLog.length > 0) {
    await sbFetch("vendorintake_audit_log", {
      method: "POST",
      body: JSON.stringify(
        state.auditLog.map((a) => toAuditRow(workspaceId, a))
      ),
    });
  }

  if (state.outbox.length > 0) {
    await sbFetch("vendorintake_outbox", {
      method: "POST",
      body: JSON.stringify(
        state.outbox.map((m) => toOutboxRow(workspaceId, m))
      ),
    });
  }
}

export async function loadWorkspaceFromSupabase(
  rawWorkspaceId?: string | null
): Promise<VendorIntakeAppState> {
  const workspaceId = sanitizeWorkspaceId(rawWorkspaceId);
  const wsRows = await sbFetch<WorkspaceRow[]>(
    `vendorintake_workspaces?id=eq.${encodeURIComponent(workspaceId)}&select=*`
  );

  if (!wsRows || wsRows.length === 0) {
    const seeded = createSeedState();
    await replaceWorkspaceData(workspaceId, seeded);
    return seeded;
  }

  const ws = wsRows[0];
  const [catalogRows, intakeRows, auditRows, outboxRows] = await Promise.all([
    sbFetch<CatalogRow[]>(
      `vendorintake_catalog?workspace_id=eq.${encodeURIComponent(workspaceId)}&order=sort_order.asc`
    ),
    sbFetch<IntakeRow[]>(
      `vendorintake_intakes?workspace_id=eq.${encodeURIComponent(workspaceId)}&order=created_at.desc`
    ),
    sbFetch<AuditRow[]>(
      `vendorintake_audit_log?workspace_id=eq.${encodeURIComponent(workspaceId)}&order=timestamp.desc&limit=80`
    ),
    sbFetch<OutboxRow[]>(
      `vendorintake_outbox?workspace_id=eq.${encodeURIComponent(workspaceId)}&order=timestamp.desc&limit=50`
    ),
  ]);

  const assembled: VendorIntakeAppState = {
    version: ws.version,
    catalog: catalogRows.map(fromCatalogRow),
    intakes: intakeRows.map(fromIntakeRow),
    policy: ws.policy,
    auditLog: auditRows.map(fromAuditRow),
    outbox: outboxRows.map(fromOutboxRow),
    metrics: ws.metrics,
  };

  const validated = VendorIntakeAppStateSchema.safeParse(assembled);
  if (!validated.success) {
    const seeded = createSeedState();
    await replaceWorkspaceData(workspaceId, seeded);
    return seeded;
  }

  return validated.data;
}

export async function mutateWorkspaceInSupabase(
  rawWorkspaceId: string | undefined,
  action:
    | { type: "submit_intake"; payload: SubmitIntakePayload }
    | {
        type: "decide_gate";
        intakeId: string;
        lane: GateLane;
        decision: Exclude<GateStatus, "PENDING">;
        reviewerName: string;
        conditionalNote?: string;
      }
    | { type: "add_catalog_tool"; tool: Omit<ApprovedTool, "id"> }
    | { type: "remove_catalog_tool"; toolId: string }
    | { type: "update_policy"; policy: GovernancePolicy }
    | {
        type: "update_outbox_status";
        outboxId: string;
        deliveryStatus: OutboxMessage["deliveryStatus"];
      }
    | { type: "reset_workspace" }
): Promise<{
  state: VendorIntakeAppState;
  createdIntake?: VendorIntakeRecord;
  updatedIntake?: VendorIntakeRecord;
}> {
  const workspaceId = sanitizeWorkspaceId(rawWorkspaceId);

  if (action.type === "reset_workspace") {
    const seeded = createSeedState();
    await replaceWorkspaceData(workspaceId, seeded);
    return { state: seeded };
  }

  const current = await loadWorkspaceFromSupabase(workspaceId);

  if (action.type === "submit_intake") {
    const { nextState, createdIntake } = applySubmitIntake(
      current,
      action.payload
    );
    await replaceWorkspaceData(workspaceId, nextState);
    return { state: nextState, createdIntake };
  }

  if (action.type === "decide_gate") {
    const { nextState, updatedIntake } = applyDecideGate(current, {
      intakeId: action.intakeId,
      lane: action.lane,
      decision: action.decision,
      reviewerName: action.reviewerName,
      conditionalNote: action.conditionalNote,
    });
    await replaceWorkspaceData(workspaceId, nextState);
    return { state: nextState, updatedIntake };
  }

  if (action.type === "add_catalog_tool") {
    const nextState = applyAddCatalogTool(current, action.tool);
    await replaceWorkspaceData(workspaceId, nextState);
    return { state: nextState };
  }

  if (action.type === "remove_catalog_tool") {
    const nextState = applyRemoveCatalogTool(current, action.toolId);
    await replaceWorkspaceData(workspaceId, nextState);
    return { state: nextState };
  }

  if (action.type === "update_policy") {
    const nextState = applyUpdatePolicy(current, action.policy);
    await replaceWorkspaceData(workspaceId, nextState);
    return { state: nextState };
  }

  const nextState = applyUpdateOutboxStatus(
    current,
    action.outboxId,
    action.deliveryStatus
  );
  await replaceWorkspaceData(workspaceId, nextState);
  return { state: nextState };
}
