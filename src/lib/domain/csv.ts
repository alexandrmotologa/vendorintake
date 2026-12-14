import { VendorIntakeAppState } from "../storage/types";

function escapeCsvCell(raw: string | number | boolean | null | undefined): string {
  let str = String(raw ?? "");
  // Prevent CSV spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportIntakesCsv(state: VendorIntakeAppState): string {
  const headers = [
    "Intake ID",
    "Tool Name",
    "Vendor",
    "Domain",
    "Team",
    "Category",
    "Sensitivity Tier",
    "Annual Cost USD",
    "Seats",
    "Base Risk",
    "Final Risk",
    "Risk Tier",
    "Auto Blocked",
    "Unverified Quotes",
    "Shadow-AI Overlap Tool",
    "Estimated Savings USD",
    "InfoSec Gate",
    "Legal DPA Gate",
    "Budget Gate",
    "Overall Status",
    "AI Engine",
    "Updated At",
  ];

  const rows = state.intakes.map((item) => [
    item.id,
    item.toolName,
    item.vendorName,
    item.vendorDomain,
    item.requestingTeam,
    item.category,
    item.sensitivityTier,
    item.annualCostUsd,
    item.requestedSeats,
    item.baseRiskScore,
    item.finalRiskScore,
    item.riskTier,
    item.autoBlocked,
    item.unverifiedQuoteCount,
    item.overlapAlert?.matchedToolName ?? "",
    item.overlapAlert?.estimatedAnnualSavingsUsd ?? 0,
    item.gates.infosec.status,
    item.gates.legal.status,
    item.gates.budget.status,
    item.status,
    item.aiEngine,
    item.updatedAt,
  ]);

  return [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((r) => r.map(escapeCsvCell).join(",")),
  ].join("\r\n");
}

export function exportAuditLogCsv(state: VendorIntakeAppState): string {
  const headers = [
    "Event ID",
    "Timestamp",
    "Actor Role",
    "Actor Name",
    "Workflow",
    "Summary",
    "Minutes Saved",
  ];

  const rows = state.auditLog.map((ev) => [
    ev.id,
    ev.timestamp,
    ev.actor,
    ev.actorName,
    ev.workflow,
    ev.summary,
    ev.minutesSaved,
  ]);

  return [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((r) => r.map(escapeCsvCell).join(",")),
  ].join("\r\n");
}
