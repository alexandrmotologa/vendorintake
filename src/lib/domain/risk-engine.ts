import {
  ControlStatus,
  ControlVerdict,
  GateSet,
  GovernancePolicy,
  IntakeStatus,
  RiskTier,
  SensitivityTier,
} from "../storage/types";

const STATUS_RISK_FACTOR: Record<ControlStatus, number> = {
  met: 0,
  ambiguous: 0.5,
  missing: 1.0,
};

export interface RiskEvaluationResult {
  baseRiskScore: number;
  finalRiskScore: number;
  sensitivityMultiplier: number;
  riskTier: RiskTier;
  autoBlocked: boolean;
  autoBlockReasons: string[];
}

export function classifyRiskTier(
  finalRiskScore: number,
  highRiskThreshold: number
): RiskTier {
  if (finalRiskScore >= 75) return "CRITICAL";
  if (finalRiskScore >= highRiskThreshold) return "HIGH";
  if (finalRiskScore >= 30) return "MODERATE";
  return "LOW";
}

export function evaluateIntakeRisk(
  controls: ControlVerdict[],
  sensitivityTier: SensitivityTier,
  policy: GovernancePolicy
): RiskEvaluationResult {
  let weightedRiskSum = 0;
  let totalWeight = 0;

  for (const control of controls) {
    const weight = Math.max(0, policy.controlWeights[control.controlId] ?? control.weight);
    const factor = STATUS_RISK_FACTOR[control.status];
    weightedRiskSum += weight * factor;
    totalWeight += weight;
  }

  const baseRiskScore =
    totalWeight > 0 ? Math.round((100 * weightedRiskSum) / totalWeight) : 100;

  const sensitivityMultiplier =
    policy.sensitivityMultipliers[sensitivityTier] ?? 1.0;

  const finalRiskScore = Math.min(
    100,
    Math.max(0, Math.round(baseRiskScore * sensitivityMultiplier))
  );

  const autoBlockReasons: string[] = [];
  const isSensitiveTier =
    sensitivityTier === "PII_HR" || sensitivityTier === "RESTRICTED";

  if (policy.hardBlockOnMissingCritical && isSensitiveTier) {
    const noLlm = controls.find((c) => c.controlId === "no_llm_training");
    const soc2 = controls.find((c) => c.controlId === "soc2_or_iso27001");

    if (noLlm?.status === "missing") {
      autoBlockReasons.push(
        "Missing explicit zero-LLM-training guarantee on PII/HR or Restricted data."
      );
    }
    if (soc2?.status === "missing") {
      autoBlockReasons.push(
        "Missing SOC 2 Type II or ISO 27001 attestation on PII/HR or Restricted data."
      );
    }
  }

  const autoBlocked = autoBlockReasons.length > 0;
  const riskTier = classifyRiskTier(finalRiskScore, policy.highRiskThreshold);

  return {
    baseRiskScore,
    finalRiskScore,
    sensitivityMultiplier,
    riskTier,
    autoBlocked,
    autoBlockReasons,
  };
}

export function computeIntakeStatus(
  gates: GateSet,
  autoBlocked: boolean
): IntakeStatus {
  if (
    gates.infosec.status === "REJECTED" ||
    gates.legal.status === "REJECTED" ||
    gates.budget.status === "REJECTED"
  ) {
    return "REJECTED";
  }

  if (
    gates.infosec.status === "APPROVED" &&
    gates.legal.status === "APPROVED" &&
    gates.budget.status === "APPROVED"
  ) {
    return "APPROVED";
  }

  if (autoBlocked && gates.infosec.status !== "APPROVED") {
    return "AUTO_BLOCKED_INFOSEC";
  }

  return "PENDING_GATES";
}

export function createInitialGateSet(): GateSet {
  return {
    infosec: {
      lane: "infosec",
      status: "PENDING",
      reviewerName: null,
      decidedAt: null,
      conditionalNote: null,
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
  };
}
