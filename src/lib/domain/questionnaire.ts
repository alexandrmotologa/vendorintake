import { VendorIntakeRecord } from "../storage/types";
import { CONTROL_DEFINITION_MAP } from "./controls";
import { formatSensitivityLabel, formatStatusLabel } from "./labels";

export function buildVendorQuestionnaire(intake: VendorIntakeRecord): string {
  const gaps = intake.controls.filter(
    (c) => c.status !== "met" || !c.quoteVerified
  );

  const lines: string[] = [
    `VENDOR SECURITY & GDPR REMEDIATION QUESTIONNAIRE`,
    `================================================`,
    `Vendor: ${intake.vendorName} (${intake.vendorDomain})`,
    `Tool Requested: ${intake.toolName}`,
    `Requesting Team: ${intake.requestingTeam}`,
    `Data Classification: ${formatSensitivityLabel(intake.sensitivityTier)}`,
    `Computed Risk Index: ${intake.finalRiskScore}/100 (${intake.riskTier})`,
    `Current Gate Status: ${formatStatusLabel(intake.status)}`,
    ``,
  ];

  if (intake.autoBlocked && intake.autoBlockReasons.length > 0) {
    lines.push(`CRITICAL BLOCKERS REQUIRING REMEDIATION BEFORE PROCUREMENT`);
    for (const reason of intake.autoBlockReasons) {
      lines.push(`- ${reason}`);
    }
    lines.push(``);
  }

  if (gaps.length === 0) {
    lines.push(
      `All 8 standardized security and GDPR DPA controls are verified with verbatim citations. No open remediation questions remain.`
    );
    return lines.join("\n");
  }

  lines.push(
    `Please provide written responses and supporting documentation for the ${gaps.length} item(s) below within 5 business days:`
  );
  lines.push(``);

  gaps.forEach((ctrl, idx) => {
    const def = CONTROL_DEFINITION_MAP[ctrl.controlId];
    const flagTag =
      ctrl.status === "missing"
        ? "MISSING"
        : ctrl.mandatoryLegalInspection
          ? "UNVERIFIED / AMBIGUOUS"
          : "AMBIGUOUS";
    lines.push(`${idx + 1}. [${flagTag}] ${ctrl.label}`);
    lines.push(`   Question: ${def.remediationQuestion}`);
    lines.push(`   Required Evidence: ${def.requiredArtifact}`);
    lines.push(`   Current Finding: ${ctrl.rationale}`);
    lines.push(``);
  });

  lines.push(
    `Return completed responses and signed addenda to InfoSec & Legal Procurement Review.`
  );

  return lines.join("\n");
}
