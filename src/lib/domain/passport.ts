import { VendorIntakeRecord } from "../storage/types";
import { formatCategoryLabel, formatSensitivityLabel, formatStatusLabel } from "./labels";

export function computePassportCode(intake: VendorIntakeRecord): string {
  const cleanId = intake.id.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 8);
  const datePart = intake.updatedAt.slice(0, 10).replace(/-/g, "");
  return `VI-PASS-${datePart}-${cleanId}`;
}

export function buildApprovedVendorPassportText(intake: VendorIntakeRecord): string {
  const passportCode = computePassportCode(intake);
  const lines: string[] = [
    `VENDORINTAKE APPROVED VENDOR GOVERNANCE PASSPORT`,
    `Passport ID: ${passportCode}`,
    `Issued At: ${intake.updatedAt.slice(0, 10)}`,
    `Status: ${formatStatusLabel(intake.status)}`,
    ``,
    `1. VENDOR & TOOL PROFILE`,
    `   Tool Name: ${intake.toolName}`,
    `   Vendor: ${intake.vendorName} (${intake.vendorDomain})`,
    `   Category: ${formatCategoryLabel(intake.category)}`,
    `   Requesting Team: ${intake.requestingTeam} (${intake.requesterName})`,
    `   Data Classification: ${formatSensitivityLabel(intake.sensitivityTier)}`,
    `   Annual Spend: $${intake.annualCostUsd.toLocaleString("en-US")} (${intake.requestedSeats} seats)`,
    `   Final Risk Index: ${intake.finalRiskScore}/100 (${intake.riskTier})`,
    ``,
    `2. PARALLEL STAKEHOLDER SIGN-OFFS`,
    `   - InfoSec Lead: ${intake.gates.infosec.status} | Reviewer: ${intake.gates.infosec.reviewerName ?? "Pending"} | Date: ${intake.gates.infosec.decidedAt?.slice(0, 10) ?? "-"}`,
    `     Note: ${intake.gates.infosec.conditionalNote ?? "None"}`,
    `   - Legal Counsel (DPO): ${intake.gates.legal.status} | Reviewer: ${intake.gates.legal.reviewerName ?? "Pending"} | Date: ${intake.gates.legal.decidedAt?.slice(0, 10) ?? "-"}`,
    `     Note: ${intake.gates.legal.conditionalNote ?? "None"}`,
    `   - Budget Owner: ${intake.gates.budget.status} | Reviewer: ${intake.gates.budget.reviewerName ?? "Pending"} | Date: ${intake.gates.budget.decidedAt?.slice(0, 10) ?? "-"}`,
    `     Note: ${intake.gates.budget.conditionalNote ?? "None"}`,
    ``,
    `3. VERIFIED 8-GATE DPA & SECURITY CONTROLS`,
  ];

  for (const ctrl of intake.controls) {
    const verifiedMark = ctrl.quoteVerified ? "VERIFIED QUOTE" : "NO VERIFIED QUOTE";
    lines.push(
      `   - ${ctrl.label}: ${ctrl.status.toUpperCase()} (${verifiedMark})`
    );
    if (ctrl.quote) {
      lines.push(`     "${ctrl.quote}"`);
    }
  }

  return lines.join("\n");
}
