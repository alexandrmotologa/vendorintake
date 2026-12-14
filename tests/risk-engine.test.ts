import { describe, expect, it } from "vitest";
import { CONTROL_DEFINITIONS, DEFAULT_GOVERNANCE_POLICY } from "@/lib/domain/controls";
import {
  computeIntakeStatus,
  createInitialGateSet,
  evaluateIntakeRisk,
} from "@/lib/domain/risk-engine";
import { ControlStatus, ControlVerdict } from "@/lib/storage/types";

function makeControls(
  overrides: Partial<Record<ControlVerdict["controlId"], ControlStatus>> = {}
): ControlVerdict[] {
  return CONTROL_DEFINITIONS.map((def) => {
    const status = overrides[def.controlId] ?? "met";
    return {
      controlId: def.controlId,
      label: def.label,
      weight: def.defaultWeight,
      criticalForPii: def.criticalForPii,
      status,
      rawStatus: status,
      quote: status === "missing" ? null : "Verified sample clause.",
      quoteVerified: status !== "missing",
      mandatoryLegalInspection: status === "ambiguous",
      rationale: "Test control verdict.",
    };
  });
}

describe("8-gate compliance risk engine", () => {
  it("computes 0 risk when all 8 controls are met", () => {
    const controls = makeControls();
    const res = evaluateIntakeRisk(controls, "PII_HR", DEFAULT_GOVERNANCE_POLICY);
    expect(res.baseRiskScore).toBe(0);
    expect(res.finalRiskScore).toBe(0);
    expect(res.riskTier).toBe("LOW");
    expect(res.autoBlocked).toBe(false);
  });

  it("applies sensitivity multipliers and clamps final risk at 100", () => {
    const controls = makeControls({
      no_llm_training: "missing",
      eea_data_residency: "missing",
      soc2_or_iso27001: "missing",
      breach_sla_72h: "missing",
      subprocessor_notice_30d: "missing",
      encryption_at_rest_transit: "missing",
    });

    const internal = evaluateIntakeRisk(controls, "INTERNAL", DEFAULT_GOVERNANCE_POLICY);
    const restricted = evaluateIntakeRisk(controls, "RESTRICTED", DEFAULT_GOVERNANCE_POLICY);
    const pub = evaluateIntakeRisk(controls, "PUBLIC", DEFAULT_GOVERNANCE_POLICY);

    expect(internal.baseRiskScore).toBe(86);
    expect(internal.finalRiskScore).toBe(86);
    expect(restricted.finalRiskScore).toBe(100);
    expect(pub.finalRiskScore).toBe(65);
  });

  it("auto-blocks PII_HR and RESTRICTED when no_llm_training or soc2_or_iso27001 is missing", () => {
    const missingTraining = makeControls({ no_llm_training: "missing" });
    const blockedPii = evaluateIntakeRisk(
      missingTraining,
      "PII_HR",
      DEFAULT_GOVERNANCE_POLICY
    );
    expect(blockedPii.autoBlocked).toBe(true);
    expect(blockedPii.autoBlockReasons.length).toBe(1);

    const internalSame = evaluateIntakeRisk(
      missingTraining,
      "INTERNAL",
      DEFAULT_GOVERNANCE_POLICY
    );
    expect(internalSame.autoBlocked).toBe(false);
  });

  it("enforces parallel 3-stakeholder gate state transitions", () => {
    const gates = createInitialGateSet();
    expect(computeIntakeStatus(gates, true)).toBe("AUTO_BLOCKED_INFOSEC");
    expect(computeIntakeStatus(gates, false)).toBe("PENDING_GATES");

    gates.infosec.status = "APPROVED";
    gates.legal.status = "APPROVED";
    expect(computeIntakeStatus(gates, true)).toBe("PENDING_GATES");

    gates.budget.status = "APPROVED";
    expect(computeIntakeStatus(gates, true)).toBe("APPROVED");

    gates.legal.status = "REJECTED";
    expect(computeIntakeStatus(gates, false)).toBe("REJECTED");
  });
});
